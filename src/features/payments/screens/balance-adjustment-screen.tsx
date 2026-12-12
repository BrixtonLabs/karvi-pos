import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Banknote from "lucide-react-native/icons/banknote";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import FileText from "lucide-react-native/icons/file-text";
import { useMemo } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { AppText, Card, ChipGroup, EmptyState, IconBadge } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import {
  accountLabel,
  BALANCE_ACTION_LABELS,
  BALANCE_ACTIONS,
  BALANCE_NOTE_MAX,
  isPaymentMethod,
  isWallet,
  sameAccount,
  type BalanceAccount,
  type BalanceAction,
  type Balances,
} from "@/domain/payment";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { currencyConfig, formatMoney, parseMoney, toMoneyInput } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";
import { useBalanceStore } from "@/stores/balance-store";

import { useBalances } from "../hooks/use-balances";
import { useBanks } from "../hooks/use-banks";
import { PAYMENT_METHOD_ICONS, PAYMENT_METHOD_TONES } from "../payment-presentation";
import {
  balanceAdjustmentSchema,
  NEW_BALANCE_ADJUSTMENT,
  type BalanceAdjustmentInput,
  type BalanceAdjustmentValues,
} from "../schemas/balance-adjustment.schema";
import { BalanceAdjustmentError } from "../services/balance.service";

const FormTextField = BaseTextField<BalanceAdjustmentInput>;

const SAVE_ERROR = "We couldn't save this change. Please try again.";

function toAccount(method: string | undefined, wallet: string | undefined, bankId: string | undefined): BalanceAccount | null {
  if (!isPaymentMethod(method)) return null;
  if (method === "bank_transfer") return bankId ? { method, bankId } : null;
  if (method === "wallet") return isWallet(wallet) ? { method, wallet } : null;
  return { method };
}

function amountsFor(balances: Balances, account: BalanceAccount): { balance: number; opening: number } {
  if (account.method === "cash") return { balance: balances.cash, opening: balances.openings.cash };
  if (account.method === "wallet") return { balance: balances.wallets[account.wallet], opening: balances.openings.wallets[account.wallet] };
  const entry = balances.banks.find((bank) => sameAccount({ method: "bank_transfer", wallet: null, bankId: bank.bank.id }, account));
  return { balance: entry?.balance ?? 0, opening: entry?.opening ?? 0 };
}

export function BalanceAdjustmentScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { method, wallet, bankId } = useLocalSearchParams<{ method?: string; wallet?: string; bankId?: string }>();
  const account = toAccount(method, wallet, bankId);
  const { all, loading: banksLoading } = useBanks();
  const { balances, loading: balancesLoading } = useBalances();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/balances"));

  const bank = account?.method === "bank_transfer" ? all.find((entry) => entry.id === account.bankId) : undefined;
  const loading = banksLoading || balancesLoading;

  if (account && !loading && (account.method !== "bank_transfer" || bank)) {
    const { balance, opening } = amountsFor(balances, account);
    return <BalanceAdjustmentForm account={account} label={accountLabel(account, bank?.name)} balance={balance} opening={opening} onClose={goBack} />;
  }

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {account && loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState icon={CircleAlert} title="Balance not found" message="This bank may no longer exist." actionLabel="Go back" onActionPress={goBack} />
      )}
    </View>
  );
}

type FormProps = {
  account: BalanceAccount;
  label: string;
  balance: number;
  opening: number;
  onClose: () => void;
};

function BalanceAdjustmentForm({ account, label, balance, opening, onClose }: FormProps) {
  const colors = useThemeColors();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const adjust = useBalanceStore((state) => state.adjust);
  const schema = useMemo(() => balanceAdjustmentSchema(currency), [currency]);

  const methods = useForm<BalanceAdjustmentInput, unknown, BalanceAdjustmentValues>({
    resolver: zodResolver(schema),
    defaultValues: NEW_BALANCE_ADJUSTMENT,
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
  const [action, amount] = useWatch({ control, name: ["action", "amount"] });

  const parsed = amount.trim() === "" ? null : parseMoney(amount, currency);
  let after: number | null = null;
  if (parsed !== null && action === "opening") after = balance - opening + parsed;
  else if (parsed !== null && parsed > 0) after = balance + (action === "add" ? parsed : -parsed);

  const changeAction = (next: BalanceAction) => {
    if (next === action) return;
    setValue("action", next, { shouldDirty: true });
    setValue("amount", next === "opening" && opening > 0 ? toMoneyInput(opening, currency) : "");
    clearErrors();
  };

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      await adjust(account, getValues());
      onClose();
    } catch (error) {
      if (error instanceof BalanceAdjustmentError && error.field) {
        setError(error.field, { message: error.message }, { shouldFocus: true });
      } else if (error instanceof BalanceAdjustmentError) {
        setError("root.save", { message: error.message });
      } else {
        console.error("[balances] Failed to adjust the balance", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={`Adjust ${label}`}
        onClose={onClose}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting}
        saveLabel={action === "opening" ? "Save opening balance" : BALANCE_ACTION_LABELS[action]}
        error={errors.root?.save?.message}
      >
        <Card style={styles.summary}>
          <IconBadge icon={PAYMENT_METHOD_ICONS[account.method]} tone={PAYMENT_METHOD_TONES[account.method]} size={44} />
          <View style={styles.summaryText}>
            <AppText variant="label" numberOfLines={1}>
              {label}
            </AppText>
            <AppText variant="caption" tone="secondary">
              Balance: {formatMoney(balance, currency)}
            </AppText>
            <AppText variant="caption" tone="secondary">
              Opening balance: {formatMoney(opening, currency)}
            </AppText>
          </View>
          {after !== null && (
            <View style={styles.summaryAfter}>
              <AppText variant="caption" tone="secondary">
                After this change
              </AppText>
              <AppText variant="label" style={{ color: after < 0 ? colors.danger : colors.primary }}>
                {formatMoney(after, currency)}
              </AppText>
            </View>
          )}
        </Card>

        <EditSection title="Change">
          <ChipGroup options={BALANCE_ACTIONS} selected={action} labelFor={(option) => BALANCE_ACTION_LABELS[option]} onSelect={changeAction} />
          <FormTextField
            name="amount"
            label={action === "opening" ? "Opening balance" : "Amount"}
            hint={action === "opening" ? "Money already here when you started using Karvi. Replaces the previous opening balance." : undefined}
            required
            icon={Banknote}
            suffix={currencyConfig(currency).symbol}
            placeholder="0"
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoFocus
          />
        </EditSection>

        {action !== "opening" && (
          <EditSection title="Note" description="Saved with the change so you can explain it later.">
            <FormTextField
              name="note"
              label="Note"
              icon={FileText}
              hint="Optional"
              placeholder="e.g. Moved to bank, paid a supplier"
              maxLength={BALANCE_NOTE_MAX}
              multiline
            />
          </EditSection>
        )}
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
    gap: Spacing.md,
  },
  summaryText: {
    flex: 1,
    gap: Spacing.xxs,
  },
  summaryAfter: {
    alignItems: "flex-end",
    gap: Spacing.xxs,
  },
});
