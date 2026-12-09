import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";

import { AppText } from "./app-text";

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: ReactNode;
};

export function ScreenHeader({ title, subtitle, eyebrow, action }: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.text}>
        {eyebrow && (
          <AppText variant="caption" tone="primary">
            {eyebrow}
          </AppText>
        )}
        <AppText variant="display">{title}</AppText>
        {subtitle && <AppText tone="secondary">{subtitle}</AppText>}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
