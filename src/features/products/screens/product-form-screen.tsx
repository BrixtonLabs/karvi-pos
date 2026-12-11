import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Barcode from "lucide-react-native/icons/barcode";
import Boxes from "lucide-react-native/icons/boxes";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Coins from "lucide-react-native/icons/coins";
import FileText from "lucide-react-native/icons/file-text";
import Hash from "lucide-react-native/icons/hash";
import Layers from "lucide-react-native/icons/layers";
import Package from "lucide-react-native/icons/package";
import Tag from "lucide-react-native/icons/tag";
import TriangleAlert from "lucide-react-native/icons/triangle-exclamation-point";
import { useMemo } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormSwitchRow as BaseSwitchRow, FormTextField as BaseTextField, ReadOnlyField } from "@/components/form";
import { Card, EmptyState } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Business } from "@/domain/business";
import {
  PRODUCT_BARCODE_MAX,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_NAME_MAX,
  PRODUCT_SKU_MAX,
  type ProductWithRelations,
} from "@/domain/product";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { lowStockAlertsEnabled } from "@/features/stock/low-stock";
import { prepareLowStockNotifications } from "@/features/stock/low-stock-notifier";
import { useUnits } from "@/features/units/hooks/use-units";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { currencyConfig } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";

import { ProductCategorySelector } from "../components/product-category-selector";
import { ProductUnitSelector } from "../components/product-unit-selector";
import { useProduct } from "../hooks/use-product";
import { useProductActions } from "../hooks/use-products";
import {
  newProductDefaults,
  productFormSchema,
  toProductFormInput,
  type ProductFormInput,
  type ProductFormValues,
} from "../schemas/product.schema";
import { ProductValidationError } from "../services/product.service";
import { stockLabel } from "../utils/product-formatters";

const FormTextField = BaseTextField<ProductFormInput>;
const FormSwitchRow = BaseSwitchRow<ProductFormInput>;

const SAVE_ERROR = "We couldn't save this product. Please try again.";

export function NewProductScreen() {
  const business = useAppStore((state) => state.activeBusiness);
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  if (!business) return null;
  return <ProductForm business={business} initialCategoryId={categoryId ?? null} />;
}

export function EditProductScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const business = useAppStore((state) => state.activeBusiness);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { product, loading, notFound, error, reload } = useProduct(id);

  if (business && product) return <ProductForm key={product.id} business={business} product={product} />;

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Product not found" : "Couldn't load product"}
          message={notFound ? "It may belong to another business or no longer exist." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? () => (router.canGoBack() ? router.back() : router.replace("/products")) : reload}
        />
      )}
    </View>
  );
}

type ProductFormProps = {
  business: Business;
  product?: ProductWithRelations;
  initialCategoryId?: string | null;
};

function ProductForm({ business, product, initialCategoryId = null }: ProductFormProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const { categories } = useCategories();
  const { units, loading: unitsLoading } = useUnits();
  const { create, update } = useProductActions();
  const isEdit = product !== undefined;
  const currency = business.currency;
  const { symbol } = currencyConfig(currency);

  const schema = useMemo(() => productFormSchema(currency), [currency]);
  const methods = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(schema),
    defaultValues: product ? toProductFormInput(product, currency) : newProductDefaults(business, initialCategoryId),
    mode: "onTouched",
  });
  const {
    control,
    handleSubmit,
    getValues,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;

  const archivedCategory =
    product?.categoryId && product.categoryActive === false ? { id: product.categoryId, name: product.categoryName ?? "Category" } : null;
  const inactiveUnit =
    product?.unitId && !unitsLoading && !units.some((unit) => unit.id === product.unitId)
      ? { id: product.unitId, name: product.unitName ?? "Unit" }
      : null;

  const [trackStock, unitId] = useWatch({ control, name: ["trackStock", "unitId"] });
  const showStock = business.stockTrackingEnabled && trackStock;
  const unitSymbol = units.find((unit) => unit.id === unitId)?.symbol ?? (unitId === product?.unitId ? (product?.unitSymbol ?? undefined) : undefined);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/products"));

  const save = handleSubmit(async () => {
    clearErrors("root");
    const input = getValues();
    try {
      const saved = product ? await update(product.id, input) : await create(input);
      if (saved.trackStock && saved.lowStockLevel !== null) void prepareLowStockNotifications(business);
      if (product) close();
      else router.replace({ pathname: "/product/[id]", params: { id: saved.id } });
    } catch (error) {
      if (error instanceof ProductValidationError) {
        setError(error.field, { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[products] Failed to save product", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={isEdit ? "Edit product" : "New product"}
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={(!isEdit || isDirty) && !isSubmitting}
        saveLabel={isEdit ? "Save changes" : "Save product"}
        error={errors.root?.save?.message}
      >
        <EditSection title="Basic information">
          <FormTextField
            name="name"
            label="Product name"
            required
            icon={Package}
            placeholder="e.g. Coca-Cola 500ml"
            autoCapitalize="words"
            maxLength={PRODUCT_NAME_MAX}
            autoFocus={!isEdit}
          />
          <Controller
            control={control}
            name="categoryId"
            render={({ field: { value, onChange }, fieldState }) => (
              <ProductCategorySelector
                value={value}
                categories={categories}
                currentArchived={archivedCategory}
                error={fieldState.error?.message}
                onChange={onChange}
                onManage={() => router.push("/categories")}
              />
            )}
          />
          <FormTextField
            name="description"
            label="Description"
            icon={FileText}
            hint="Optional"
            placeholder="Size, flavour or anything worth noting"
            maxLength={PRODUCT_DESCRIPTION_MAX}
            multiline
          />
        </EditSection>

        <EditSection title="Pricing" description={`Prices are in ${currency}.`}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <FormTextField
                name="sellingPrice"
                nextField="costPrice"
                label="Selling price"
                required
                icon={Tag}
                suffix={symbol}
                placeholder="0.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
              />
            </View>
            <View style={styles.flex}>
              <FormTextField
                name="costPrice"
                label="Cost price"
                icon={Coins}
                suffix={symbol}
                placeholder="0.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
                hint="Optional"
              />
            </View>
          </View>
        </EditSection>

        <EditSection title="Unit and stock">
          <Controller
            control={control}
            name="unitId"
            render={({ field: { value, onChange }, fieldState }) =>
              unitsLoading && units.length === 0 ? (
                <LoadingSpinner color={colors.primary} />
              ) : (
                <ProductUnitSelector
                  value={value}
                  units={units}
                  currentInactive={inactiveUnit}
                  error={fieldState.error?.message}
                  onChange={onChange}
                />
              )
            }
          />
          <Card style={styles.card}>
            <FormSwitchRow
              name="trackStock"
              icon={Boxes}
              title="Track stock"
              description={
                business.stockTrackingEnabled
                  ? "Keep a stock quantity for this product."
                  : "Stock tracking is off for your business. You can still turn it on for this product."
              }
            />
          </Card>
          {showStock &&
            (product ? (
              <ReadOnlyField label="Stock on hand" icon={Layers} value={stockLabel(product)} />
            ) : (
              <FormTextField
                name="openingStock"
                label="Opening stock"
                icon={Layers}
                suffix={unitSymbol}
                placeholder="0"
                keyboardType="decimal-pad"
                inputMode="decimal"
                hint="Optional. How much you have right now."
              />
            ))}
          {showStock && lowStockAlertsEnabled(business) && (
            <FormTextField
              name="lowStockLevel"
              label="Low stock level"
              icon={TriangleAlert}
              suffix={unitSymbol}
              placeholder="e.g. 5"
              keyboardType="decimal-pad"
              inputMode="decimal"
              hint="Optional. You get a low stock alert when stock reaches this level."
            />
          )}
        </EditSection>

        <EditSection title="Identification" description="Optional. Must be unique in this business.">
          <FormTextField
            name="sku"
            nextField="barcode"
            label="SKU"
            icon={Hash}
            placeholder="e.g. COKE-500"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={PRODUCT_SKU_MAX}
          />
          <FormTextField
            name="barcode"
            label="Barcode"
            icon={Barcode}
            placeholder="e.g. 8901234567890"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={PRODUCT_BARCODE_MAX}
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
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  card: {
    paddingVertical: Spacing.sm,
  },
});
