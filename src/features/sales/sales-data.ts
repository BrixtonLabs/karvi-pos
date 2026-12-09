import HandCoins from "lucide-react-native/icons/hand-coins";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import TrendingUp from "lucide-react-native/icons/trending-up";
import Undo2 from "lucide-react-native/icons/undo-2";

import type { StatItem } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

export const SALES_STATS: readonly StatItem[] = [
  { label: "Today's sales", value: formatCurrency(0), icon: TrendingUp, tone: "primary" },
  { label: "Transactions", value: "0", icon: ReceiptText, tone: "info" },
  { label: "Credit given", value: formatCurrency(0), icon: HandCoins, tone: "warning" },
  { label: "Returns", value: formatCurrency(0), icon: Undo2, tone: "danger" },
];

export const SALES_FILTERS = ["All", "Paid", "Credit", "Returned"] as const;

export type SalesFilter = (typeof SALES_FILTERS)[number];
