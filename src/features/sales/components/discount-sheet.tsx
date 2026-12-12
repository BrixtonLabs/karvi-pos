import { zodResolver } from "@hookform/resolvers/zod";
import Check from "lucide-react-native/icons/check";
import X from "lucide-react-native/icons/x";
import { useMemo } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormTextField as BaseTextField } from "@/components/form";
import { AppText, Button, ChipGroup, IconButton } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { discountAmount, DISCOUNT_TYPES, parseDiscount, type Discount, type DiscountType } from "@/lib/discount";
import { currencyConfig, formatMoney } from "@/lib/money";

import { discountSchema, toDiscountFormInput, type DiscountInput } from "../schemas/discount.schema";

const FormTextField = BaseTextField<DiscountInput>;

const TYPE_LABELS: Record<DiscountType, string> = {
  amount: "Amount",
  percent: "Percentage",
};

export type DiscountTarget = {
  key: string;
  title: string;
  base: number;
  discount: Discount | null;
  onApply: (discount: Discount | null) => void;
};

type DiscountSheetProps = {
  target: DiscountTarget;
  currency: string;
  onClose: () => void;
};

export function DiscountSheet({ target, currency, onClose }: DiscountSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const schema = useMemo(() => discountSchema(currency, target.base), [currency, target.base]);

  const methods = useForm<DiscountInput, unknown, Discount>({
    resolver: zodResolver(schema),
    defaultValues: toDiscountFormInput(target.discount, currency),
    mode: "onSubmit",
  });
  const { control, handleSubmit, setValue, clearErrors } = methods;
  const [type, value] = useWatch({ control, name: ["type", "value"] });

  const parsed = parseDiscount(type, value, currency);
  const off = parsed ? discountAmount(target.base, parsed) : null;

  const changeType = (next: DiscountType) => {
    if (next === type) return;
    setValue("type", next);
    setValue("value", "");
    clearErrors();
  };

  const apply = handleSubmit((discount) => {
    target.onApply(discount);
    onClose();
  });

  const remove = () => {
    target.onApply(null);
    onClose();
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close discount"
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.shadow, 0.45) }]}
          onPress={onClose}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <AppText variant="heading" accessibilityRole="header">
                Discount
              </AppText>
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {target.title} · {formatMoney(target.base, currency)}
              </AppText>
            </View>
            <IconButton icon={X} label="Close" onPress={onClose} />
          </View>

          <FormProvider {...methods}>
            <ChipGroup options={DISCOUNT_TYPES} selected={type} labelFor={(option) => TYPE_LABELS[option]} onSelect={changeType} />
            <FormTextField
              name="value"
              label={type === "percent" ? "Percentage off" : "Amount off"}
              suffix={type === "percent" ? "%" : currencyConfig(currency).symbol}
              placeholder="0"
              keyboardType="decimal-pad"
              inputMode="decimal"
              autoFocus
              hint={off !== null && off > 0 ? `${formatMoney(off, currency)} off, ${formatMoney(target.base - off, currency)} to pay` : undefined}
              onSubmitEditing={() => void apply()}
            />
          </FormProvider>

          <View style={styles.actions}>
            {target.discount && <Button label="Remove" variant="soft" size="lg" onPress={remove} style={styles.flex} />}
            <Button label="Apply" icon={Check} size="lg" onPress={apply} style={styles.flex} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    gap: Spacing.lg,
    padding: Spacing.xl,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
});
