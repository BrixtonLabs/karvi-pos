import { useLocalSearchParams, useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import CircleCheck from "lucide-react-native/icons/circle-check";
import Plus from "lucide-react-native/icons/plus";
import Download from "lucide-react-native/icons/download";
import Share2 from "lucide-react-native/icons/share-2";
import Undo2 from "lucide-react-native/icons/undo-2";
import UserRound from "lucide-react-native/icons/user-round";
import { Fragment, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, IconButton, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { formatPhone } from "@/domain/customer";
import { paymentLabel, PAYMENT_METHOD_LABELS, shortPaymentLabel, type SalePaymentLine } from "@/domain/payment";
import type { SaleWithItems } from "@/domain/sale";
import type { SaleReturn } from "@/domain/sale-return";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { discountLabel } from "@/lib/discount";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { taxRateLabel } from "@/lib/tax";
import { useAppStore } from "@/stores/app-store";

import { useSale } from "../hooks/use-sales";
import { useReceiptActions } from "../hooks/use-receipt-actions";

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
  const business = useAppStore((state) => state.activeBusiness);
  const currency = business?.currency ?? "NPR";
  const total = formatMoney(sale.total, currency);
  const single = sale.payments.length === 1 ? sale.payments[0] : null;
  const canReturn = sale.items.some((item) => item.returnedQuantity < item.quantity);

  const receiptBusiness = useMemo(
    () => ({ name: business?.name ?? "Karvi", currency, phone: business?.phone, email: business?.email, address: business?.address }),
    [business?.name, business?.phone, business?.email, business?.address, currency],
  );
  const { busy, share, download } = useReceiptActions(sale, receiptBusiness);

  const startReturn = () => router.push({ pathname: "/sale/[id]/return", params: { id: sale.id } });

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={ChevronLeft} label="Go back" onPress={onBack} />
        <AppText variant="heading" accessibilityRole="header">
          Sale #{sale.saleNumber}
        </AppText>
        <View style={styles.topBarActions}>
          {busy === "download" ? (
            <View style={styles.topBarBusy}>
              <LoadingSpinner color={colors.primary} />
            </View>
          ) : (
            <IconButton icon={Download} label="Download receipt as PDF" onPress={download} />
          )}
          {busy === "share" ? (
            <View style={styles.topBarBusy}>
              <LoadingSpinner color={colors.primary} />
            </View>
          ) : (
            <IconButton icon={Share2} label="Share receipt as PDF" onPress={share} />
          )}
        </View>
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

        {sale.customerId && sale.customerName && (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Customer ${sale.customerName}${sale.customerPhone ? `, ${formatPhone(sale.customerPhone)}` : ""}`}
            accessibilityHint="Opens the customer"
            pressedScale={0.98}
            onPress={() => router.push({ pathname: "/customer/[id]", params: { id: sale.customerId as string } })}
            style={[styles.customer, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <UserRound size={18} color={colors.primary} />
            <View style={styles.rowText}>
              <AppText variant="label" numberOfLines={1}>
                {sale.customerName}
              </AppText>
              {sale.customerPhone && (
                <AppText variant="caption" tone="secondary">
                  {formatPhone(sale.customerPhone)}
                </AppText>
              )}
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </PressableScale>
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
                    {item.returnedQuantity > 0 && (
                      <AppText variant="caption" style={{ color: colors.warning }}>
                        {item.returnedQuantity >= item.quantity ? "Returned" : `${item.unitSymbol ? `${formatQuantity(item.returnedQuantity)} ${item.unitSymbol}` : formatQuantity(item.returnedQuantity)} returned`}
                      </AppText>
                    )}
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

        {sale.returns.length > 0 && (
          <View style={styles.returns}>
            <AppText variant="heading" accessibilityRole="header">
              Returns
            </AppText>
            {sale.returns.map((saleReturn) => (
              <ReturnCard key={saleReturn.id} saleReturn={saleReturn} currency={currency} />
            ))}
            <Card style={styles.list}>
              <View style={styles.row} accessible accessibilityLabel={`Refunded ${formatMoney(sale.refunded, currency)}`}>
                <AppText tone="secondary" style={styles.rowText}>
                  Refunded
                </AppText>
                <AppText variant="label" style={{ color: colors.warning }}>
                  − {formatMoney(sale.refunded, currency)}
                </AppText>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.row} accessible accessibilityLabel={`Net after returns ${formatMoney(sale.total - sale.refunded, currency)}`}>
                <AppText variant="label" style={styles.rowText}>
                  Net after returns
                </AppText>
                <AppText variant="label">{formatMoney(sale.total - sale.refunded, currency)}</AppText>
              </View>
            </Card>
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        {justCompleted ? (
          <>
            <Button label="Done" variant="soft" size="lg" onPress={onBack} style={styles.flex} />
            <Button label="New sale" icon={Plus} size="lg" onPress={() => router.replace("/sale/new")} style={styles.flex} />
          </>
        ) : (
          <>
            <Button label="Share receipt" icon={Share2} variant="soft" size="lg" loading={busy === "share"} disabled={busy !== null} onPress={share} style={styles.flex} />
            {canReturn && <Button label="Return items" icon={Undo2} size="lg" onPress={startReturn} style={styles.flex} />}
          </>
        )}
      </View>
    </View>
  );
}

function ReturnCard({ saleReturn, currency }: { saleReturn: SaleReturn; currency: string }) {
  const colors = useThemeColors();
  const refund = formatMoney(saleReturn.refundAmount, currency);
  const method = paymentLabel({ method: saleReturn.refundMethod, wallet: saleReturn.wallet, bankName: saleReturn.bankName });
  const money = saleReturn.refundAmount - saleReturn.creditAmount;
  const by =
    saleReturn.creditAmount > 0
      ? money > 0
        ? `${formatMoney(saleReturn.creditAmount, currency)} off udharo, ${formatMoney(money, currency)} by ${method}`
        : "Off udharo"
      : method;

  return (
    <Card style={styles.list}>
      <View style={styles.row} accessible accessibilityLabel={`Return ${saleReturn.returnNumber}, ${formatDateTime(saleReturn.createdAt)}, refunded ${refund} by ${by}`}>
        <View style={styles.rowText}>
          <AppText variant="label">Return #{saleReturn.returnNumber}</AppText>
          <AppText variant="caption" tone="secondary">
            {formatDateTime(saleReturn.createdAt)}
          </AppText>
        </View>
        <View style={styles.paidBy}>
          <AppText variant="label" style={[styles.alignEnd, { color: colors.warning }]}>
            − {refund}
          </AppText>
          <AppText variant="caption" tone="secondary" style={styles.alignEnd}>
            {by}
          </AppText>
        </View>
      </View>
      {saleReturn.items.map((item) => (
        <View key={item.id} style={styles.returnItem}>
          <AppText variant="caption" tone="secondary" style={styles.rowText} numberOfLines={2}>
            {item.productName} × {item.unitSymbol ? `${formatQuantity(item.quantity)} ${item.unitSymbol}` : formatQuantity(item.quantity)}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {formatMoney(item.amount, currency)}
          </AppText>
        </View>
      ))}
      {saleReturn.note && (
        <AppText variant="caption" tone="secondary" style={styles.returnNote}>
          “{saleReturn.note}”
        </AppText>
      )}
    </Card>
  );
}

function SplitPaymentRow({ payment, currency }: { payment: SalePaymentLine; currency: string }) {
  const label = shortPaymentLabel(payment);
  const kind = payment.method === "cash" || payment.method === "credit" ? null : PAYMENT_METHOD_LABELS[payment.method];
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
  topBarActions: {
    flexDirection: "row",
    gap: Spacing.xs,
  },
  topBarBusy: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  returns: {
    gap: Spacing.md,
  },
  returnItem: {
    flexDirection: "row",
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  returnNote: {
    paddingBottom: Spacing.md,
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
  customer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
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
