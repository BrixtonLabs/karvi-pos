import { useRouter } from "expo-router";
import { StyleSheet } from "react-native";

import { Card, QuickAction } from "@/components/ui";
import { Spacing } from "@/constants/spacing";

import { HOME_QUICK_ACTIONS } from "../home-data";

export function QuickActions() {
  const router = useRouter();

  return (
    <Card style={styles.card}>
      {HOME_QUICK_ACTIONS.map(({ href, ...action }) => (
        <QuickAction key={action.label} {...action} onPress={() => router.navigate(href)} />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
});
