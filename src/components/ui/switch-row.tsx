import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, Switch, View } from "react-native";

import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import { AppText } from "./app-text";
import { IconBadge } from "./icon-badge";

type SwitchRowProps = {
  title: string;
  description?: string;
  icon?: LucideIcon;
  value: boolean;
  onValueChange: (value: boolean) => void;
};

export function SwitchRow({ title, description, icon, value, onValueChange }: SwitchRowProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.row}>
      {icon && <IconBadge icon={icon} size={40} />}
      <View style={styles.text}>
        <AppText variant="label">{title}</AppText>
        {description && (
          <AppText variant="caption" tone="secondary">
            {description}
          </AppText>
        )}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: withAlpha(colors.primary, 0.55) }}
        thumbColor={value ? colors.primary : colors.surface}
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
