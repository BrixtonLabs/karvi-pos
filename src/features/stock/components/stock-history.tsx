import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import History from "lucide-react-native/icons/history";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { ProductWithRelations } from "@/domain/product";
import { STOCK_REASON_LABELS, type StockMovement } from "@/domain/stock";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatQuantity } from "@/lib/quantity";

import { useStockHistory } from "../hooks/use-stock-history";

type StockHistoryProps = {
  product: ProductWithRelations;
  onAdjust?: () => void;
};

function withUnit(quantity: string, unitSymbol: string | null) {
  return unitSymbol ? `${quantity} ${unitSymbol}` : quantity;
}

function changeLabel(movement: StockMovement, unitSymbol: string | null) {
  const amount = formatQuantity(Math.abs(movement.quantityChange));
  return withUnit(`${movement.quantityChange < 0 ? "−" : "+"}${amount}`, unitSymbol);
}

export function StockHistory({ product, onAdjust }: StockHistoryProps) {
  const colors = useThemeColors();
  const { items, hasMore, error, loading, loadingMore, loadMore, reload } = useStockHistory(product.id);

  let content;
  if (error && items.length === 0) {
    content = <EmptyState icon={CircleAlert} title="Couldn't load stock history" message={error} actionLabel="Try again" onActionPress={reload} />;
  } else if (loading) {
    content = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (items.length === 0) {
    content = (
      <EmptyState
        icon={History}
        title="No stock changes yet"
        message="Deliveries, damage and corrections you record will appear here."
        actionLabel={onAdjust ? "Adjust stock" : undefined}
        onActionPress={onAdjust}
      />
    );
  } else {
    content = (
      <>
        <Card style={styles.list}>
          {items.map((movement, index) => {
            const change = changeLabel(movement, product.unitSymbol);
            const balance = withUnit(formatQuantity(movement.quantityAfter), product.unitSymbol);
            const reason = STOCK_REASON_LABELS[movement.reason];
            const date = formatDateTime(movement.createdAt);
            return (
              <Fragment key={movement.id}>
                {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                <View
                  style={styles.row}
                  accessible
                  accessibilityLabel={`${reason}, ${change}, stock after ${balance}, ${date}${movement.note ? `, ${movement.note}` : ""}`}
                >
                  <View style={styles.text}>
                    <AppText variant="label" numberOfLines={1}>
                      {reason}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {date}
                    </AppText>
                    {movement.note && (
                      <AppText variant="caption" tone="muted">
                        {movement.note}
                      </AppText>
                    )}
                  </View>
                  <View style={styles.amounts}>
                    <AppText variant="label" style={{ color: movement.quantityChange < 0 ? colors.danger : colors.success }}>
                      {change}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      Stock {balance}
                    </AppText>
                  </View>
                </View>
              </Fragment>
            );
          })}
        </Card>
        {hasMore && <Button label="Show more" variant="soft" loading={loadingMore} onPress={() => void loadMore()} />}
      </>
    );
  }

  return (
    <Section title="Stock history" actionLabel={onAdjust ? "Adjust stock" : undefined} onActionPress={onAdjust}>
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
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
  amounts: {
    alignItems: "flex-end",
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
  },
});
