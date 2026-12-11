import type { Href } from "expo-router";
import Package from "lucide-react-native/icons/package";
import PackagePlus from "lucide-react-native/icons/package-plus";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import TrendingUp from "lucide-react-native/icons/trending-up";
import TriangleAlert from "lucide-react-native/icons/triangle-exclamation-point";
import UserPlus from "lucide-react-native/icons/user-plus";
import Wallet from "lucide-react-native/icons/wallet";

import type { QuickActionData, StatItem } from "@/components/ui";
import type { SalesSummary } from "@/domain/sale";
import { formatCurrency } from "@/lib/format";
import { formatMoney } from "@/lib/money";

export function homeStats(today: SalesSummary, currency: string): StatItem[] {
  return [
    { label: "Today's sales", value: formatMoney(today.total, currency), icon: TrendingUp, tone: "primary" },
    { label: "Sales today", value: String(today.count), icon: ReceiptText, tone: "info" },
    { label: "Today's profit", value: formatCurrency(0), icon: Wallet, tone: "success" },
  ];
}

export function lowStockStat(count: number): StatItem {
  return { label: "Low stock", value: String(count), hint: count === 1 ? "product" : "products", icon: TriangleAlert, tone: "warning" };
}

export const HOME_QUICK_ACTIONS: readonly (QuickActionData & { href: Href })[] = [
  { label: "New sale", icon: ShoppingCart, href: "/sale/new" },
  { label: "Add product", icon: PackagePlus, href: "/products" },
  { label: "Add customer", icon: UserPlus, href: "/customers" },
  { label: "Stock", icon: Package, href: "/products" },
];

export const PROFIT_BREAKDOWN = [
  { label: "Revenue", amount: 0 },
  { label: "Cost of goods", amount: 0 },
  { label: "Expenses", amount: 0 },
] as const;
