import type { LucideIcon } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { Spacing } from "@/constants/spacing";
import type { Tone } from "@/hooks/use-tone-color";

import { AppText } from "./app-text";
import { IconBadge } from "./icon-badge";
import { PressableScale } from "./pressable-scale";

export type QuickActionData = {
  label: string;
  icon: LucideIcon;
  tone?: Tone;
};

type QuickActionProps = QuickActionData & {
  onPress?: () => void;
};

export function QuickAction({ label, icon, tone, onPress }: QuickActionProps) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" style={styles.action}>
      <IconBadge icon={icon} tone={tone} size={52} />
      <AppText variant="caption" tone="secondary" style={styles.label} numberOfLines={1}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  action: {
    flex: 1,
    alignItems: "center",
    gap: Spacing.sm,
  },
  label: {
    textAlign: "center",
  },
});
