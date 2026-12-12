import ChartColumn from "lucide-react-native/icons/chart-column";
import HandCoins from "lucide-react-native/icons/hand-coins";
import Landmark from "lucide-react-native/icons/landmark";
import Ruler from "lucide-react-native/icons/ruler";
import Settings from "lucide-react-native/icons/settings";
import Store from "lucide-react-native/icons/store";
import Tags from "lucide-react-native/icons/tags";
import Truck from "lucide-react-native/icons/truck";
import User from "lucide-react-native/icons/user";
import Wallet from "lucide-react-native/icons/wallet";

import type { MenuItemData } from "@/components/ui";

export const BUSINESS_MENU: readonly MenuItemData[] = [
  { title: "Cash and bank", subtitle: "Sales by payment and balances", icon: HandCoins, tone: "success", href: "/balances" },
  { title: "Banks", subtitle: "Accounts customers transfer to", icon: Landmark, tone: "info", href: "/banks" },
  { title: "Categories", subtitle: "Organize your products", icon: Tags, tone: "warning", href: "/categories" },
  { title: "Units", subtitle: "Pieces, kilograms, packets and more", icon: Ruler, tone: "primary", href: "/units" },
  { title: "Expenses", subtitle: "Rent, salaries, bills and more", icon: Wallet, tone: "danger", href: "/expenses" },
  { title: "Reports", subtitle: "Sales, profit and stock reports", icon: ChartColumn, tone: "info" },
  { title: "Suppliers", subtitle: "Purchases and payables", icon: Truck, tone: "success" },
];

export const ACCOUNT_MENU: readonly MenuItemData[] = [
  { title: "Business profile", subtitle: "Name, contact, tax and stock", icon: Store, href: "/business/profile" },
  { title: "Personal info", subtitle: "Your name, phone and email", icon: User, tone: "info", href: "/business/owner" },
  { title: "Settings", subtitle: "Preferences and app settings", icon: Settings, tone: "warning", href: "/settings" },
];
