import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import FileText from "lucide-react-native/icons/file-text";
import Layers from "lucide-react-native/icons/layers";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { AppText, Card, ChipGroup, EmptyState } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { ProductWithRelations } from "@/domain/product";
import {
  ADJUSTMENT_REASONS,
  STOCK_DIRECTION_LABELS,
  STOCK_DIRECTIONS,
  STOCK_NOTE_MAX,
  STOCK_REASON_LABELS,
  type StockDirection,
  type StockReason,
} from "@/domain/stock";
import { useProduct } from "@/features/products/hooks/use-product";
import { showsStock, stockLabel } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { parseQuantity } from "@/lib/quantity";
import { useAppStore } from "@/stores/app-store";
import { useProductStore } from "@/stores/product-store";

import {
  NEW_STOCK_ADJUSTMENT,
  stockAdjustmentSchema,
  type StockAdjustmentInput,
  type StockAdjustmentValues,
} from "../schemas/stock-adjustment.schema";
import { StockAdjustmentError } from "../services/stock.service";

const FormTextField = BaseTextField<StockAdjustmentInput>;

const SAVE_ERROR = "We couldn't save this stock change. Please try again.";

export function StockAdjustmentScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const business = useAppStore((state) => state.activeBusiness);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { product, loading, notFound, error, reload } = useProduct(id);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/products"));

  if (product && product.isActive && showsStock(business, product)) return <StockAdjustmentForm key={product.id} product={product} onClose={goBack} />;

  let fallback;
  if (product) {
    fallback = (
      <EmptyState
        icon={CircleAlert}
        title="Stock can't be changed"
        message={
          product.isActive
            ? "Stock tracking is off for this product or your business. Turn it on to record stock changes."
            : "This product is archived. Restore it before changing its stock."
        }
        actionLabel="Go back"
        onActionPress={goBack}
      />
    );
  } else if (loading) {
    fallback = <LoadingSpinner color={colors.primary} />;
  } else {
    fallback = (
      <EmptyState
        icon={CircleAlert}
        title={notFound ? "Product not found" : "Couldn't load product"}
        message={notFound ? "It may belong to another business or no longer exist." : (error ?? "Please try again.")}
        actionLabel={notFound ? "Go back" : "Try again"}
        onActionPress={notFound ? goBack : reload}
      />
    );
  }

  return <View style={[styles.centered, { backgroundColor: colors.background }]}>{fallback}</View>;
}

function StockAdjustmentForm({ product, onClose }: { product: ProductWithRelations; onClose: () => void }) {
  const colors = useThemeColors();
  const adjustStock = useProductStore((state) => state.adjustStock);

  const methods = useForm<StockAdjustmentInput, unknown, StockAdjustmentValues>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: NEW_STOCK_ADJUSTMENT,
    mode: "onTouched",
  });
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = methods;
  const [direction, quantity] = useWatch({ control, name: ["direction", "quantity"] });

  const reasons: readonly StockReason[] = ADJUSTMENT_REASONS[direction];
  const parsed = parseQuantity(quantity);
  const after = parsed === null ? null : product.stockQuantity + (direction === "add" ? parsed : -parsed);

  const changeDirection = (next: StockDirection) => {
    if (next === direction) return;
    setValue("direction", next, { shouldDirty: true });
    const allowed: readonly StockReason[] = ADJUSTMENT_REASONS[next];
    if (!allowed.includes(getValues("reason"))) setValue("reason", allowed[0], { shouldDirty: true });
  };

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      await adjustStock(product.id, getValues());
      onClose();
    } catch (error) {
      if (error instanceof StockAdjustmentError && error.field) {
        setError(error.field, { message: error.message }, { shouldFocus: true });
      } else if (error instanceof StockAdjustmentError) {
        setError("root.save", { message: error.message });
      } else {
        console.error("[stock] Failed to adjust stock", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title="Adjust stock"
        onClose={onClose}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting}
        saveLabel={direction === "add" ? "Add stock" : "Remove stock"}
        error={errors.root?.save?.message}
      >
        <Card style={styles.summary}>
          <View style={styles.summaryText}>
            <AppText variant="label" numberOfLines={1}>
              {product.name}
            </AppText>
            <AppText variant="caption" tone="secondary">
              Stock on hand: {stockLabel(product)}
            </AppText>
          </View>
          {after !== null && parsed !== 0 && (
            <View style={styles.summaryAfter}>
              <AppText variant="caption" tone="secondary">
                After this change
              </AppText>
              <AppText variant="label" style={{ color: after < 0 ? colors.danger : colors.primary }}>
                {stockLabel({ stockQuantity: after, unitSymbol: product.unitSymbol })}
              </AppText>
            </View>
          )}
        </Card>

        <EditSection title="Change">
          <ChipGroup
            options={STOCK_DIRECTIONS}
            selected={direction}
            labelFor={(option) => STOCK_DIRECTION_LABELS[option]}
            onSelect={changeDirection}
          />
          <FormTextField
            name="quantity"
            label="Quantity"
            required
            icon={Layers}
            suffix={product.unitSymbol ?? undefined}
            placeholder="0"
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoFocus
          />
        </EditSection>

        <EditSection title="Reason" description="Saved with the change so you can explain it later.">
          <Controller
            control={control}
            name="reason"
            render={({ field, fieldState }) => (
              <View style={styles.group}>
                <ChipGroup
                  options={reasons}
                  selected={field.value}
                  labelFor={(option) => STOCK_REASON_LABELS[option]}
                  onSelect={field.onChange}
                />
                {fieldState.error?.message && (
                  <AppText variant="caption" style={{ color: colors.danger }}>
                    {fieldState.error.message}
                  </AppText>
                )}
              </View>
            )}
          />
          <FormTextField
            name="note"
            label="Note"
            icon={FileText}
            hint="Optional"
            placeholder="e.g. Delivery from supplier, invoice 214"
            maxLength={STOCK_NOTE_MAX}
            multiline
          />
        </EditSection>
      </EditSheet>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.lg,
  },
  summaryText: {
    flex: 1,
    gap: Spacing.xxs,
  },
  summaryAfter: {
    alignItems: "flex-end",
    gap: Spacing.xxs,
  },
  group: {
    gap: Spacing.sm,
  },
});
