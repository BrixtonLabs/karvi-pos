import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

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
    <View style={styles.column}>
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.action}>
        <IconBadge icon={icon} tone={tone} size={48} />
        <AppText variant="caption" tone="secondary" style={styles.label} numberOfLines={2}>
          {label}
        </AppText>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    flex: 1,
    minWidth: 0,
  },
  action: {
    alignItems: "center",
    gap: Spacing.sm,
  },
  label: {
    textAlign: "center",
    minHeight: 32,
  },
});
