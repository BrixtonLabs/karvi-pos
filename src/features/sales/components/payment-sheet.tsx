import { zodResolver } from "@hookform/resolvers/zod";
import Banknote from "lucide-react-native/icons/banknote";
import Check from "lucide-react-native/icons/check";
import Plus from "lucide-react-native/icons/plus";
import Split from "lucide-react-native/icons/split";
import Trash2 from "lucide-react-native/icons/trash-2";
import UserRound from "lucide-react-native/icons/user-round";
import X from "lucide-react-native/icons/x";
import { useMemo } from "react";
import { Controller, useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, ChipGroup, IconButton, TextField } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import {
  MAX_SALE_PAYMENTS,
  SALE_PAYMENT_METHOD_LABELS,
  SALE_PAYMENT_METHODS,
  WALLET_LABELS,
  WALLETS,
  type Bank,
  type SalePaymentInput,
  type SalePaymentMethod,
} from "@/domain/payment";
import { useBanks } from "@/features/payments/hooks/use-banks";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { currencyConfig, formatMoney, toMoneyInput } from "@/lib/money";

import { NEW_PAYMENT_FORM, newPaymentLine, paidSoFar, paymentFormSchema, type PaymentFormInput } from "../schemas/payment.schema";

type PaymentSheetProps = {
  total: number;
  currency: string;
  saving: boolean;
  onSubmit: (payments: SalePaymentInput[]) => void;
  onAddBank: () => void;
  onClose: () => void;
  customerName: string | null;
  onChooseCustomer: () => void;
};

export function PaymentSheet({ total, currency, saving, onSubmit, onAddBank, onClose, customerName, onChooseCustomer }: PaymentSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { banks, loading: banksLoading } = useBanks();
  const schema = useMemo(() => paymentFormSchema(currency, total, customerName !== null), [currency, total, customerName]);

  const { control, handleSubmit, setValue, getValues, clearErrors, formState } = useForm<PaymentFormInput, unknown, SalePaymentInput[]>({
    resolver: zodResolver(schema),
    defaultValues: NEW_PAYMENT_FORM,
    mode: "onSubmit",
  });
  const { fields, append, remove, replace } = useFieldArray({ control, name: "lines" });
  const [split, lines] = useWatch({ control, name: ["split", "lines"] });

  const paid = paidSoFar(lines, currency);
  const remaining = total - paid;
  const close = saving ? () => {} : onClose;
  const linesError = formState.errors.lines?.root?.message ?? formState.errors.lines?.message;

  const chooseMethod = (index: number, method: SalePaymentMethod) => {
    setValue(`lines.${index}.method`, method);
    if (method === "bank_transfer" && getValues(`lines.${index}.bankId`) === "" && banks[0]) setValue(`lines.${index}.bankId`, banks[0].id);
    clearErrors();
  };

  const startSplit = () => {
    setValue("split", true);
    if (getValues("lines").length === 1) append(newPaymentLine({ method: getValues("lines.0.method") === "cash" ? "wallet" : "cash" }));
    clearErrors();
  };

  const stopSplit = () => {
    setValue("split", false);
    replace([{ ...getValues("lines.0"), amount: "" }]);
    clearErrors();
  };

  const addLine = () => {
    append(newPaymentLine({ amount: remaining > 0 ? toMoneyInput(remaining, currency) : "" }));
    clearErrors();
  };

  const submit = handleSubmit((payments) => onSubmit(payments));

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close payment"
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.shadow, 0.45) }]}
          onPress={close}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <AppText variant="caption" tone="secondary">
                Sale total
              </AppText>
              <AppText variant="display" accessibilityRole="header">
                {formatMoney(total, currency)}
              </AppText>
            </View>
            <IconButton icon={X} label="Close" onPress={close} />
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {split ? (
              <>
                {fields.map((field, index) => (
                  <Card key={field.id} style={styles.line}>
                    <View style={styles.lineHeader}>
                      <AppText variant="label">Payment {index + 1}</AppText>
                      {fields.length > 2 && (
                        <IconButton icon={Trash2} label={`Remove payment ${index + 1}`} onPress={() => remove(index)} />
                      )}
                    </View>
                    <PaymentLineFields
                      control={control}
                      index={index}
                      banks={banks}
                      banksLoading={banksLoading}
                      onChooseMethod={chooseMethod}
                      onAddBank={onAddBank}
                      customerName={customerName}
                      onChooseCustomer={onChooseCustomer}
                    />
                    <Controller
                      control={control}
                      name={`lines.${index}.amount`}
                      render={({ field: amount, fieldState }) => (
                        <TextField
                          label="Amount"
                          required
                          icon={Banknote}
                          suffix={currencyConfig(currency).symbol}
                          placeholder="0"
                          keyboardType="decimal-pad"
                          inputMode="decimal"
                          value={amount.value}
                          onChangeText={amount.onChange}
                          onBlur={amount.onBlur}
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  </Card>
                ))}

                {fields.length < MAX_SALE_PAYMENTS && (
                  <Button label="Add another payment" icon={Plus} variant="soft" size="sm" onPress={addLine} />
                )}

                <View
                  accessibilityRole="summary"
                  style={[styles.remaining, { backgroundColor: remaining === 0 ? colors.accent : withAlpha(colors.danger, 0.1) }]}
                >
                  <AppText variant="label">{remaining >= 0 ? "Left to pay" : "Paid too much"}</AppText>
                  <AppText variant="heading" style={{ color: remaining === 0 ? colors.primary : colors.danger }}>
                    {formatMoney(Math.abs(remaining), currency)}
                  </AppText>
                </View>

                <Button label="Paid one way only" variant="soft" size="sm" onPress={stopSplit} />
              </>
            ) : (
              <>
                <PaymentLineFields
                  control={control}
                  index={0}
                  banks={banks}
                  banksLoading={banksLoading}
                  onChooseMethod={chooseMethod}
                  onAddBank={onAddBank}
                  customerName={customerName}
                  onChooseCustomer={onChooseCustomer}
                />
                <Button label="Split between payment methods" icon={Split} variant="soft" size="sm" onPress={startSplit} />
              </>
            )}

            {linesError && (
              <AppText accessibilityRole="alert" variant="caption" style={{ color: colors.danger }}>
                {linesError}
              </AppText>
            )}
          </ScrollView>

          <Button label={saving ? "Saving…" : "Complete sale"} icon={Check} size="lg" loading={saving} disabled={saving} onPress={() => void submit()} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type PaymentLineFieldsProps = {
  control: Control<PaymentFormInput, unknown, SalePaymentInput[]>;
  index: number;
  banks: readonly Bank[];
  banksLoading: boolean;
  onChooseMethod: (index: number, method: SalePaymentMethod) => void;
  onAddBank: () => void;
  customerName: string | null;
  onChooseCustomer: () => void;
};

function PaymentLineFields({ control, index, banks, banksLoading, onChooseMethod, onAddBank, customerName, onChooseCustomer }: PaymentLineFieldsProps) {
  const colors = useThemeColors();
  const method = useWatch({ control, name: `lines.${index}.method` });
  const bankNames = new Map(banks.map((bank) => [bank.id, bank.name]));

  return (
    <View style={styles.fields}>
      <Controller
        control={control}
        name={`lines.${index}.method`}
        render={({ fieldState }) => (
          <View style={styles.group}>
            <AppText variant="label">How did the customer pay?</AppText>
            <ChipGroup
              options={SALE_PAYMENT_METHODS}
              selected={method}
              labelFor={(option) => SALE_PAYMENT_METHOD_LABELS[option]}
              onSelect={(next) => onChooseMethod(index, next)}
            />
            {fieldState.error?.message && (
              <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
                {fieldState.error.message}
              </AppText>
            )}
          </View>
        )}
      />

      {method === "credit" &&
        (customerName ? (
          <View style={[styles.notice, { backgroundColor: colors.accent }]}>
            <AppText variant="caption" tone="secondary">
              Added to what {customerName} owes. Record it on their page when they pay.
            </AppText>
          </View>
        ) : (
          <View style={[styles.notice, { backgroundColor: withAlpha(colors.warning, 0.12) }]}>
            <AppText variant="caption" tone="secondary">
              Udharo needs a customer, so you know who owes the money.
            </AppText>
            <Button label="Choose customer" icon={UserRound} variant="soft" size="sm" onPress={onChooseCustomer} />
          </View>
        ))}

      {method === "wallet" && (
        <Controller
          control={control}
          name={`lines.${index}.wallet`}
          render={({ field }) => (
            <View style={styles.group}>
              <AppText variant="label">Which wallet?</AppText>
              <ChipGroup options={WALLETS} selected={field.value} labelFor={(option) => WALLET_LABELS[option]} onSelect={field.onChange} />
            </View>
          )}
        />
      )}

      {method === "bank_transfer" && (
        <Controller
          control={control}
          name={`lines.${index}.bankId`}
          render={({ field, fieldState }) => (
            <View style={styles.group}>
              <AppText variant="label">Paid into</AppText>
              {banksLoading ? (
                <LoadingSpinner color={colors.primary} />
              ) : banks.length > 0 ? (
                <ChipGroup
                  options={banks.map((bank) => bank.id)}
                  selected={field.value}
                  labelFor={(id) => bankNames.get(id) ?? "Bank"}
                  onSelect={field.onChange}
                />
              ) : (
                <View style={[styles.notice, { backgroundColor: colors.accent }]}>
                  <AppText variant="caption" tone="secondary">
                    Add the bank this customer paid into to record a bank transfer.
                  </AppText>
                  <Button label="Add bank" icon={Plus} variant="soft" size="sm" onPress={onAddBank} />
                </View>
              )}
              {fieldState.error?.message && banks.length > 0 && (
                <AppText variant="caption" style={{ color: colors.danger }}>
                  {fieldState.error.message}
                </AppText>
              )}
            </View>
          )}
        />
      )}
    </View>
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
    maxHeight: "92%",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  body: {
    gap: Spacing.lg,
  },
  line: {
    gap: Spacing.md,
  },
  lineHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  fields: {
    gap: Spacing.lg,
  },
  group: {
    gap: Spacing.sm,
  },
  notice: {
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: "flex-start",
  },
  remaining: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
});
