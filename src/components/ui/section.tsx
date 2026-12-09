import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";

import { AppText } from "./app-text";

type SectionProps = PropsWithChildren<{
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
}>;

export function Section({ title, actionLabel, onActionPress, children }: SectionProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <AppText variant="heading">{title}</AppText>
        {actionLabel && (
          <Pressable onPress={onActionPress} hitSlop={8}>
            <AppText variant="label" tone="primary">
              {actionLabel}
            </AppText>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
