import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card, IconBadge, PressableScale } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { paymentLabel } from "@/domain/payment";
import type { Sale } from "@/domain/sale";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";

type SalesListProps = {
  sales: readonly Sale[];
  currency: string;
};

export function SalesList({ sales, currency }: SalesListProps) {
  const router = useRouter();
  const colors = useThemeColors();

  return (
    <Card style={styles.list}>
      {sales.map((sale, index) => {
        const total = formatMoney(sale.total, currency);
        const date = formatDateTime(sale.createdAt);
        const items = `${sale.itemCount} item${sale.itemCount === 1 ? "" : "s"}`;
        return (
          <Fragment key={sale.id}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Sale ${sale.saleNumber}, ${total}, ${items}, ${date}, ${paymentLabel({ method: sale.paymentMethod, wallet: sale.wallet, bankName: sale.bankName })}`}
              accessibilityHint="Opens the sale"
              pressedScale={0.98}
              onPress={() => router.push({ pathname: "/sale/[id]", params: { id: sale.id } })}
              style={styles.row}
            >
              <IconBadge icon={ReceiptText} tone="info" />
              <View style={styles.text}>
                <AppText variant="label" numberOfLines={1}>
                  Sale #{sale.saleNumber} · {items}
                </AppText>
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {date} · {paymentLabel({ method: sale.paymentMethod, wallet: sale.wallet, bankName: sale.bankName })}
                </AppText>
              </View>
              <AppText variant="label">{total}</AppText>
              <ChevronRight size={18} color={colors.textMuted} />
            </PressableScale>
          </Fragment>
        );
      })}
    </Card>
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
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40 + Spacing.md,
  },
});
