import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import History from "lucide-react-native/icons/history";
import SearchX from "lucide-react-native/icons/search-x";
import { useCallback, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View, type ListRenderItem } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Card, ChipGroup, EmptyState, IconButton, SearchField } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Sale } from "@/domain/sale";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";

import { SaleRow } from "../components/sales-list";
import { useSalesHistory } from "../hooks/use-sales";
import { HISTORY_PERIOD_LABELS, HISTORY_PERIODS, type HistoryPeriod } from "../sales-history";

export function SalesHistoryScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const search = useDebouncedValue(query.trim(), 250);
  const { sales, error, loading, loadingMore, refreshing, hasMore, loadMore, refresh } = useSalesHistory(search, period);
  const filtered = search !== "" || period !== "all";

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/sales"));

  const renderItem: ListRenderItem<Sale> = useCallback(
    ({ item }) => (
      <Card style={styles.card}>
        <SaleRow sale={item} currency={currency} />
      </Card>
    ),
    [currency],
  );

  let empty;
  if (loading) {
    empty = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (error) {
    empty = <EmptyState icon={CircleAlert} title="Couldn't load sales" message={error} actionLabel="Try again" onActionPress={refresh} />;
  } else if (filtered) {
    empty = (
      <EmptyState
        icon={SearchX}
        title="No matching sales"
        message="Try a sale number like 12, a product name, or another date."
        actionLabel="Clear filters"
        onActionPress={() => {
          setQuery("");
          setPeriod("all");
        }}
      />
    );
  } else {
    empty = <EmptyState icon={History} title="No sales yet" message="Completed sales will be listed here." />;
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={ChevronLeft} label="Go back" onPress={goBack} />
        <AppText variant="heading" accessibilityRole="header">
          Sales history
        </AppText>
        <View style={styles.topBarSpacer} />
      </View>
      <FlatList
        data={sales}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <View style={styles.header}>
            <SearchField placeholder="Search by sale number or product" value={query} onChangeText={setQuery} />
            <ChipGroup options={HISTORY_PERIODS} selected={period} onSelect={setPeriod} labelFor={(option) => HISTORY_PERIOD_LABELS[option]} />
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
        showsVerticalScrollIndicator={false}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.4}
        initialNumToRender={12}
        windowSize={7}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primarySolid]} />}
        accessibilityLabel={filtered ? "Filtered sales" : "Sales"}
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
  topBarSpacer: {
    width: 44,
  },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
  },
  header: {
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  card: {
    paddingVertical: 0,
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
