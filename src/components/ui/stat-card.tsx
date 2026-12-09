import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";
import type { Tone } from "@/hooks/use-tone-color";

import { AppText } from "./app-text";
import { Card } from "./card";
import { IconBadge } from "./icon-badge";

export type StatItem = {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
};

export function StatCard({ label, value, hint, icon, tone = "primary" }: StatItem) {
  return (
    <Card style={styles.card}>
      <IconBadge icon={icon} tone={tone} size={36} />
      <View style={styles.text}>
        <AppText variant="caption" tone="secondary">
          {label}
        </AppText>
        <AppText variant="title">{value}</AppText>
        {hint && (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    gap: Spacing.md,
    padding: Spacing.md,
  },
  text: {
    gap: Spacing.xxs,
  },
});
