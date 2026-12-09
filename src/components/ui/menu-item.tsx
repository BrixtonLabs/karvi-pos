import type { Href } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";
import type { Tone } from "@/hooks/use-tone-color";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { AppText } from "./app-text";
import { IconBadge } from "./icon-badge";
import { PressableScale } from "./pressable-scale";

export type MenuItemData = {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: Tone;
  href?: Href;
};

type MenuItemProps = MenuItemData & {
  onPress?: () => void;
};

export function MenuItem({ title, subtitle, icon, tone, onPress }: MenuItemProps) {
  const colors = useThemeColors();

  return (
    <PressableScale onPress={onPress} pressedScale={0.98} accessibilityRole="button" style={styles.row}>
      <IconBadge icon={icon} tone={tone} />
      <View style={styles.text}>
        <AppText variant="label">{title}</AppText>
        {subtitle && (
          <AppText variant="caption" tone="secondary">
            {subtitle}
          </AppText>
        )}
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
