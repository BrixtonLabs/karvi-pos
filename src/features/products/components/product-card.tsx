import EllipsisVertical from "lucide-react-native/icons/ellipsis-vertical";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import type { ProductWithRelations } from "@/domain/product";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";

import { categoryLabel } from "../utils/product-formatters";

import { ProductThumbnail } from "./product-thumbnail";

type ProductCardProps = {
  product: ProductWithRelations;
  currency: string;
  onOpen: (product: ProductWithRelations) => void;
  onMore: (product: ProductWithRelations) => void;
};

export const ProductCard = memo(function ProductCard({ product, currency, onOpen, onMore }: ProductCardProps) {
  const colors = useThemeColors();
  const price = formatMoney(product.sellingPrice, currency);
  const category = categoryLabel(product);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.mainSlot}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${product.name}, ${category}, ${price}${product.isActive ? "" : ", archived"}`}
          accessibilityHint="Opens product details"
          pressedScale={0.98}
          onPress={() => onOpen(product)}
          style={styles.main}
        >
          <ProductThumbnail uri={product.imageUri} muted={!product.isActive} />
          <View style={styles.text}>
            <AppText variant="label" numberOfLines={1} tone={product.isActive ? "default" : "secondary"}>
              {product.name}
            </AppText>
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {category}
              {product.sku ? ` · SKU ${product.sku}` : ""}
            </AppText>
            <AppText variant="label" tone="primary">
              {price}
              {product.unitSymbol ? (
                <AppText variant="caption" tone="muted">
                  {` / ${product.unitSymbol}`}
                </AppText>
              ) : null}
            </AppText>
          </View>
        </PressableScale>
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`More actions for ${product.name}`}
        hitSlop={8}
        pressedScale={0.9}
        onPress={() => onMore(product)}
        style={styles.more}
      >
        <EllipsisVertical size={20} color={colors.textSecondary} />
      </PressableScale>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: Spacing.md,
  },
  mainSlot: {
    flex: 1,
    minWidth: 0,
  },
  main: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
  more: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.xs,
  },
});
