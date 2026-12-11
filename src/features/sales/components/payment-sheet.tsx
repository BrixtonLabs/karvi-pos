import Check from "lucide-react-native/icons/check";
import Plus from "lucide-react-native/icons/plus";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, ChipGroup, IconButton } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import {
  DEFAULT_PAYMENT_METHOD,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  WALLET_LABELS,
  WALLETS,
  type PaymentMethod,
  type SalePayment,
  type Wallet,
} from "@/domain/payment";
import { useBanks } from "@/features/payments/hooks/use-banks";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { formatMoney } from "@/lib/money";

type PaymentSheetProps = {
  total: number;
  currency: string;
  saving: boolean;
  onSubmit: (payment: SalePayment) => void;
  onAddBank: () => void;
  onClose: () => void;
};

export function PaymentSheet({ total, currency, saving, onSubmit, onAddBank, onClose }: PaymentSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { banks, loading } = useBanks();
  const [method, setMethod] = useState<PaymentMethod>(DEFAULT_PAYMENT_METHOD);
  const [wallet, setWallet] = useState<Wallet>(WALLETS[0]);
  const [chosenBankId, setChosenBankId] = useState<string | null>(null);

  const bankId = banks.some((bank) => bank.id === chosenBankId) ? chosenBankId : (banks[0]?.id ?? null);
  const needsBank = method === "bank_transfer" && !bankId;
  const close = saving ? () => {} : onClose;
  const bankNames = new Map(banks.map((bank) => [bank.id, bank.name]));

  const submit = () => {
    if (needsBank) return;
    onSubmit({ method, wallet: method === "wallet" ? wallet : null, bankId: method === "bank_transfer" ? bankId : null });
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View style={styles.root}>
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

          <View style={styles.group}>
            <AppText variant="label">How did the customer pay?</AppText>
            <ChipGroup options={PAYMENT_METHODS} selected={method} labelFor={(option) => PAYMENT_METHOD_LABELS[option]} onSelect={setMethod} />
          </View>

          {method === "wallet" && (
            <View style={styles.group}>
              <AppText variant="label">Which wallet?</AppText>
              <ChipGroup options={WALLETS} selected={wallet} labelFor={(option) => WALLET_LABELS[option]} onSelect={setWallet} />
            </View>
          )}

          {method === "bank_transfer" && (
            <View style={styles.group}>
              <AppText variant="label">Paid into</AppText>
              {loading ? (
                <LoadingSpinner color={colors.primary} />
              ) : bankId ? (
                <ChipGroup
                  options={banks.map((bank) => bank.id)}
                  selected={bankId}
                  labelFor={(id) => bankNames.get(id) ?? "Bank"}
                  onSelect={setChosenBankId}
                />
              ) : (
                <View style={[styles.notice, { backgroundColor: colors.accent }]}>
                  <AppText variant="caption" tone="secondary">
                    Add the bank this customer paid into to record a bank transfer.
                  </AppText>
                  <Button label="Add bank" icon={Plus} variant="soft" size="sm" onPress={onAddBank} />
                </View>
              )}
            </View>
          )}

          <Button
            label={saving ? "Saving…" : "Complete sale"}
            icon={Check}
            size="lg"
            loading={saving}
            disabled={saving || needsBank}
            onPress={submit}
          />
        </View>
      </View>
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
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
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
