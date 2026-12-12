import EllipsisVertical from "lucide-react-native/icons/ellipsis-vertical";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { isLowStock, type ProductWithRelations } from "@/domain/product";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";

import { categoryLabel, stockLabel } from "../utils/product-formatters";

import { ProductThumbnail } from "./product-thumbnail";

type ProductCardProps = {
  product: ProductWithRelations;
  currency: string;
  showStock: boolean;
  showLowStock: boolean;
  onOpen: (product: ProductWithRelations) => void;
  onMore: (product: ProductWithRelations) => void;
};

export const ProductCard = memo(function ProductCard({ product, currency, showStock, showLowStock, onOpen, onMore }: ProductCardProps) {
  const colors = useThemeColors();
  const price = formatMoney(product.sellingPrice, currency);
  const category = categoryLabel(product);
  const tracked = showStock && product.trackStock;
  const inStock = product.stockQuantity > 0;
  const low = tracked && showLowStock && inStock && isLowStock(product);
  const stock = tracked ? (!inStock ? "Out of stock" : low ? `Low stock · ${stockLabel(product)}` : `${stockLabel(product)} in stock`) : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.mainSlot}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${product.name}, ${category}, ${price}${stock ? `, ${stock}` : ""}${product.isActive ? "" : ", archived"}`}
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
            <View style={styles.priceRow}>
              <AppText variant="label" tone="primary">
                {price}
                {product.unitSymbol ? (
                  <AppText variant="caption" tone="muted">
                    {` / ${product.unitSymbol}`}
                  </AppText>
                ) : null}
              </AppText>
              {stock && (
                <AppText variant="caption" numberOfLines={1} tone="secondary" style={[styles.stock, !inStock && { color: colors.danger }, low && { color: colors.warning }]}>
                  {stock}
                </AppText>
              )}
            </View>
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
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.sm,
  },
  stock: {
    flexShrink: 1,
    textAlign: "right",
  },
  more: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.xs,
  },
});
