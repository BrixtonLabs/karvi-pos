import { useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import UserRoundPlus from "lucide-react-native/icons/user-round-plus";
import UserRoundX from "lucide-react-native/icons/user-round-x";
import Users from "lucide-react-native/icons/users";
import X from "lucide-react-native/icons/x";
import { useCallback, useState } from "react";
import { FlatList, StyleSheet, View, type ListRenderItem } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, EmptyState, IconButton, SearchField } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { CustomerWithStats } from "@/domain/customer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";
import { useCartStore } from "@/stores/cart-store";

import { CustomerRow } from "../components/customer-row";
import { useCustomers } from "../hooks/use-customers";

function newCustomerParams(search: string): { name?: string; phone?: string } {
  if (!search) return {};
  return /^[\d\s+()-]+$/.test(search) ? { phone: search } : { name: search };
}

export function CustomerPickerScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const selected = useCartStore((state) => state.customer);
  const setCustomer = useCartStore((state) => state.setCustomer);
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query.trim(), 250);
  const { customers, error, loading, loadingMore, hasMore, loadMore, refresh } = useCustomers(search, "active");

  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace("/sale/new")), [router]);

  const choose = useCallback(
    (customer: CustomerWithStats) => {
      setCustomer({ id: customer.id, name: customer.name, phone: customer.phone });
      close();
    },
    [setCustomer, close],
  );

  const addNew = () => router.push({ pathname: "/customer/new", params: { pick: "1", ...newCustomerParams(search) } });

  const renderItem: ListRenderItem<CustomerWithStats> = useCallback(
    ({ item }) => <CustomerRow customer={item} currency={currency} onPress={choose} hint="Adds this customer to the sale" selected={item.id === selected?.id} />,
    [currency, choose, selected?.id],
  );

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
    empty = <EmptyState icon={UserRoundPlus} title={`No customer matches "${search}"`} message="Add them now and they'll be linked to this sale." actionLabel="Add as new customer" onActionPress={addNew} />;
  } else {
    empty = <EmptyState icon={Users} title="No customers yet" message="Add a customer to link this sale to them." actionLabel="Add customer" onActionPress={addNew} />;
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <AppText variant="heading" accessibilityRole="header">
          Choose customer
        </AppText>
        <IconButton icon={X} label="Close" onPress={close} />
      </View>
      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <View style={styles.header}>
            <SearchField placeholder="Search by name or phone" value={query} onChangeText={setQuery} />
            <View style={styles.actions}>
              <Button label="New customer" icon={UserRoundPlus} variant="soft" onPress={addNew} style={styles.flex} />
              {selected && (
                <Button
                  label="No customer"
                  icon={UserRoundX}
                  variant="soft"
                  onPress={() => {
                    setCustomer(null);
                    close();
                  }}
                  style={styles.flex}
                />
              )}
            </View>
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
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xxxl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.4}
        accessibilityLabel="Customers"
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
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
  },
  header: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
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
