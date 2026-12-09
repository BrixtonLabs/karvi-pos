import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";

import { AppText } from "./app-text";
import { Button } from "./button";
import { Card } from "./card";
import { IconBadge } from "./icon-badge";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  message: string;
  actionLabel?: string;
  onActionPress?: () => void;
};

export function EmptyState({ icon, title, message, actionLabel, onActionPress }: EmptyStateProps) {
  return (
    <Card style={styles.card}>
      <IconBadge icon={icon} size={52} />
      <View style={styles.text}>
        <AppText variant="label" style={styles.center}>
          {title}
        </AppText>
        <AppText variant="caption" tone="secondary" style={styles.center}>
          {message}
        </AppText>
      </View>
      {actionLabel && <Button label={actionLabel} variant="soft" size="sm" onPress={onActionPress} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.xxl,
  },
  text: {
    alignItems: "center",
    gap: Spacing.xs,
    maxWidth: 260,
  },
  center: {
    textAlign: "center",
  },
});
