import { useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import SearchX from "lucide-react-native/icons/search-x";
import UserPlus from "lucide-react-native/icons/user-plus";
import Users from "lucide-react-native/icons/users";
import { useCallback, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View, type ListRenderItem } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { ChipGroup, EmptyState, IconButton, ScreenHeader, SearchField } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { CUSTOMER_VIEWS, type CustomerWithStats } from "@/domain/customer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";
import { useCustomerStore } from "@/stores/customer-store";

import { CustomerRow } from "./components/customer-row";
import { useCustomerCounts, useCustomers } from "./hooks/use-customers";

export function CustomersScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const view = useCustomerStore((state) => state.view);
  const setView = useCustomerStore((state) => state.setView);
  const counts = useCustomerCounts();
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query.trim(), 250);
  const { customers, error, loading, loadingMore, refreshing, hasMore, loadMore, refresh } = useCustomers(search, view);

  const addCustomer = useCallback(() => router.push("/customer/new"), [router]);
  const openCustomer = useCallback((customer: CustomerWithStats) => router.push({ pathname: "/customer/[id]", params: { id: customer.id } }), [router]);

  const renderItem: ListRenderItem<CustomerWithStats> = useCallback(
    ({ item }) => <CustomerRow customer={item} currency={currency} onPress={openCustomer} />,
    [currency, openCustomer],
  );

  const activeCount = counts?.active ?? 0;
  const archivedCount = counts?.archived ?? 0;

  let empty;
  if (loading) {
    empty = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (error) {
    empty = <EmptyState icon={CircleAlert} title="Couldn't load customers" message={error} actionLabel="Try again" onActionPress={refresh} />;
  } else if (search) {
    empty = <EmptyState icon={SearchX} title="No matching customers" message="Try another name or phone number." actionLabel="Clear search" onActionPress={() => setQuery("")} />;
  } else if (view === "archived") {
    empty = <EmptyState icon={Archive} title="No archived customers" message="Customers you archive are kept here with their sales." />;
  } else {
    empty = (
      <EmptyState
        icon={Users}
        title="No customers yet"
        message="Save your regular customers with their phone number, and see what each of them buys."
        actionLabel="Add customer"
        onActionPress={addCustomer}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader
              title="Customers"
              subtitle={counts ? `${activeCount} customer${activeCount === 1 ? "" : "s"}` : "Loading…"}
              action={<IconButton icon={UserPlus} label="Add customer" filled onPress={addCustomer} />}
            />
            <SearchField placeholder="Search by name or phone" value={query} onChangeText={setQuery} />
            {(archivedCount > 0 || view === "archived") && (
              <ChipGroup
                options={CUSTOMER_VIEWS}
                selected={view}
                onSelect={setView}
                labelFor={(option) => (option === "active" ? `Active (${activeCount})` : `Archived (${archivedCount})`)}
              />
            )}
          </View>
        }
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primarySolid]} />}
        accessibilityLabel={search ? "Matching customers" : "Customers"}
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
    paddingVertical: Spacing.xxxl,
    alignItems: "center",
  },
  footer: {
    paddingVertical: Spacing.lg,
    alignItems: "center",
  },
});
