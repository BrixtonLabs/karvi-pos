import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import Undo2 from "lucide-react-native/icons/undo-2";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card, IconBadge, PressableScale } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { salePaymentsLabel } from "@/domain/payment";
import type { Sale } from "@/domain/sale";
import { RETURN_STATE_LABELS } from "@/domain/sale-return";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";

type SalesListProps = {
  sales: readonly Sale[];
  currency: string;
};

export function SalesList({ sales, currency }: SalesListProps) {
  const colors = useThemeColors();

  return (
    <Card style={styles.list}>
      {sales.map((sale, index) => (
        <Fragment key={sale.id}>
          {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <SaleRow sale={sale} currency={currency} />
        </Fragment>
      ))}
    </Card>
  );
}

export function SaleRow({ sale, currency }: { sale: Sale; currency: string }) {
  const router = useRouter();
  const colors = useThemeColors();
  const total = formatMoney(sale.total, currency);
  const date = formatDateTime(sale.createdAt);
  const items = `${sale.itemCount} item${sale.itemCount === 1 ? "" : "s"}`;
  const returned = sale.returnState === "none" ? null : RETURN_STATE_LABELS[sale.returnState];
  const refunded = sale.refunded > 0 ? formatMoney(sale.refunded, currency) : null;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Sale ${sale.saleNumber}, ${total}, ${items}, ${date}, ${salePaymentsLabel(sale.payments)}${returned ? `, ${returned}, refunded ${refunded}` : ""}`}
      accessibilityHint="Opens the sale"
      pressedScale={0.98}
      onPress={() => router.push({ pathname: "/sale/[id]", params: { id: sale.id } })}
      style={styles.row}
    >
      <IconBadge icon={returned ? Undo2 : ReceiptText} tone={returned ? "warning" : "info"} />
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          Sale #{sale.saleNumber} · {items}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {date} · {sale.customerName ? `${sale.customerName} · ` : ""}{salePaymentsLabel(sale.payments)}
        </AppText>
        {returned && (
          <AppText variant="caption" numberOfLines={1} style={{ color: colors.warning }}>
            {returned} · {refunded} refunded
          </AppText>
        )}
      </View>
      <AppText variant="label" style={sale.returnState === "full" ? [styles.struck, { color: colors.textMuted }] : undefined}>
        {total}
      </AppText>
      <ChevronRight size={18} color={colors.textMuted} />
    </PressableScale>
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
    minWidth: 0,
    gap: Spacing.xxs,
  },
  struck: {
    textDecorationLine: "line-through",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40 + Spacing.md,
  },
});
