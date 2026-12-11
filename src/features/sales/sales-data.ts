import ReceiptText from "lucide-react-native/icons/receipt-text";
import TrendingUp from "lucide-react-native/icons/trending-up";

import type { StatItem } from "@/components/ui";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type PaymentTotals } from "@/domain/payment";
import type { AmountRow } from "@/features/payments/components/amount-list";
import { PAYMENT_METHOD_ICONS, PAYMENT_METHOD_TONES } from "@/features/payments/payment-presentation";
import type { SalesSummary } from "@/domain/sale";
import { formatMoney } from "@/lib/money";

export function salesStats(today: SalesSummary, currency: string): StatItem[] {
  return [
    { label: "Today's sales", value: formatMoney(today.total, currency), icon: TrendingUp, tone: "primary" },
    { label: "Sales today", value: String(today.count), icon: ReceiptText, tone: "info" },
  ];
}

export function paymentRows(payments: PaymentTotals, currency: string): AmountRow[] {
  return PAYMENT_METHODS.map((method) => ({
    key: method,
    label: PAYMENT_METHOD_LABELS[method],
    amount: formatMoney(payments[method], currency),
    icon: PAYMENT_METHOD_ICONS[method],
    tone: PAYMENT_METHOD_TONES[method],
  }));
}
