import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Pencil from "lucide-react-native/icons/pencil";
import Trash2 from "lucide-react-native/icons/trash-2";
import { Fragment, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, IconButton } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { isLowStock, type ProductWithRelations } from "@/domain/product";
import { StockHistory } from "@/features/stock/components/stock-history";
import { lowStockAlertsEnabled } from "@/features/stock/low-stock";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { useAppStore } from "@/stores/app-store";

import { ProductThumbnail } from "../components/product-thumbnail";
import { useProduct } from "../hooks/use-product";
import { useProductActions } from "../hooks/use-products";
import { ProductInUseError, ProductValidationError } from "../services/product.service";
import { categoryLabel, formatDateTime, showsStock, stockLabel, unitLabel } from "../utils/product-formatters";

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function ProductDetailsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { product, loading, notFound, error, reload } = useProduct(id);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/products"));

  if (product) return <ProductDetails product={product} onBack={goBack} />;

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Product not found" : "Couldn't load product"}
          message={notFound ? "It may belong to another business or no longer exist." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? goBack : reload}
        />
      )}
    </View>
  );
}

function ProductDetails({ product, onBack }: { product: ProductWithRelations; onBack: () => void }) {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const business = useAppStore((state) => state.activeBusiness);
  const currency = business?.currency ?? "NPR";
  const { setArchived, remove } = useProductActions();
  const [busy, setBusy] = useState<"archive" | "delete" | null>(null);

  const edit = () => router.push({ pathname: "/product/[id]/edit", params: { id: product.id } });
  const adjustStock = () => router.push({ pathname: "/product/[id]/adjust-stock", params: { id: product.id } });
  const stockShown = showsStock(business, product);
  const alertsShown = stockShown && lowStockAlertsEnabled(business);
  const low = alertsShown && isLowStock(product);
  const lowStockLevel =
    product.lowStockLevel === null
      ? "Not set"
      : product.unitSymbol
        ? `${formatQuantity(product.lowStockLevel)} ${product.unitSymbol}`
        : formatQuantity(product.lowStockLevel);

  const runArchive = async (archived: boolean) => {
    setBusy("archive");
    try {
      await setArchived(product.id, archived);
    } catch (error) {
      if (error instanceof ProductValidationError) {
        Alert.alert("Can't restore this product", `${error.message} Change it on this product first, then restore.`, [
          { text: "Cancel", style: "cancel" },
          { text: "Edit product", onPress: edit },
        ]);
      } else {
        Alert.alert(archived ? "Couldn't archive product" : "Couldn't restore product", messageOf(error));
      }
    } finally {
      setBusy(null);
    }
  };

  const toggleArchived = () => {
    if (!product.isActive) return void runArchive(false);
    Alert.alert(`Archive "${product.name}"?`, "It will be hidden from your product list. You can restore it any time from Archived.", [
      { text: "Cancel", style: "cancel" },
      { text: "Archive", style: "destructive", onPress: () => void runArchive(true) },
    ]);
  };

  const runDelete = async () => {
    setBusy("delete");
    try {
      await remove(product.id);
      onBack();
    } catch (error) {
      setBusy(null);
      Alert.alert(error instanceof ProductInUseError ? "Can't delete this product" : "Couldn't delete product", messageOf(error));
    }
  };

  const confirmDelete = () =>
    Alert.alert(`Delete "${product.name}" permanently?`, "This can't be undone. Archiving keeps it out of your list without losing it.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void runDelete() },
    ]);

  const rows: [string, string][] = [
    ["Category", categoryLabel(product)],
    ["Unit", unitLabel(product)],
    ["SKU", product.sku ?? "Not set"],
    ["Barcode", product.barcode ?? "Not set"],
    ["Cost price", product.costPrice > 0 ? formatMoney(product.costPrice, currency) : "Not set"],
    ["Selling price", formatMoney(product.sellingPrice, currency)],
    ["Stock tracking", product.trackStock ? "On" : "Off"],
    ...(stockShown ? [["Stock on hand", stockLabel(product)] satisfies [string, string]] : []),
    ...(alertsShown ? [["Low stock level", lowStockLevel] satisfies [string, string]] : []),
    ["Created", formatDateTime(product.createdAt)],
    ["Last updated", formatDateTime(product.updatedAt)],
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={ChevronLeft} label="Go back" onPress={onBack} />
        <AppText variant="heading" accessibilityRole="header">
          Product
        </AppText>
        <IconButton icon={Pencil} label="Edit product" onPress={edit} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <ProductThumbnail uri={product.imageUri} size={120} radius={Radius.lg} muted={!product.isActive} />
          <View style={styles.heroText}>
            {!product.isActive && (
              <View style={[styles.badge, { backgroundColor: withAlpha(colors.warning, 0.15) }]}>
                <AppText variant="caption" style={{ color: colors.warning }}>
                  Archived
                </AppText>
              </View>
            )}
            {low && (
              <View style={[styles.badge, { backgroundColor: withAlpha(product.stockQuantity > 0 ? colors.warning : colors.danger, 0.15) }]}>
                <AppText variant="caption" style={{ color: product.stockQuantity > 0 ? colors.warning : colors.danger }}>
                  {product.stockQuantity > 0 ? "Low stock" : "Out of stock"}
                </AppText>
              </View>
            )}
            <AppText variant="title">{product.name}</AppText>
            <AppText variant="heading" tone="primary">
              {formatMoney(product.sellingPrice, currency)}
              {product.unitSymbol ? (
                <AppText variant="caption" tone="muted">
                  {` / ${product.unitSymbol}`}
                </AppText>
              ) : null}
            </AppText>
          </View>
        </View>

        {product.description && (
          <Card style={styles.description}>
            <AppText variant="label">Description</AppText>
            <AppText tone="secondary">{product.description}</AppText>
          </Card>
        )}

        <Card style={styles.list}>
          {rows.map(([label, value], index) => (
            <Fragment key={label}>
              {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
              <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
                <AppText variant="caption" tone="secondary">
                  {label}
                </AppText>
                <AppText variant="label" style={styles.value} numberOfLines={2}>
                  {value}
                </AppText>
              </View>
            </Fragment>
          ))}
        </Card>

        {stockShown && <StockHistory product={product} onAdjust={product.isActive ? adjustStock : undefined} />}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <View style={styles.actions}>
          <Button
            label={product.isActive ? "Archive" : "Restore"}
            icon={product.isActive ? Archive : ArchiveRestore}
            variant="soft"
            size="lg"
            loading={busy === "archive"}
            disabled={busy !== null}
            onPress={toggleArchived}
            style={styles.flex}
          />
          {product.isActive ? (
            <Button label="Edit" icon={Pencil} size="lg" disabled={busy !== null} onPress={edit} style={styles.flex} />
          ) : (
            <Button
              label="Delete"
              icon={Trash2}
              variant="soft"
              size="lg"
              loading={busy === "delete"}
              disabled={busy !== null}
              onPress={confirmDelete}
              style={styles.flex}
            />
          )}
        </View>
      </View>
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
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
  },
  heroText: {
    flex: 1,
    gap: Spacing.xs,
    alignItems: "flex-start",
  },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
  description: {
    gap: Spacing.xs,
  },
  list: {
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  value: {
    flexShrink: 1,
    textAlign: "right",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
});
