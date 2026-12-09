import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";

import { StatCard, type StatItem } from "./stat-card";

type StatGridProps = {
  items: readonly StatItem[];
  columns?: number;
};

export function StatGrid({ items, columns = 2 }: StatGridProps) {
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, index) =>
    items.slice(index * columns, index * columns + columns),
  );

  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((item) => (
            <StatCard key={item.label} {...item} />
          ))}
          {Array.from({ length: columns - row.length }, (_, index) => (
            <View key={`spacer-${index}`} style={styles.spacer} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  spacer: {
    flex: 1,
  },
});
