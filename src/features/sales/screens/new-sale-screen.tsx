import { useRouter } from "expo-router";
import Check from "lucide-react-native/icons/check";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Package from "lucide-react-native/icons/package";
import Plus from "lucide-react-native/icons/plus";
import Search from "lucide-react-native/icons/search";
import Tag from "lucide-react-native/icons/tag";
import UserRound from "lucide-react-native/icons/user-round";
import UserRoundPlus from "lucide-react-native/icons/user-round-plus";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import Trash2 from "lucide-react-native/icons/trash-2";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, IconButton, PressableScale, SearchField } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import type { SalePaymentInput } from "@/domain/payment";
import type { ProductWithRelations } from "@/domain/product";
import { ProductThumbnail } from "@/features/products/components/product-thumbnail";
import { useProducts } from "@/features/products/hooks/use-products";
import { stockLabel } from "@/features/products/utils/product-formatters";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { discountLabel } from "@/lib/discount";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { taxRateLabel, taxRateOf } from "@/lib/tax";
import { useAppStore } from "@/stores/app-store";
import { useCartStore, type CartLine } from "@/stores/cart-store";
import { useSaleStore } from "@/stores/sale-store";

import { cartLineAmounts, cartTotals, exceedsStock, stockLimit } from "../cart-totals";
import { DiscountSheet, type DiscountTarget } from "../components/discount-sheet";
import { PaymentSheet } from "../components/payment-sheet";
import { QuantityStepper } from "../components/quantity-stepper";
import { useCartSync } from "../hooks/use-cart";
import { InsufficientStockError, SaleError, type StockShortage } from "../services/sale.service";

const SAVE_ERROR = "We couldn't save this sale. Please try again.";

function withUnit(quantity: number, unitSymbol: string | null) {
  return unitSymbol ? `${formatQuantity(quantity)} ${unitSymbol}` : formatQuantity(quantity);
}

function shortageMessage(shortages: readonly StockShortage[]) {
  const lines = shortages.map(
    (shortage) =>
      `${shortage.productName}: selling ${withUnit(shortage.requested, shortage.unitSymbol)}, ${withUnit(shortage.available, shortage.unitSymbol)} in stock`,
  );
  return `${lines.join("\n")}\n\nReduce the quantity or add stock first.`;
}

export function NewSaleScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const stockTrackingEnabled = useAppStore((state) => state.activeBusiness?.stockTrackingEnabled ?? false);
  const taxRate = useAppStore((state) => taxRateOf(state.activeBusiness));
  const lines = useCartStore((state) => state.lines);
  const add = useCartStore((state) => state.add);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const remove = useCartStore((state) => state.remove);
  const clear = useCartStore((state) => state.clear);
  const saleDiscount = useCartStore((state) => state.discount);
  const customer = useCartStore((state) => state.customer);
  const setCustomer = useCartStore((state) => state.setCustomer);
  const setLineDiscount = useCartStore((state) => state.setLineDiscount);
  const setSaleDiscount = useCartStore((state) => state.setDiscount);
  const complete = useSaleStore((state) => state.complete);

  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [discountTarget, setDiscountTarget] = useState<DiscountTarget | null>(null);
  const [paying, setPaying] = useState(false);
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query.trim(), 250);

  useCartSync();
  const { items, error, loading, loadingMore, hasMore, loadMore, refresh } = useProducts({
    status: "active",
    categoryId: null,
    search,
    inStock: stockTrackingEnabled,
  });

  const totals = cartTotals(lines, saleDiscount, taxRate);
  const showCart = reviewing && lines.length > 0;
  const quantities = new Map(lines.map((line) => [line.product.id, line.quantity]));
  const overStock = lines.some((line) => exceedsStock(line, stockTrackingEnabled));
  const itemsLabel = `${totals.lineCount} item${totals.lineCount === 1 ? "" : "s"}`;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/sales"));

  const confirmClear = () =>
    Alert.alert("Clear this sale?", "All products will be removed from the cart.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: clear },
    ]);

  const submit = async (payments: SalePaymentInput[]) => {
    setSaving(true);
    setSaveError(null);
    try {
      const { sale } = await complete(
        lines.map((line) => ({ productId: line.product.id, quantity: line.quantity, discount: line.discount })),
        { discount: saleDiscount, payments, customerId: customer?.id ?? null },
      );
      clear();
      router.replace({ pathname: "/sale/[id]", params: { id: sale.id, completed: "1" } });
    } catch (saleError) {
      setSaving(false);
      setPaying(false);
      if (saleError instanceof InsufficientStockError) {
        Alert.alert("Not enough stock", shortageMessage(saleError.shortages));
      } else if (saleError instanceof SaleError) {
        setSaveError(saleError.message);
      } else {
        console.error("[sales] Failed to complete the sale", saleError);
        setSaveError(SAVE_ERROR);
      }
    }
  };

  const editLineDiscount = (line: CartLine) => {
    const { gross } = cartLineAmounts(line);
    if (gross === null) return;
    setDiscountTarget({
      key: line.product.id,
      title: line.product.name,
      base: gross,
      discount: line.discount,
      onApply: (discount) => setLineDiscount(line.product.id, discount),
    });
  };

  const editSaleDiscount = () =>
    setDiscountTarget({ key: "sale", title: "Whole sale", base: totals.subtotal, discount: saleDiscount, onApply: setSaleDiscount });

  let empty;
  if (error) {
    empty = <EmptyState icon={CircleAlert} title="Couldn't load products" message={error} actionLabel="Try again" onActionPress={refresh} />;
  } else if (loading) {
    empty = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (search !== "") {
    empty = (
      <EmptyState
        icon={Search}
        title="No matches"
        message={stockTrackingEnabled ? `No product in stock matches "${search}".` : `No product matches "${search}".`}
      />
    );
  } else {
    empty = (
      <EmptyState
        icon={Package}
        title={stockTrackingEnabled ? "Nothing to sell" : "No products yet"}
        message={
          stockTrackingEnabled
            ? "Products appear here when they are in stock. Add a product or add stock to one you have."
            : "Add a product first, then you can sell it here."
        }
        actionLabel="Add product"
        onActionPress={() => router.push("/product/new")}
      />
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        {showCart ? (
          <IconButton icon={ChevronLeft} label="Back to products" onPress={() => setReviewing(false)} />
        ) : (
          <IconButton icon={X} label="Close" onPress={close} />
        )}
        <AppText variant="heading" accessibilityRole="header">
          {showCart ? "Cart" : "New sale"}
        </AppText>
        {lines.length > 0 ? <IconButton icon={Trash2} label="Clear the cart" onPress={confirmClear} /> : <View style={styles.topBarSpacer} />}
      </View>

      {showCart ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {lines.map((line) => (
            <CartRow
              key={line.product.id}
              line={line}
              currency={currency}
              short={exceedsStock(line, stockTrackingEnabled)}
              max={stockLimit(line.product, stockTrackingEnabled)}
              onChange={setQuantity}
              onRemove={remove}
              onDiscount={editLineDiscount}
            />
          ))}
          <Button label="Add more products" icon={Plus} variant="soft" onPress={() => setReviewing(false)} />
        </ScrollView>
      ) : (
        <FlatList
          data={items}
          extraData={lines}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ProductRow
              product={item}
              currency={currency}
              showStock={stockTrackingEnabled}
              max={stockLimit(item, stockTrackingEnabled)}
              quantity={quantities.get(item.id) ?? 0}
              onAdd={add}
              onChange={setQuantity}
              onRemove={remove}
            />
          )}
          ListHeaderComponent={
            <View style={styles.search}>
              <SearchField placeholder="Search by name, SKU or barcode" value={query} onChangeText={setQuery} />
            </View>
          }
          ListEmptyComponent={empty}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loading}>
                <LoadingSpinner color={colors.primary} />
              </View>
            ) : undefined
          }
          ItemSeparatorComponent={Separator}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          onEndReached={hasMore ? loadMore : undefined}
          onEndReachedThreshold={0.4}
          accessibilityLabel="Products to sell"
        />
      )}

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        {showCart && overStock && !saveError && (
          <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.warning }}>
            Some products have less stock than the quantity in the cart. Reduce them to complete the sale.
          </AppText>
        )}
        {showCart && saveError && (
          <View
            accessibilityRole="alert"
            style={[styles.error, { backgroundColor: withAlpha(colors.danger, 0.1), borderColor: withAlpha(colors.danger, 0.3) }]}
          >
            <CircleAlert size={18} color={colors.danger} />
            <AppText variant="caption" style={[styles.errorText, { color: colors.danger }]}>
              {saveError}
            </AppText>
          </View>
        )}
        {showCart && (
          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              {customer ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Customer ${customer.name}`}
                    accessibilityHint="Changes the customer for this sale"
                    hitSlop={8}
                    onPress={() => router.push("/sale/customer")}
                    style={[styles.discountLink, styles.customerLink]}
                  >
                    <UserRound size={14} color={colors.primary} />
                    <AppText variant="caption" tone="primary" numberOfLines={1} style={styles.customerName}>
                      {customer.name}
                    </AppText>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${customer.name} from this sale`} hitSlop={8} onPress={() => setCustomer(null)}>
                    <X size={16} color={colors.textMuted} />
                  </Pressable>
                </>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add a customer"
                  accessibilityHint="Optional. Links this sale to a customer"
                  hitSlop={8}
                  onPress={() => router.push("/sale/customer")}
                  style={styles.discountLink}
                >
                  <UserRoundPlus size={14} color={colors.primary} />
                  <AppText variant="caption" tone="primary">
                    Add a customer (optional)
                  </AppText>
                </Pressable>
              )}
            </View>
            <View style={styles.summaryRow} accessible accessibilityLabel={`Subtotal ${formatMoney(totals.subtotal, currency)}`}>
              <AppText variant="caption" tone="secondary">
                Subtotal
              </AppText>
              <AppText variant="label">{formatMoney(totals.subtotal, currency)}</AppText>
            </View>
            <View style={styles.summaryRow}>
              <DiscountLink
                label={saleDiscount ? `Discount (${discountLabel(saleDiscount, currency)})` : "Add a discount to the sale"}
                hint={saleDiscount ? "Changes the discount on the whole sale" : "Adds a discount to the whole sale"}
                onPress={editSaleDiscount}
              />
              {saleDiscount && (
                <AppText variant="label" style={{ color: totals.discount === null ? colors.danger : colors.success }}>
                  {totals.discount === null ? "Too large" : `− ${formatMoney(totals.discount, currency)}`}
                </AppText>
              )}
            </View>
            {totals.taxRate > 0 && (
              <View style={styles.summaryRow} accessible accessibilityLabel={`Tax ${taxRateLabel(totals.taxRate)}, ${formatMoney(totals.tax, currency)}`}>
                <AppText variant="caption" tone="secondary">
                  Tax ({taxRateLabel(totals.taxRate)})
                </AppText>
                <AppText variant="label">+ {formatMoney(totals.tax, currency)}</AppText>
              </View>
            )}
            {saleDiscount && totals.discount === null && (
              <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
                The discount is more than the subtotal. Change or remove it to complete the sale.
              </AppText>
            )}
          </View>
        )}
        <View accessible accessibilityLabel={`Total ${formatMoney(totals.total, currency)}, ${itemsLabel}`}>
          <AppText variant="caption" tone="secondary">
            Total · {itemsLabel}
            {!showCart && totals.taxRate > 0 ? ` · incl. ${taxRateLabel(totals.taxRate)} tax` : ""}
          </AppText>
          <AppText variant="title">{formatMoney(totals.total, currency)}</AppText>
        </View>
        {showCart ? (
          <Button
            label="Take payment"
            icon={Check}
            size="lg"
            disabled={saving || !totals.valid || overStock}
            onPress={() => {
              setSaveError(null);
              setPaying(true);
            }}
          />
        ) : (
          <Button label="View cart" icon={ShoppingCart} size="lg" disabled={lines.length === 0} onPress={() => setReviewing(true)} />
        )}
      </View>
      {paying && showCart && (
        <PaymentSheet
          total={totals.total}
          currency={currency}
          saving={saving}
          onSubmit={(payments) => void submit(payments)}
          onAddBank={() => {
            setPaying(false);
            router.push("/banks/new");
          }}
          onClose={() => setPaying(false)}
          customerName={customer?.name ?? null}
          onChooseCustomer={() => {
            setPaying(false);
            router.push("/sale/customer");
          }}
        />
      )}
      {discountTarget && (
        <DiscountSheet key={discountTarget.key} target={discountTarget} currency={currency} onClose={() => setDiscountTarget(null)} />
      )}
    </KeyboardAvoidingView>
  );
}

function DiscountLink({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  const colors = useThemeColors();

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} hitSlop={8} onPress={onPress} style={styles.discountLink}>
      <Tag size={14} color={colors.primary} />
      <AppText variant="caption" tone="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

type ProductRowProps = {
  product: ProductWithRelations;
  currency: string;
  showStock: boolean;
  max: number | undefined;
  quantity: number;
  onAdd: (product: ProductWithRelations, max?: number) => void;
  onChange: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
};

function ProductRow({ product, currency, showStock, max, quantity, onAdd, onChange, onRemove }: ProductRowProps) {
  const colors = useThemeColors();
  const price = formatMoney(product.sellingPrice, currency);
  const tracked = showStock && product.trackStock;
  const out = tracked && product.stockQuantity <= 0;
  const short = tracked && !out && quantity > product.stockQuantity;
  const stock = tracked ? (out ? "Out of stock" : short ? `Only ${stockLabel(product)} in stock` : `${stockLabel(product)} in stock`) : null;
  const inCart = quantity > 0;

  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: inCart ? colors.primary : colors.border }]}>
      <View style={styles.rowSlot}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${product.name}, ${price}${stock ? `, ${stock}` : ""}`}
          accessibilityHint={inCart ? "Adds one more to the sale" : "Adds to the sale"}
          disabled={out}
          pressedScale={0.98}
          onPress={() => onAdd(product, max)}
          style={styles.rowMain}
        >
          <ProductThumbnail uri={product.imageUri} size={44} />
          <View style={styles.rowText}>
            <AppText variant="label" numberOfLines={1}>
              {product.name}
            </AppText>
            <AppText variant="caption" tone="primary" numberOfLines={1}>
              {price}
              {product.unitSymbol ? ` / ${product.unitSymbol}` : ""}
            </AppText>
            {stock && (
              <AppText
                variant="caption"
                tone="secondary"
                numberOfLines={1}
                style={out ? { color: colors.danger } : short ? { color: colors.warning } : undefined}
              >
                {stock}
              </AppText>
            )}
          </View>
        </PressableScale>
      </View>
      {inCart ? (
        <QuantityStepper
          productName={product.name}
          value={quantity}
          max={max}
          onChange={(next) => onChange(product.id, next)}
          onRemove={() => onRemove(product.id)}
        />
      ) : out ? null : (
        <IconButton icon={Plus} label={`Add ${product.name} to the sale`} onPress={() => onAdd(product, max)} />
      )}
    </View>
  );
}

type CartRowProps = {
  line: CartLine;
  currency: string;
  short: boolean;
  max: number | undefined;
  onChange: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onDiscount: (line: CartLine) => void;
};

function CartRow({ line, currency, short, max, onChange, onRemove, onDiscount }: CartRowProps) {
  const colors = useThemeColors();
  const { product, quantity, discount } = line;
  const { gross, discount: off, total } = cartLineAmounts(line);
  const discountTooLarge = gross !== null && off === null;

  return (
    <Card style={styles.cartRow}>
      <View style={styles.cartTop}>
        <View style={styles.rowText}>
          <AppText variant="label" numberOfLines={2}>
            {product.name}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {formatMoney(product.sellingPrice, currency)}
            {product.unitSymbol ? ` / ${product.unitSymbol}` : ""}
          </AppText>
        </View>
        <View style={styles.cartAmount}>
          <AppText variant="label">{gross === null ? "Too large" : formatMoney(total ?? gross, currency)}</AppText>
          {gross !== null && off !== null && off > 0 && (
            <AppText variant="caption" tone="muted" style={styles.strike}>
              {formatMoney(gross, currency)}
            </AppText>
          )}
        </View>
      </View>
      {gross !== null && (
        <View style={styles.cartDiscount}>
          <DiscountLink
            label={discount ? `Discount (${discountLabel(discount, currency)})` : "Add discount"}
            hint={discount ? `Changes the discount on ${product.name}` : `Adds a discount to ${product.name}`}
            onPress={() => onDiscount(line)}
          />
          {discount && off !== null && (
            <AppText variant="caption" style={{ color: colors.success }}>
              − {formatMoney(off, currency)}
            </AppText>
          )}
        </View>
      )}
      {discountTooLarge && (
        <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
          The discount is more than this line. Change or remove it.
        </AppText>
      )}
      <View style={styles.cartBottom}>
        <View style={styles.rowText}>
          {short && (
            <AppText variant="caption" style={{ color: colors.warning }}>
              {product.stockQuantity > 0 ? `Only ${stockLabel(product)} in stock` : "Out of stock"}
            </AppText>
          )}
        </View>
        <QuantityStepper
          productName={product.name}
          value={quantity}
          max={max}
          onChange={(next) => onChange(product.id, next)}
          onRemove={() => onRemove(product.id)}
        />
      </View>
    </Card>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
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
    gap: Spacing.sm,
  },
  listContent: {
    padding: Spacing.xl,
  },
  search: {
    marginBottom: Spacing.md,
  },
  separator: {
    height: Spacing.sm,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxl,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
  },
  rowSlot: {
    flex: 1,
    minWidth: 0,
  },
  rowMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  cartRow: {
    gap: Spacing.md,
  },
  cartTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  cartBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  cartAmount: {
    alignItems: "flex-end",
    gap: Spacing.xxs,
  },
  strike: {
    textDecorationLine: "line-through",
  },
  cartDiscount: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  customerLink: {
    flex: 1,
    minWidth: 0,
  },
  customerName: {
    flexShrink: 1,
  },
  discountLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  summary: {
    gap: Spacing.sm,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  footer: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
  },
  errorText: {
    flex: 1,
  },
});
