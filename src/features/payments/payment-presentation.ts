import type { LucideIcon } from "lucide-react-native";
import Banknote from "lucide-react-native/icons/banknote";
import Landmark from "lucide-react-native/icons/landmark";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import Smartphone from "lucide-react-native/icons/smartphone";

import { CREDIT_LABEL, PAYMENT_METHOD_LABELS, WALLET_LABELS, WALLETS, type PaymentMethod, type PaymentTotals } from "@/domain/payment";
import type { Tone } from "@/hooks/use-tone-color";
import { formatMoney } from "@/lib/money";

import type { AmountRow } from "./components/amount-list";

export const PAYMENT_METHOD_ICONS: Record<PaymentMethod, LucideIcon> = {
  cash: Banknote,
  wallet: Smartphone,
  bank_transfer: Landmark,
};

export const CREDIT_ICON: LucideIcon = NotebookPen;

export const PAYMENT_METHOD_TONES: Record<PaymentMethod, Tone> = {
  cash: "success",
  wallet: "info",
  bank_transfer: "primary",
};

export function paymentTotalRows(totals: PaymentTotals, currency: string): AmountRow[] {
  return [
    { key: "cash", label: PAYMENT_METHOD_LABELS.cash, amount: formatMoney(totals.cash, currency), icon: PAYMENT_METHOD_ICONS.cash, tone: PAYMENT_METHOD_TONES.cash },
    ...WALLETS.map(
      (wallet): AmountRow => ({
        key: wallet,
        label: WALLET_LABELS[wallet],
        caption: "Wallet",
        amount: formatMoney(totals.wallets[wallet], currency),
        icon: PAYMENT_METHOD_ICONS.wallet,
        tone: PAYMENT_METHOD_TONES.wallet,
      }),
    ),
    {
      key: "bank_transfer",
      label: PAYMENT_METHOD_LABELS.bank_transfer,
      amount: formatMoney(totals.bankTransfer, currency),
      icon: PAYMENT_METHOD_ICONS.bank_transfer,
      tone: PAYMENT_METHOD_TONES.bank_transfer,
    },
    ...(totals.credit > 0
      ? [{ key: "credit", label: CREDIT_LABEL, caption: "Not paid yet", amount: formatMoney(totals.credit, currency), icon: CREDIT_ICON, tone: "warning" as const }]
      : []),
  ];
}
