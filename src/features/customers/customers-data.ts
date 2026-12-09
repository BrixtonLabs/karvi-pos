import Banknote from "lucide-react-native/icons/banknote";
import HandCoins from "lucide-react-native/icons/hand-coins";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import Users from "lucide-react-native/icons/users";

import type { StatItem } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

export const CUSTOMER_STATS: readonly StatItem[] = [
  { label: "Customers", value: "0", icon: Users, tone: "primary" },
  { label: "To receive", value: formatCurrency(0), hint: "Udharo", icon: HandCoins, tone: "warning" },
  { label: "Credit sales", value: "0", icon: ReceiptText, tone: "info" },
  { label: "Collected today", value: formatCurrency(0), icon: Banknote, tone: "success" },
];
