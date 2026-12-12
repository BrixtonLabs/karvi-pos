import { useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Package from "lucide-react-native/icons/package";
import PackageCheck from "lucide-react-native/icons/package-check";
import PackagePlus from "lucide-react-native/icons/package-plus";
import Search from "lucide-react-native/icons/search";
import Tags from "lucide-react-native/icons/tags";
import { useCallback, useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { ChipGroup, EmptyState, IconButton, ScreenHeader, SearchField } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { ProductListView, ProductStatus, ProductWithRelations } from "@/domain/product";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { lowStockAlertsEnabled } from "@/features/stock/low-stock";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";
import { useProductStore } from "@/stores/product-store";

import { useProductActionsSheet } from "../components/product-actions-sheet";
import { ProductCard } from "../components/product-card";
import { useProductActions, useProductCounts, useProducts } from "../hooks/use-products";
import { ProductValidationError } from "../services/product.service";

const VIEWS: readonly ProductListView[] = ["active", "archived"];
const VIEWS_WITH_LOW_STOCK: readonly ProductListView[] = ["active", "low", "archived"];
const ALL = "__all__";

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function ProductsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const stockTrackingEnabled = useAppStore((state) => state.activeBusiness?.stockTrackingEnabled ?? false);
  const lowStockEnabled = useAppStore((state) => lowStockAlertsEnabled(state.activeBusiness));
  const selectedView = useProductStore((state) => state.listView);
  const setSelectedView = useProductStore((state) => state.setListView);
  const { active: categories } = useCategories();
  const counts = useProductCounts();
  const { setArchived } = useProductActions();

  const view: ProductListView = selectedView === "low" && !lowStockEnabled ? "active" : selectedView;
  const lowStock = view === "low";
  const status: ProductStatus = view === "archived" ? "archived" : "active";
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query.trim(), 250);

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const categoryId = categoryNames.has(selectedCategory) ? selectedCategory : null;
  const { items, error, loading, loadingMore, refreshing, hasMore, loadMore, refresh } = useProducts({
    status,
    categoryId,
    search,
    lowStock,
  });

  const addProduct = useCallback(
    () => router.push(categoryId ? { pathname: "/product/new", params: { categoryId } } : "/product/new"),
    [router, categoryId],
  );
  const openProduct = useCallback(
    (product: ProductWithRelations) => router.push({ pathname: "/product/[id]", params: { id: product.id } }),
    [router],
  );
  const editProduct = useCallback(
    (product: ProductWithRelations) => router.push({ pathname: "/product/[id]/edit", params: { id: product.id } }),
    [router],
  );

  const adjustStock = useCallback(
    (product: ProductWithRelations) => router.push({ pathname: "/product/[id]/adjust-stock", params: { id: product.id } }),
    [router],
  );

  const changeArchived = useCallback(
    async (product: ProductWithRelations, archived: boolean) => {
      try {
        await setArchived(product.id, archived);
      } catch (archiveError) {
        if (archiveError instanceof ProductValidationError) {
          Alert.alert("Can't restore this product", `${archiveError.message} Change it on this product first, then restore.`, [
            { text: "Cancel", style: "cancel" },
            { text: "Edit product", onPress: () => editProduct(product) },
          ]);
        } else {
          Alert.alert(archived ? "Couldn't archive product" : "Couldn't restore product", messageOf(archiveError));
        }
      }
    },
    [setArchived, editProduct],
  );

  const confirmArchive = useCallback(
    (product: ProductWithRelations) =>
      Alert.alert(`Archive "${product.name}"?`, "It will be hidden from your product list. You can restore it from Archived.", [
        { text: "Cancel", style: "cancel" },
        { text: "Archive", style: "destructive", onPress: () => void changeArchived(product, true) },
      ]),
    [changeArchived],
  );
  const restoreProduct = useCallback((product: ProductWithRelations) => void changeArchived(product, false), [changeArchived]);

  const showActions = useProductActionsSheet(currency, {
    onView: openProduct,
    onEdit: editProduct,
    onArchive: confirmArchive,
    onRestore: restoreProduct,
    onAdjustStock: stockTrackingEnabled ? adjustStock : undefined,
  });

  const renderItem = useCallback(
    ({ item }: { item: ProductWithRelations }) => (
      <ProductCard product={item} currency={currency} showStock={stockTrackingEnabled} showLowStock={lowStockEnabled} onOpen={openProduct} onMore={showActions} />
    ),
    [currency, stockTrackingEnabled, lowStockEnabled, openProduct, showActions],
  );

  const activeCount = counts?.active ?? 0;
  const archivedCount = counts?.archived ?? 0;
  const lowStockCount = counts?.lowStock ?? 0;
  const filtered = search !== "" || categoryId !== null || lowStock;
  const kind = lowStock ? "low stock" : status;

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
    empty = <EmptyState icon={Search} title="No matches" message={`No ${kind} product matches "${search}".`} />;
  } else if (lowStock) {
    empty = (
      <EmptyState
        icon={PackageCheck}
        title="Nothing is running low"
        message={
          categoryId
            ? `No product in ${categoryNames.get(categoryId)} is at or below its low stock level.`
            : "Products at or below their low stock level will appear here. Set a level on each product you want to watch."
        }
      />
    );
  } else if (categoryId) {
    empty = (
      <EmptyState
        icon={Tags}
        title={status === "active" ? "No products in this category" : "Nothing archived here"}
        message={`${categoryNames.get(categoryId)} has no ${status} products yet.`}
        actionLabel={status === "active" ? "Add product" : undefined}
        onActionPress={addProduct}
      />
    );
  } else if (status === "archived") {
    empty = <EmptyState icon={Archive} title="Nothing archived" message="Products you archive will appear here so you can restore them." />;
  } else {
    empty = (
      <EmptyState
        icon={Package}
        title="No products yet"
        message="Add your first product to start managing your inventory."
        actionLabel="Add product"
        onActionPress={addProduct}
      />
    );
  }

  const header = (
    <View style={styles.header}>
      <ScreenHeader
        title="Products"
        subtitle={counts ? `${activeCount} active product${activeCount === 1 ? "" : "s"}` : "Loading…"}
        action={<IconButton icon={PackagePlus} label="Add product" filled onPress={addProduct} />}
      />
      <SearchField placeholder="Search by name, SKU or barcode" value={query} onChangeText={setQuery} />
      <ChipGroup
        options={lowStockEnabled ? VIEWS_WITH_LOW_STOCK : VIEWS}
        selected={view}
        onSelect={setSelectedView}
        labelFor={(option) =>
          option === "active" ? `Active (${activeCount})` : option === "low" ? `Low stock (${lowStockCount})` : `Archived (${archivedCount})`
        }
      />
      {categories.length > 0 && (
        <ChipGroup
          options={[ALL, ...categories.map((category) => category.id)]}
          selected={categoryId ?? ALL}
          onSelect={setSelectedCategory}
          labelFor={(option) => (option === ALL ? "All" : (categoryNames.get(option) ?? ""))}
        />
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <LoadingSpinner color={colors.primary} />
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={Separator}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.4}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primarySolid]} />
        }
        accessibilityLabel={filtered ? "Filtered products" : "Products"}
      />
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  separator: {
    height: Spacing.sm,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
  footer: {
    alignItems: "center",
    paddingVertical: Spacing.lg,
  },
});
