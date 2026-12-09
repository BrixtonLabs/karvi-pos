import { House, LayoutGrid, Package, ShoppingCart, Users, type LucideIcon } from "lucide-react-native";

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
