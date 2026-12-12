import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import type { Expense } from "@/domain/expense";
import { paymentLabel } from "@/domain/payment";
import { CategoryBadge } from "@/features/categories/components/category-badge";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatMoney } from "@/lib/money";

type ExpenseRowProps = {
  expense: Expense;
  currency: string;
  onPress: (expense: Expense) => void;
};

export function ExpenseRow({ expense, currency, onPress }: ExpenseRowProps) {
  const colors = useThemeColors();
  const amount = formatMoney(expense.amount, currency);
  const when = formatDateTime(expense.spentAt);
  const by = paymentLabel(expense);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${expense.categoryName}, ${amount}, ${when}, paid by ${by}${expense.note ? `, ${expense.note}` : ""}`}
      accessibilityHint="Opens the expense to edit or delete it"
      pressedScale={0.98}
      onPress={() => onPress(expense)}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <CategoryBadge icon={expense.categoryIcon} color={expense.categoryColor} size={40} />
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          {expense.note ?? expense.categoryName}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {expense.note ? `${expense.categoryName} · ` : ""}
          {when} · {by}
        </AppText>
      </View>
      <AppText variant="label" style={{ color: colors.danger }}>
        − {amount}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
});
