import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Banknote from "lucide-react-native/icons/banknote";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import FileText from "lucide-react-native/icons/file-text";
import Plus from "lucide-react-native/icons/plus";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { AppText, Button, ChipGroup, EmptyState } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { CREDIT_NOTE_MAX } from "@/domain/credit";
import type { CustomerWithStats } from "@/domain/customer";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, WALLET_LABELS, WALLETS } from "@/domain/payment";
import { useBanks } from "@/features/payments/hooks/use-banks";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { dateKey } from "@/lib/date";
import { currencyConfig, formatMoney, toMoneyInput } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";
import { useCustomerStore } from "@/stores/customer-store";

import { DateStepper } from "../components/date-stepper";
import { useCustomer } from "../hooks/use-customers";
import { creditPaymentSchema, newCreditPayment, OLDEST_PAYMENT_DAYS, type CreditPaymentInput, type CreditPaymentValues } from "../schemas/credit-payment.schema";
import { CreditPaymentError } from "../services/credit.service";

const FormTextField = BaseTextField<CreditPaymentInput>;

const SAVE_ERROR = "We couldn't save this payment. Please try again.";

export function CreditPaymentScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customer, loading, notFound, error, reload } = useCustomer(id);
  const [started, setStarted] = useState<CustomerWithStats | null>(null);

  if (customer && !started) setStarted(customer);
  const shown = started ?? customer;
  if (shown && shown.balance > 0) return <CreditPaymentForm key={shown.id} customer={shown} />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/customers"));

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading && !shown ? (
        <LoadingSpinner color={colors.primary} />
      ) : shown ? (
        <EmptyState icon={CircleAlert} title={`${shown.name} doesn't owe anything`} message="There is no udharo to record a payment for." actionLabel="Go back" onActionPress={goBack} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Customer not found" : "Couldn't load customer"}
          message={notFound ? "It may belong to another business." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? goBack : reload}
        />
      )}
    </View>
  );
}

function CreditPaymentForm({ customer }: { customer: CustomerWithStats }) {
  const router = useRouter();
  const colors = useThemeColors();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const recordPayment = useCustomerStore((state) => state.recordPayment);
  const { banks, loading: banksLoading } = useBanks();
  const today = useMemo(() => dateKey(new Date()), []);
  const schema = useMemo(() => creditPaymentSchema(currency, customer.balance, today), [currency, customer.balance, today]);
  const bankNames = new Map(banks.map((bank) => [bank.id, bank.name]));

  const methods = useForm<CreditPaymentInput, unknown, CreditPaymentValues>({
    resolver: zodResolver(schema),
    defaultValues: newCreditPayment(customer.balance, currency, today),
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
  const method = useWatch({ control, name: "method" });

  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/customer/[id]", params: { id: customer.id } }));

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      await recordPayment(customer.id, getValues());
      close();
    } catch (error) {
      if (error instanceof CreditPaymentError && error.field) {
        setError(error.field, { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[customers] Failed to record a payment", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title="Record payment"
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting}
        saveLabel="Save payment"
        error={errors.root?.save?.message}
      >
        <View style={[styles.owed, { backgroundColor: colors.accent }]} accessible accessibilityLabel={`${customer.name} owes ${formatMoney(customer.balance, currency)}`}>
          <AppText variant="caption" tone="secondary">
            {customer.name} owes
          </AppText>
          <AppText variant="title">{formatMoney(customer.balance, currency)}</AppText>
        </View>

        <EditSection title="Payment">
          <FormTextField
            name="amount"
            label="Amount paid"
            required
            icon={Banknote}
            suffix={currencyConfig(currency).symbol}
            placeholder="0"
            keyboardType="decimal-pad"
            inputMode="decimal"
            hint="Change it if they paid only part."
          />
          <Button
            label="Full amount"
            variant="soft"
            size="sm"
            onPress={() => setValue("amount", toMoneyInput(customer.balance, currency), { shouldValidate: true })}
          />

          <Controller
            control={control}
            name="method"
            render={({ field }) => (
              <View style={styles.group}>
                <AppText variant="label">How did they pay?</AppText>
                <ChipGroup
                  options={PAYMENT_METHODS}
                  selected={field.value}
                  labelFor={(option) => PAYMENT_METHOD_LABELS[option]}
                  onSelect={(next) => {
                    field.onChange(next);
                    if (next === "bank_transfer" && getValues("bankId") === "" && banks[0]) setValue("bankId", banks[0].id);
                  }}
                />
              </View>
            )}
          />

          {method === "wallet" && (
            <Controller
              control={control}
              name="wallet"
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
              name="bankId"
              render={({ field, fieldState }) => (
                <View style={styles.group}>
                  <AppText variant="label">Paid into</AppText>
                  {banksLoading ? (
                    <LoadingSpinner color={colors.primary} />
                  ) : banks.length > 0 ? (
                    <ChipGroup options={banks.map((bank) => bank.id)} selected={field.value} labelFor={(bankId) => bankNames.get(bankId) ?? "Bank"} onSelect={field.onChange} />
                  ) : (
                    <View style={[styles.notice, { backgroundColor: colors.accent }]}>
                      <AppText variant="caption" tone="secondary">
                        Add the bank they paid into to record a bank transfer.
                      </AppText>
                      <Button label="Add bank" icon={Plus} variant="soft" size="sm" onPress={() => router.push("/banks/new")} />
                    </View>
                  )}
                  {fieldState.error?.message && (
                    <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
                      {fieldState.error.message}
                    </AppText>
                  )}
                </View>
              )}
            />
          )}

          <Controller
            control={control}
            name="paidOn"
            render={({ field, fieldState }) => (
              <DateStepper label="Paid on" value={field.value} today={today} oldestDays={OLDEST_PAYMENT_DAYS} error={fieldState.error?.message} onChange={field.onChange} />
            )}
          />
        </EditSection>

        <EditSection title="Note" description="Optional.">
          <FormTextField name="note" label="Note" icon={FileText} placeholder="For example, paid by his son" multiline maxLength={CREDIT_NOTE_MAX} />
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
  owed: {
    gap: Spacing.xxs,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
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
});
