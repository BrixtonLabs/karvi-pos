import Boxes from "lucide-react-native/icons/boxes";
import Package from "lucide-react-native/icons/package";
import Tags from "lucide-react-native/icons/tags";
import TriangleAlert from "lucide-react-native/icons/triangle-exclamation-point";

import type { StatItem } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

export const PRODUCT_STATS: readonly StatItem[] = [
  { label: "Products", value: "0", icon: Package, tone: "primary" },
  { label: "Stock value", value: formatCurrency(0), icon: Boxes, tone: "success" },
  { label: "Categories", value: "0", icon: Tags, tone: "info" },
  { label: "Low stock", value: "0", icon: TriangleAlert, tone: "warning" },
];

export const ALL_CATEGORIES = "All";
