import ReceiptText from "lucide-react-native/icons/receipt-text";
import TrendingUp from "lucide-react-native/icons/trending-up";
import Undo2 from "lucide-react-native/icons/undo-2";

import type { StatItem } from "@/components/ui";
import type { SalesSummary } from "@/domain/sale";
import { formatMoney } from "@/lib/money";

export function salesStats(today: SalesSummary, currency: string): StatItem[] {
  const stats: StatItem[] = [
    { label: "Today's sales", value: formatMoney(today.total, currency), icon: TrendingUp, tone: "primary" },
    { label: "Sales today", value: String(today.count), icon: ReceiptText, tone: "info" },
  ];
  if (today.returns > 0) {
    stats.push({
      label: "Refunded today",
      value: formatMoney(today.refunded, currency),
      hint: `${today.returns} return${today.returns === 1 ? "" : "s"}`,
      icon: Undo2,
      tone: "warning",
    });
  }
  return stats;
}
