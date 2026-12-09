import type { Href } from "expo-router";
import { Package, PackagePlus, ReceiptText, ShoppingCart, TrendingUp, TriangleAlert, UserPlus, Wallet } from "lucide-react-native";

import type { QuickActionData, StatItem } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

export const HOME_STATS: readonly StatItem[] = [
  { label: "Today's sales", value: formatCurrency(0), icon: TrendingUp, tone: "primary" },
  { label: "Total orders", value: "0", icon: ReceiptText, tone: "info" },
  { label: "Today's profit", value: formatCurrency(0), icon: Wallet, tone: "success" },
  { label: "Low stock", value: "0", hint: "products", icon: TriangleAlert, tone: "warning" },
];

export const HOME_QUICK_ACTIONS: readonly (QuickActionData & { href: Href })[] = [
  { label: "New sale", icon: ShoppingCart, href: "/sales" },
  { label: "Add product", icon: PackagePlus, href: "/products" },
  { label: "Add customer", icon: UserPlus, href: "/customers" },
  { label: "Stock", icon: Package, href: "/products" },
];

export const PROFIT_BREAKDOWN = [
  { label: "Revenue", amount: 0 },
  { label: "Cost of goods", amount: 0 },
  { label: "Expenses", amount: 0 },
] as const;
