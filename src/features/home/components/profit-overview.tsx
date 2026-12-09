import { StyleSheet, View } from "react-native";

import { AppText, Card } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { formatCurrency } from "@/lib/format";

import { PROFIT_BREAKDOWN } from "../home-data";

export function ProfitOverview() {
  const colors = useThemeColors();

  return (
    <Card style={styles.card}>
      <View style={styles.headline}>
        <AppText variant="caption" tone="secondary">
          Net profit this month
        </AppText>
        <AppText variant="display" tone="primary">
          {formatCurrency(0)}
        </AppText>
      </View>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      {PROFIT_BREAKDOWN.map((row) => (
        <View key={row.label} style={styles.row}>
          <AppText tone="secondary">{row.label}</AppText>
          <AppText variant="label">{formatCurrency(row.amount)}</AppText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
  },
  headline: {
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
