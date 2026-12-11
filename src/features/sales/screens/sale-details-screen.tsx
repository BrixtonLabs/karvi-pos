import { useLocalSearchParams, useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import CircleCheck from "lucide-react-native/icons/circle-check";
import Plus from "lucide-react-native/icons/plus";
import { Fragment } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, IconButton } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { paymentLabel, PAYMENT_METHOD_LABELS, shortPaymentLabel, type SalePaymentLine } from "@/domain/payment";
import type { SaleWithItems } from "@/domain/sale";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { discountLabel } from "@/lib/discount";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { taxRateLabel } from "@/lib/tax";
import { useAppStore } from "@/stores/app-store";

import { useSale } from "../hooks/use-sales";

export function SaleDetailsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id, completed } = useLocalSearchParams<{ id: string; completed?: string }>();
  const { sale, loading, notFound, error, reload } = useSale(id);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/sales"));

  if (sale) return <SaleDetails sale={sale} justCompleted={completed === "1"} onBack={goBack} />;

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Sale not found" : "Couldn't load sale"}
          message={notFound ? "It may belong to another business or no longer exist." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? goBack : reload}
        />
      )}
    </View>
  );
}

function SaleDetails({ sale, justCompleted, onBack }: { sale: SaleWithItems; justCompleted: boolean; onBack: () => void }) {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const total = formatMoney(sale.total, currency);
  const single = sale.payments.length === 1 ? sale.payments[0] : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={ChevronLeft} label="Go back" onPress={onBack} />
        <AppText variant="heading" accessibilityRole="header">
          Sale #{sale.saleNumber}
        </AppText>
        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {justCompleted && (
          <View
            accessibilityRole="alert"
            style={[styles.banner, { backgroundColor: withAlpha(colors.success, 0.12), borderColor: withAlpha(colors.success, 0.3) }]}
          >
            <CircleCheck size={20} color={colors.success} />
            <AppText variant="label" style={[styles.bannerText, { color: colors.success }]}>
              Sale completed
            </AppText>
          </View>
        )}

        <View style={styles.summary}>
          <AppText variant="caption" tone="secondary">
            {formatDateTime(sale.createdAt)}
          </AppText>
          <AppText variant="display">{total}</AppText>
          <AppText variant="caption" tone="secondary">
            {sale.itemCount} item{sale.itemCount === 1 ? "" : "s"}
          </AppText>
        </View>

        <Card style={styles.list}>
          {sale.items.map((item, index) => {
            const quantity = item.unitSymbol ? `${formatQuantity(item.quantity)} ${item.unitSymbol}` : formatQuantity(item.quantity);
            const price = formatMoney(item.unitPrice, currency);
            const amount = formatMoney(item.lineTotal, currency);
            return (
              <Fragment key={item.id}>
                {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                <View style={styles.row} accessible accessibilityLabel={`${item.productName}, ${quantity} at ${price}${item.discount ? `, discount ${formatMoney(item.discountAmount, currency)}` : ""}, ${amount}`}>
                  <View style={styles.rowText}>
                    <AppText variant="label" numberOfLines={2}>
                      {item.productName}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {quantity} × {price}
                    </AppText>
                    {item.discount && (
                      <AppText variant="caption" style={{ color: colors.success }}>
                        Discount ({discountLabel(item.discount, currency)}) − {formatMoney(item.discountAmount, currency)}
                      </AppText>
                    )}
                  </View>
                  <AppText variant="label">{amount}</AppText>
                </View>
              </Fragment>
            );
          })}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          {(sale.discount || sale.taxAmount > 0) && (
            <>
              <View style={styles.row} accessible accessibilityLabel={`Subtotal ${formatMoney(sale.subtotal, currency)}`}>
                <AppText tone="secondary" style={styles.rowText}>
                  Subtotal
                </AppText>
                <AppText variant="label">{formatMoney(sale.subtotal, currency)}</AppText>
              </View>
              {sale.discount && (
                <View style={styles.row} accessible accessibilityLabel={`Discount ${formatMoney(sale.discountAmount, currency)}`}>
                  <AppText tone="secondary" style={styles.rowText}>
                    Discount ({discountLabel(sale.discount, currency)})
                  </AppText>
                  <AppText variant="label" style={{ color: colors.success }}>
                    − {formatMoney(sale.discountAmount, currency)}
                  </AppText>
                </View>
              )}
              {sale.taxAmount > 0 && (
                <View style={styles.row} accessible accessibilityLabel={`Tax ${taxRateLabel(sale.taxRate)}, ${formatMoney(sale.taxAmount, currency)}`}>
                  <AppText tone="secondary" style={styles.rowText}>
                    Tax ({taxRateLabel(sale.taxRate)})
                  </AppText>
                  <AppText variant="label">+ {formatMoney(sale.taxAmount, currency)}</AppText>
                </View>
              )}
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
            </>
          )}
          <View style={styles.row} accessible accessibilityLabel={`Total ${total}`}>
            <AppText variant="heading" style={styles.rowText}>
              Total
            </AppText>
            <AppText variant="heading" tone="primary">
              {total}
            </AppText>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          {single ? (
            <View style={styles.row} accessible accessibilityLabel={`Paid by ${paymentLabel(single)}`}>
              <AppText tone="secondary">Paid by</AppText>
              <View style={styles.paidBy}>
                <AppText variant="label" style={styles.alignEnd}>
                  {single.method === "bank_transfer" ? PAYMENT_METHOD_LABELS.bank_transfer : paymentLabel(single)}
                </AppText>
                {single.method === "bank_transfer" && single.bankName && (
                  <AppText variant="caption" tone="secondary" style={styles.alignEnd}>
                    {single.bankName}
                  </AppText>
                )}
              </View>
            </View>
          ) : (
            <>
              <View style={styles.row}>
                <AppText tone="secondary" style={styles.rowText}>
                  Paid by
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {sale.payments.length} payments
                </AppText>
              </View>
              {sale.payments.map((payment) => (
                <SplitPaymentRow key={payment.id} payment={payment} currency={currency} />
              ))}
            </>
          )}
        </Card>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <Button label="Done" variant="soft" size="lg" onPress={onBack} style={styles.flex} />
        <Button label="New sale" icon={Plus} size="lg" onPress={() => router.replace("/sale/new")} style={styles.flex} />
      </View>
    </View>
  );
}

function SplitPaymentRow({ payment, currency }: { payment: SalePaymentLine; currency: string }) {
  const label = shortPaymentLabel(payment);
  const kind = payment.method === "cash" ? null : PAYMENT_METHOD_LABELS[payment.method];
  const amount = formatMoney(payment.amount, currency);

  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}${kind ? `, ${kind}` : ""}, ${amount}`}>
      <View style={styles.rowText}>
        <AppText variant="label">{label}</AppText>
        {kind && (
          <AppText variant="caption" tone="secondary">
            {kind}
          </AppText>
        )}
      </View>
      <AppText variant="label">{amount}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarSpacer: {
    width: 44,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
  },
  bannerText: {
    flex: 1,
  },
  summary: {
    alignItems: "center",
    gap: Spacing.xs,
  },
  list: {
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  paidBy: {
    flex: 1,
    minWidth: 0,
    alignItems: "flex-end",
    gap: Spacing.xxs,
  },
  alignEnd: {
    textAlign: "right",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    flexDirection: "row",
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
