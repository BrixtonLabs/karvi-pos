import type { LucideIcon } from "lucide-react-native";
import House from "lucide-react-native/icons/house";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import Package from "lucide-react-native/icons/package";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import Users from "lucide-react-native/icons/users";

export type TabRoute = {
  name: string;
  title: string;
  icon: LucideIcon;
};

export const TAB_ROUTES: readonly TabRoute[] = [
  { name: "index", title: "Home", icon: House },
  { name: "sales", title: "Sales", icon: ShoppingCart },
  { name: "products", title: "Products", icon: Package },
  { name: "customers", title: "Customers", icon: Users },
  { name: "more", title: "More", icon: LayoutGrid },
];

export function findTabRoute(name: string) {
  return TAB_ROUTES.find((route) => route.name === name);
}
