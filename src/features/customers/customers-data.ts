import { Banknote, HandCoins, ReceiptText, Users } from "lucide-react-native";

import type { StatItem } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

export const CUSTOMER_STATS: readonly StatItem[] = [
  { label: "Customers", value: "0", icon: Users, tone: "primary" },
  { label: "To receive", value: formatCurrency(0), hint: "Udharo", icon: HandCoins, tone: "warning" },
  { label: "Credit sales", value: "0", icon: ReceiptText, tone: "info" },
  { label: "Collected today", value: formatCurrency(0), icon: Banknote, tone: "success" },
];
