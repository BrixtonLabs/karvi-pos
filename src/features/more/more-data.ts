import { ChartColumn, Settings, Store, Tags, Truck, Wallet } from "lucide-react-native";

import type { MenuItemData } from "@/components/ui";

export const BUSINESS_MENU: readonly MenuItemData[] = [
  { title: "Categories", subtitle: "Organize your products", icon: Tags, tone: "warning", href: "/categories" },
  { title: "Expenses", subtitle: "Rent, salaries, bills and more", icon: Wallet, tone: "danger" },
  { title: "Reports", subtitle: "Sales, profit and stock reports", icon: ChartColumn, tone: "info" },
  { title: "Suppliers", subtitle: "Purchases and payables", icon: Truck, tone: "success" },
];

export const ACCOUNT_MENU: readonly MenuItemData[] = [
  { title: "Business profile", subtitle: "Name, address and currency", icon: Store },
  { title: "Settings", subtitle: "Preferences and app settings", icon: Settings, tone: "warning", href: "/settings" },
];
