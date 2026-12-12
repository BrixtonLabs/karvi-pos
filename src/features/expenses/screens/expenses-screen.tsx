import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Plus from "lucide-react-native/icons/plus";
import Tags from "lucide-react-native/icons/tags";
import Wallet from "lucide-react-native/icons/wallet";
import { useCallback } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, View, type ListRenderItem } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Card, ChipGroup, EmptyState, IconButton, ScreenHeader } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { EXPENSE_PERIOD_LABELS, EXPENSE_PERIODS, type Expense, type ExpenseSummary } from "@/domain/expense";
import { CategoryBadge } from "@/features/categories/components/category-badge";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";
import { useExpenseStore } from "@/stores/expense-store";

import { ExpenseRow } from "../components/expense-row";
import { useExpenseCategories, useExpenses, useExpenseSummary } from "../hooks/use-expenses";

const ALL = "all";

export function ExpensesScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const period = useExpenseStore((state) => state.period);
  const setPeriod = useExpenseStore((state) => state.setPeriod);
  const categoryId = useExpenseStore((state) => state.categoryId);
  const setCategoryId = useExpenseStore((state) => state.setCategoryId);
  const { all: categories } = useExpenseCategories();
  const summary = useExpenseSummary(period, categoryId);
  const { expenses, error, loading, loadingMore, refreshing, hasMore, loadMore, refresh } = useExpenses(period, categoryId);

  const names = new Map(categories.map((category) => [category.id, category.name]));
  const filterOptions = [ALL, ...categories.filter((category) => category.isActive || category.id === categoryId || category.expenseCount > 0).map((category) => category.id)];

  const addExpense = useCallback(() => router.push("/expenses/new"), [router]);
  const openExpense = useCallback((expense: Expense) => router.push({ pathname: "/expenses/[id]", params: { id: expense.id } }), [router]);
  const renderItem: ListRenderItem<Expense> = useCallback(({ item }) => <ExpenseRow expense={item} currency={currency} onPress={openExpense} />, [currency, openExpense]);

  let empty;
  if (loading) {
    empty = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (error) {
    empty = <EmptyState icon={CircleAlert} title="Couldn't load expenses" message={error} actionLabel="Try again" onActionPress={refresh} />;
  } else if (period !== "all" || categoryId) {
    empty = <EmptyState icon={Wallet} title="No expenses here" message="Nothing was recorded for this period or category." actionLabel="Add expense" onActionPress={addExpense} />;
  } else {
    empty = (
      <EmptyState
        icon={Wallet}
        title="No expenses yet"
        message="Write down rent, salaries, bills and other costs to see where the money goes each month."
        actionLabel="Add expense"
        onActionPress={addExpense}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={expenses}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.topRow}>
              <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/more"))} />
              <IconButton icon={Tags} label="Expense categories" onPress={() => router.push("/expenses/categories")} />
            </View>
            <ScreenHeader title="Expenses" subtitle="Rent, salaries, bills and more" action={<IconButton icon={Plus} label="Add expense" filled onPress={addExpense} />} />
            <ChipGroup options={EXPENSE_PERIODS} selected={period} labelFor={(option) => EXPENSE_PERIOD_LABELS[option]} onSelect={setPeriod} />
            {categories.length > 0 && (
              <ChipGroup
                options={filterOptions}
                selected={categoryId ?? ALL}
                labelFor={(option) => (option === ALL ? "All categories" : (names.get(option) ?? "Category"))}
                onSelect={(option) => setCategoryId(option === ALL ? null : option)}
              />
            )}
            {summary && summary.count > 0 && (
              <SummaryCard summary={summary} currency={currency} periodLabel={EXPENSE_PERIOD_LABELS[period]} showBreakdown={!categoryId} onPickCategory={setCategoryId} />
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
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.xxxl }]}
        showsVerticalScrollIndicator={false}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primarySolid]} />}
        accessibilityLabel="Expenses"
      />
    </View>
  );
}

type SummaryCardProps = {
  summary: ExpenseSummary;
  currency: string;
  periodLabel: string;
  showBreakdown: boolean;
  onPickCategory: (categoryId: string) => void;
};

function SummaryCard({ summary, currency, periodLabel, showBreakdown, onPickCategory }: SummaryCardProps) {
  const colors = useThemeColors();
  const total = formatMoney(summary.total, currency);

  return (
    <Card style={styles.summary}>
      <View accessible accessibilityLabel={`Spent ${total} in ${summary.count} expense${summary.count === 1 ? "" : "s"}, ${periodLabel}`}>
        <AppText variant="caption" tone="secondary">
          Spent · {periodLabel}
        </AppText>
        <AppText variant="display">{total}</AppText>
        <AppText variant="caption" tone="secondary">
          {summary.count} expense{summary.count === 1 ? "" : "s"}
        </AppText>
      </View>
      {showBreakdown && summary.byCategory.length > 1 && (
        <View style={styles.breakdown}>
          {summary.byCategory.map((entry) => {
            const share = summary.total > 0 ? entry.total / summary.total : 0;
            const amount = formatMoney(entry.total, currency);
            return (
              <Pressable
                key={entry.categoryId}
                accessibilityRole="button"
                accessibilityLabel={`${entry.name}, ${amount}, ${Math.round(share * 100)} percent`}
                accessibilityHint="Shows only this category"
                onPress={() => onPickCategory(entry.categoryId)}
                style={({ pressed }) => [styles.breakdownRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <CategoryBadge icon={entry.icon} color={entry.color} size={32} />
                <View style={styles.breakdownText}>
                  <View style={styles.breakdownLabels}>
                    <AppText variant="label" numberOfLines={1} style={styles.flex}>
                      {entry.name}
                    </AppText>
                    <AppText variant="label">{amount}</AppText>
                  </View>
                  <View style={[styles.bar, { backgroundColor: colors.border }]}>
                    <View style={[styles.barFill, { width: `${Math.max(share * 100, 2)}%`, backgroundColor: entry.color ?? colors.primary }]} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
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
  content: {
    paddingHorizontal: Spacing.xl,
  },
  header: {
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summary: {
    gap: Spacing.lg,
  },
  breakdown: {
    gap: Spacing.md,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 44,
  },
  breakdownText: {
    flex: 1,
    gap: Spacing.xs,
  },
  breakdownLabels: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  bar: {
    height: 6,
    borderRadius: Radius.sm,
    overflow: "hidden",
  },
  barFill: {
    height: 6,
    borderRadius: Radius.sm,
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
