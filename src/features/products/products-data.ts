import { Boxes, Package, Tags, TriangleAlert } from "lucide-react-native";

import type { StatItem } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

export const PRODUCT_STATS: readonly StatItem[] = [
  { label: "Products", value: "0", icon: Package, tone: "primary" },
  { label: "Stock value", value: formatCurrency(0), icon: Boxes, tone: "success" },
  { label: "Categories", value: "0", icon: Tags, tone: "info" },
  { label: "Low stock", value: "0", icon: TriangleAlert, tone: "warning" },
];

export const PRODUCT_CATEGORIES = ["All"] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
