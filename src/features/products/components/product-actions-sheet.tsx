import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import Eye from "lucide-react-native/icons/eye";
import Layers from "lucide-react-native/icons/layers";
import Pencil from "lucide-react-native/icons/pencil";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, type ActionSheetAction } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { ProductWithRelations } from "@/domain/product";
import { formatMoney } from "@/lib/money";
import { useActionSheetStore } from "@/stores/action-sheet-store";

import { categoryLabel } from "../utils/product-formatters";

import { ProductThumbnail } from "./product-thumbnail";

type ProductActionHandlers = {
  onView: (product: ProductWithRelations) => void;
  onEdit: (product: ProductWithRelations) => void;
  onArchive: (product: ProductWithRelations) => void;
  onRestore: (product: ProductWithRelations) => void;
  onAdjustStock?: (product: ProductWithRelations) => void;
};

export function useProductActionsSheet(currency: string, { onView, onEdit, onArchive, onRestore, onAdjustStock }: ProductActionHandlers) {
  const open = useActionSheetStore((state) => state.open);

  return useCallback(
    (product: ProductWithRelations) => {
      const actions: ActionSheetAction[] = [
        { key: "view", label: "View details", icon: Eye, onPress: () => onView(product) },
        {
          key: "edit",
          label: "Edit product",
          description: "Change name, price, category and more",
          icon: Pencil,
          onPress: () => onEdit(product),
        },
        ...(onAdjustStock && product.isActive && product.trackStock
          ? [
              {
                key: "adjust-stock",
                label: "Adjust stock",
                description: "Record a delivery, damage or correction",
                icon: Layers,
                tone: "info" as const,
                onPress: () => onAdjustStock(product),
              },
            ]
          : []),
        product.isActive
          ? {
              key: "archive",
              label: "Archive",
              description: "Hide it from your product list",
              icon: Archive,
              destructive: true,
              onPress: () => onArchive(product),
            }
          : {
              key: "restore",
              label: "Restore",
              description: "Move it back to active products",
              icon: ArchiveRestore,
              tone: "success",
              onPress: () => onRestore(product),
            },
      ];
      open({ header: <ProductSheetHeader product={product} currency={currency} />, actions });
    },
    [open, currency, onView, onEdit, onArchive, onRestore, onAdjustStock],
  );
}

function ProductSheetHeader({ product, currency }: { product: ProductWithRelations; currency: string }) {
  return (
    <View style={styles.header}>
      <ProductThumbnail uri={product.imageUri} size={44} muted={!product.isActive} />
      <View style={styles.text}>
        <AppText variant="heading" numberOfLines={1}>
          {product.name}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {categoryLabel(product)} · {formatMoney(product.sellingPrice, currency)}
          {product.isActive ? "" : " · Archived"}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
