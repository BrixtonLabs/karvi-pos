import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import PackageCheck from "lucide-react-native/icons/package-check";
import TriangleAlert from "lucide-react-native/icons/triangle-exclamation-point";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card, EmptyState, IconBadge, PressableScale, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { ProductWithRelations } from "@/domain/product";
import { stockLabel } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useProductStore } from "@/stores/product-store";

type LowStockAlertsProps = {
  products: ProductWithRelations[];
  total: number;
  error: string | null;
};

export function LowStockAlerts({ products, total, error }: LowStockAlertsProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const setListView = useProductStore((state) => state.setListView);

  const viewAll = () => {
    setListView("low");
    router.navigate("/products");
  };

  let content;
  if (products.length === 0) {
    content = error ? (
      <EmptyState icon={TriangleAlert} title="Couldn't check your stock" message={error} />
    ) : (
      <EmptyState
        icon={PackageCheck}
        title="All stocked up"
        message="Products at or below their low stock level will show up here."
      />
    );
  } else {
    content = (
      <Card style={styles.list}>
        {products.map((product, index) => {
          const out = product.stockQuantity <= 0;
          const status = out ? "Out of stock" : `${stockLabel(product)} left`;
          return (
            <Fragment key={product.id}>
              {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`${product.name}, ${status}`}
                accessibilityHint="Opens product details"
                pressedScale={0.98}
                onPress={() => router.push({ pathname: "/product/[id]", params: { id: product.id } })}
                style={styles.row}
              >
                <IconBadge icon={TriangleAlert} tone={out ? "danger" : "warning"} />
                <View style={styles.text}>
                  <AppText variant="label" numberOfLines={1}>
                    {product.name}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1} style={{ color: out ? colors.danger : colors.warning }}>
                    {status}
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </PressableScale>
            </Fragment>
          );
        })}
      </Card>
    );
  }

  return (
    <Section title="Low-stock alerts" actionLabel={total > products.length ? `View all ${total}` : "View stock"} onActionPress={viewAll}>
      {content}
    </Section>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40 + Spacing.md,
  },
});
