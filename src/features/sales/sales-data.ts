import ReceiptText from "lucide-react-native/icons/receipt-text";
import TrendingUp from "lucide-react-native/icons/trending-up";

import type { StatItem } from "@/components/ui";
import type { SalesSummary } from "@/domain/sale";
import { formatMoney } from "@/lib/money";

export function salesStats(today: SalesSummary, currency: string): StatItem[] {
  return [
    { label: "Today's sales", value: formatMoney(today.total, currency), icon: TrendingUp, tone: "primary" },
    { label: "Sales today", value: String(today.count), icon: ReceiptText, tone: "info" },
  ];
}
