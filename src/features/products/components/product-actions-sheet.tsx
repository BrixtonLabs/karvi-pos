import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import Eye from "lucide-react-native/icons/eye";
import Pencil from "lucide-react-native/icons/pencil";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ActionSheet, AppText, type ActionSheetAction } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { ProductWithRelations } from "@/domain/product";
import { formatMoney } from "@/lib/money";

import { categoryLabel } from "../utils/product-formatters";

import { ProductThumbnail } from "./product-thumbnail";

type ProductActionsSheetProps = {
  product: ProductWithRelations | null;
  currency: string;
  onClose: () => void;
  onView: (product: ProductWithRelations) => void;
  onEdit: (product: ProductWithRelations) => void;
  onArchive: (product: ProductWithRelations) => void;
  onRestore: (product: ProductWithRelations) => void;
};

export function ProductActionsSheet({ product, currency, onClose, onView, onEdit, onArchive, onRestore }: ProductActionsSheetProps) {
  const [shown, setShown] = useState(product);
  if (product && product !== shown) setShown(product);

  if (!shown) return null;

  const actions: ActionSheetAction[] = [
    { key: "view", label: "View details", icon: Eye, onPress: () => onView(shown) },
    { key: "edit", label: "Edit product", description: "Change name, price, category and more", icon: Pencil, onPress: () => onEdit(shown) },
    shown.isActive
      ? {
          key: "archive",
          label: "Archive",
          description: "Hide it from your product list",
          icon: Archive,
          destructive: true,
          onPress: () => onArchive(shown),
        }
      : {
          key: "restore",
          label: "Restore",
          description: "Move it back to active products",
          icon: ArchiveRestore,
          tone: "success",
          onPress: () => onRestore(shown),
        },
  ];

  return (
    <ActionSheet
      visible={product !== null}
      onClose={onClose}
      actions={actions}
      header={
        <View style={styles.header}>
          <ProductThumbnail uri={shown.imageUri} size={44} muted={!shown.isActive} />
          <View style={styles.text}>
            <AppText variant="heading" numberOfLines={1}>
              {shown.name}
            </AppText>
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {categoryLabel(shown)} · {formatMoney(shown.sellingPrice, currency)}
              {shown.isActive ? "" : " · Archived"}
            </AppText>
          </View>
        </View>
      }
    />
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
