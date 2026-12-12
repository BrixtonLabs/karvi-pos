import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import FileText from "lucide-react-native/icons/file-text";
import Undo2 from "lucide-react-native/icons/undo-2";
import { Fragment, useMemo } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { AppText, Button, Card, ChipGroup, EmptyState } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { splitRefund } from "@/domain/credit";
import { creditAmountOf, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, WALLET_LABELS, WALLETS, type PaymentMethod } from "@/domain/payment";
import type { SaleItem, SaleWithItems } from "@/domain/sale";
import { planRefund, RETURN_NOTE_MAX } from "@/domain/sale-return";
import { useCustomer } from "@/features/customers/hooks/use-customers";
import { useBanks } from "@/features/payments/hooks/use-banks";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { CART_STEP } from "@/stores/cart-store";
import { useAppStore } from "@/stores/app-store";
import { useSaleStore } from "@/stores/sale-store";

import { QuantityStepper } from "../components/quantity-stepper";
import { useSale } from "../hooks/use-sales";
import { newReturnForm, returnFormSchema, type ReturnFormInput } from "../schemas/return.schema";
import { SaleReturnError, type ReturnItemsInput } from "../services/sale-return.service";

const FormTextField = BaseTextField<ReturnFormInput>;

const SAVE_ERROR = "We couldn't save this return. Please try again.";

function leftToReturn(item: SaleItem) {
  return Math.max(item.quantity - item.returnedQuantity, 0);
}

function quantityText(quantity: number, unitSymbol: string | null) {
  return unitSymbol ? `${formatQuantity(quantity)} ${unitSymbol}` : formatQuantity(quantity);
}

export function SaleReturnScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sale, loading, notFound, error, reload } = useSale(id);
  const { loading: banksLoading } = useBanks();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/sale/[id]", params: { id } }));

  if (sale && !banksLoading) return <SaleReturnForm key={sale.id} sale={sale} onClose={goBack} />;

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading || banksLoading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Sale not found" : "Couldn't load sale"}
          message={notFound ? "It may belong to another business or no longer exist." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? goBack : reload}
        />
      )}
    </View>
  );
}

function SaleReturnForm({ sale, onClose }: { sale: SaleWithItems; onClose: () => void }) {
  const colors = useThemeColors();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const returnItems = useSaleStore((state) => state.returnItems);
  const { banks } = useBanks();
  const bankNames = new Map(banks.map((bank) => [bank.id, bank.name]));

  const defaults = useMemo(() => {
    const paid = sale.payments[0];
    const bankId = paid?.bankId && banks.some((bank) => bank.id === paid.bankId) ? paid.bankId : null;
    if ((paid?.method === "bank_transfer" && !bankId) || !paid || paid.method === "credit") return newReturnForm({ method: "cash", wallet: null, bankId: null });
    return newReturnForm({ method: paid.method, wallet: paid.wallet, bankId });
  }, [sale.payments, banks]);

  const methods = useForm<ReturnFormInput, unknown, ReturnItemsInput>({
    resolver: zodResolver(returnFormSchema),
    defaultValues: defaults,
  });
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = methods;
  const [quantities, method] = useWatch({ control, name: ["quantities", "method"] });

  const returnable = sale.items.filter((item) => leftToReturn(item) > 0);
  const chosen = Object.entries(quantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([saleItemId, quantity]) => ({ saleItemId, quantity }));
  const returned = new Map(sale.items.map((item) => [item.id, item.returnedQuantity]));
  const plan = planRefund(sale, chosen, returned, sale.refunded);
  const refund = formatMoney(plan.total, currency);
  const saleCredit = creditAmountOf(sale.payments);
  const { customer } = useCustomer(saleCredit > 0 && sale.customerId ? sale.customerId : undefined);
  const creditLeft = saleCredit - sale.returns.reduce((sum, entry) => sum + entry.creditAmount, 0);
  const split = saleCredit > 0 ? splitRefund(plan.total, creditLeft, customer?.balance ?? 0) : { credit: 0, money: plan.total };
  const givenBack = formatMoney(split.money, currency);
  const quantitiesError = typeof errors.quantities?.message === "string" ? errors.quantities.message : undefined;

  const setQuantity = (item: SaleItem, quantity: number) => {
    setValue(`quantities.${item.id}`, Math.min(Math.max(quantity, 0), leftToReturn(item)), { shouldDirty: true });
    clearErrors("quantities");
  };

  const returnAll = () => {
    for (const item of returnable) setValue(`quantities.${item.id}`, leftToReturn(item), { shouldDirty: true });
    clearErrors("quantities");
  };

  const chooseMethod = (next: PaymentMethod) => {
    setValue("method", next, { shouldDirty: true });
    if (next === "bank_transfer" && banks.length > 0) setValue("bankId", methods.getValues("bankId") || banks[0].id);
    clearErrors("bankId");
  };

  const confirmText =
    split.credit > 0
      ? `${formatMoney(split.credit, currency)} comes off what ${sale.customerName ?? "the customer"} owes${split.money > 0 ? ` and ${givenBack} is recorded as given back` : ""}. A return can't be undone.`
      : `${refund} will be recorded as given back. A return can't be undone.`;

  const submit = handleSubmit((input) =>
    new Promise<void>((resolve) => {
      Alert.alert(
        "Return these items?",
        confirmText,
        [
          { text: "Cancel", style: "cancel", onPress: () => resolve() },
          {
            text: "Return items",
            style: "destructive",
            onPress: async () => {
              clearErrors("root");
              try {
                await returnItems(sale.id, input);
                onClose();
              } catch (error) {
                if (error instanceof SaleReturnError) setError("root.save", { message: error.message });
                else {
                  console.error("[sales] Failed to return items", error);
                  setError("root.save", { message: SAVE_ERROR });
                }
              } finally {
                resolve();
              }
            },
          },
        ],
      );
    }),
  );

  const save = () => {
    if (split.money === 0) setValue("method", "cash");
    return submit();
  };

  if (returnable.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <EmptyState icon={Undo2} title="Everything has been returned" message={`All items of sale #${sale.saleNumber} have already been returned.`} actionLabel="Go back" onActionPress={onClose} />
      </View>
    );
  }

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={`Return from sale #${sale.saleNumber}`}
        onClose={onClose}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting && chosen.length > 0}
        saveLabel={chosen.length > 0 ? `Return · refund ${refund}` : "Return items"}
        error={errors.root?.save?.message}
      >
        <EditSection title="Items" description="Choose what the customer brought back. Stock goes back for products whose stock is tracked.">
          <Card style={styles.list}>
            {returnable.map((item, index) => {
              const left = leftToReturn(item);
              const quantity = quantities[item.id] ?? 0;
              return (
                <Fragment key={item.id}>
                  {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                  <View style={styles.item}>
                    <View style={styles.itemText}>
                      <AppText variant="label" numberOfLines={2}>
                        {item.productName}
                      </AppText>
                      <AppText variant="caption" tone="secondary">
                        Sold {quantityText(item.quantity, item.unitSymbol)}
                        {item.returnedQuantity > 0 ? ` · ${quantityText(item.returnedQuantity, item.unitSymbol)} already returned` : ""}
                      </AppText>
                      {quantity > 0 && (
                        <AppText variant="caption" style={{ color: colors.warning }}>
                          Refund {formatMoney(plan.amounts.get(item.id) ?? 0, currency)}
                        </AppText>
                      )}
                    </View>
                    {quantity > 0 ? (
                      <QuantityStepper productName={item.productName} value={quantity} max={left} onChange={(next) => setQuantity(item, next)} onRemove={() => setQuantity(item, 0)} />
                    ) : (
                      <Button label="Return" icon={Undo2} variant="soft" size="sm" onPress={() => setQuantity(item, Math.min(CART_STEP, left))} />
                    )}
                  </View>
                </Fragment>
              );
            })}
          </Card>
          {returnable.length > 1 && chosen.length < returnable.length && <Button label="Return everything" variant="soft" onPress={returnAll} />}
          {quantitiesError && (
            <AppText variant="caption" style={{ color: colors.danger }}>
              {quantitiesError}
            </AppText>
          )}
        </EditSection>

        <EditSection
          title="Refund"
          description={
            saleCredit > 0
              ? "This sale was partly or fully on udharo. The refund first comes off what the customer still owes; any rest is given back."
              : "Record how the money was given back. It is taken out of that balance."
          }
        >
          <View style={styles.refund}>
            <AppText tone="secondary">Refund</AppText>
            <AppText variant="heading" tone="primary">
              {refund}
            </AppText>
          </View>
          {split.credit > 0 && (
            <>
              <View style={styles.refund}>
                <AppText tone="secondary">Off udharo</AppText>
                <AppText variant="label" style={{ color: colors.success }}>
                  − {formatMoney(split.credit, currency)}
                </AppText>
              </View>
              <View style={styles.refund}>
                <AppText tone="secondary">Give back</AppText>
                <AppText variant="label">{givenBack}</AppText>
              </View>
            </>
          )}
          {split.money > 0 && (
            <ChipGroup options={PAYMENT_METHODS} selected={method} labelFor={(option) => PAYMENT_METHOD_LABELS[option]} onSelect={chooseMethod} />
          )}
          {split.money > 0 && method === "wallet" && (
            <Controller
              control={control}
              name="wallet"
              render={({ field }) => <ChipGroup options={WALLETS} selected={field.value} labelFor={(option) => WALLET_LABELS[option]} onSelect={field.onChange} />}
            />
          )}
          {split.money > 0 && method === "bank_transfer" && (
            <Controller
              control={control}
              name="bankId"
              render={({ field, fieldState }) =>
                banks.length > 0 ? (
                  <View style={styles.group}>
                    <ChipGroup options={banks.map((bank) => bank.id)} selected={field.value} labelFor={(bankId) => bankNames.get(bankId) ?? "Bank"} onSelect={field.onChange} />
                    {fieldState.error?.message && (
                      <AppText variant="caption" style={{ color: colors.danger }}>
                        {fieldState.error.message}
                      </AppText>
                    )}
                  </View>
                ) : (
                  <AppText variant="caption" style={{ color: colors.danger }}>
                    Add a bank first, or give the refund in cash or by wallet.
                  </AppText>
                )
              }
            />
          )}
        </EditSection>

        <EditSection title="Note">
          <FormTextField name="note" label="Why was it returned?" icon={FileText} placeholder="Optional" maxLength={RETURN_NOTE_MAX} />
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
  list: {
    paddingVertical: Spacing.xs,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  itemText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  refund: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  group: {
    gap: Spacing.sm,
  },
});
