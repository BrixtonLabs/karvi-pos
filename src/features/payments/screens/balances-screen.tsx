import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Landmark from "lucide-react-native/icons/landmark";
import Settings2 from "lucide-react-native/icons/settings-2";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, EmptyState, IconButton, Screen, ScreenHeader, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { bankTotal, paymentLabel, WALLET_LABELS, WALLETS, type BalanceAccount, type BalanceAdjustment } from "@/domain/payment";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";

import { AmountList, type AmountRow } from "../components/amount-list";
import { useBalances } from "../hooks/use-balances";
import { PAYMENT_METHOD_ICONS, PAYMENT_METHOD_TONES, paymentTotalRows } from "../payment-presentation";

function adjustmentRow(adjustment: BalanceAdjustment, currency: string): AmountRow {
  const account =
    adjustment.method === "bank_transfer"
      ? (adjustment.bankName ?? "Bank")
      : paymentLabel({ method: adjustment.method, wallet: adjustment.wallet, bankName: null });
  const amount = formatMoney(Math.abs(adjustment.amount), currency);
  let label = adjustment.note ?? (adjustment.amount > 0 ? "Money added" : "Money taken out");
  if (adjustment.kind === "opening") label = "Opening balance";
  return {
    key: adjustment.id,
    label,
    caption: `${account} · ${formatDateTime(adjustment.createdAt)}`,
    amount: adjustment.amount > 0 ? `+ ${amount}` : `- ${amount}`,
    negative: adjustment.amount < 0,
    icon: PAYMENT_METHOD_ICONS[adjustment.method],
    tone: PAYMENT_METHOD_TONES[adjustment.method],
  };
}

export function BalancesScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const { balances, today, adjustments, loading, error, reload } = useBalances();
  const money = (amount: number) => formatMoney(amount, currency);

  const adjust = (account: BalanceAccount) => router.push({ pathname: "/balances/adjust", params: account });
  const openingCaption = (opening: number) => (opening > 0 ? `Opening ${money(opening)}` : "No opening balance");

  const header = (
    <View style={styles.header}>
      <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/more"))} />
      <ScreenHeader title="Cash and bank" subtitle="What your sales brought in, by how customers paid" />
    </View>
  );

  if (error) {
    return (
      <Screen header={header}>
        <EmptyState icon={CircleAlert} title="Couldn't load balances" message={error} actionLabel="Try again" onActionPress={reload} />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen header={header}>
        <View style={styles.loading}>
          <LoadingSpinner color={colors.primary} />
        </View>
      </Screen>
    );
  }

  const balanceRows: AmountRow[] = [
    {
      key: "cash",
      label: "Cash",
      caption: openingCaption(balances.openings.cash),
      amount: money(balances.cash),
      negative: balances.cash < 0,
      icon: PAYMENT_METHOD_ICONS.cash,
      tone: PAYMENT_METHOD_TONES.cash,
      hint: "Adjusts the cash balance or sets its opening balance",
      onPress: () => adjust({ method: "cash" }),
    },
    ...WALLETS.map(
      (wallet): AmountRow => ({
        key: wallet,
        label: WALLET_LABELS[wallet],
        caption: `Wallet · ${openingCaption(balances.openings.wallets[wallet])}`,
        amount: money(balances.wallets[wallet]),
        negative: balances.wallets[wallet] < 0,
        icon: PAYMENT_METHOD_ICONS.wallet,
        tone: PAYMENT_METHOD_TONES.wallet,
        hint: `Adjusts the ${WALLET_LABELS[wallet]} balance or sets its opening balance`,
        onPress: () => adjust({ method: "wallet", wallet }),
      }),
    ),
    ...balances.banks.map(
      ({ bank, balance, opening }): AmountRow => ({
        key: bank.id,
        label: bank.name,
        caption: [bank.accountNumber ? `Account ${bank.accountNumber}` : null, openingCaption(opening), bank.isActive ? null : "Archived"]
          .filter(Boolean)
          .join(" · "),
        amount: money(balance),
        negative: balance < 0,
        icon: PAYMENT_METHOD_ICONS.bank_transfer,
        tone: PAYMENT_METHOD_TONES.bank_transfer,
        hint: "Adjusts this bank balance or sets its opening balance",
        onPress: () => adjust({ method: "bank_transfer", bankId: bank.id }),
      }),
    ),
  ];

  const todayRows = paymentTotalRows(today, currency);

  const banksTotal = bankTotal(balances);

  return (
    <Screen header={header}>
      <Section title="Balances">
        <AmountList rows={balanceRows} />
        <AppText variant="caption" tone="secondary">
          {balances.banks.length > 0
            ? `${money(banksTotal)} across ${balances.banks.length} bank${balances.banks.length === 1 ? "" : "s"}. `
            : ""}
          Tap a balance to set its opening balance, or to add or take out money, for example cash moved to the bank.
        </AppText>
      </Section>

      <Section title="Banks" actionLabel="Manage" onActionPress={() => router.push("/banks")}>
        {balances.banks.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="No banks yet"
            message="Add the bank accounts customers transfer money to, so you can record bank transfer sales."
            actionLabel="Add bank"
            onActionPress={() => router.push("/banks/new")}
          />
        ) : (
          <AppText variant="caption" tone="secondary">
            Add, rename or archive the banks customers pay into.
          </AppText>
        )}
      </Section>

      <Section title="Today's sales">
        <AmountList rows={todayRows} />
      </Section>

      <Section title="Recent adjustments">
        {adjustments.length > 0 ? (
          <AmountList rows={adjustments.map((adjustment) => adjustmentRow(adjustment, currency))} />
        ) : (
          <EmptyState icon={Settings2} title="No adjustments yet" message="Money you add or take out of a balance will be listed here." />
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.lg,
    alignItems: "flex-start",
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
});
