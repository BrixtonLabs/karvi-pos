import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import type { CategoryIconName } from "../category-icon-names";
import { CATEGORY_ICON_OPTIONS } from "../category-icons";

type IconPickerProps = {
  value: CategoryIconName;
  color: string;
  onChange: (icon: CategoryIconName) => void;
};

export function IconPicker({ value, color, onChange }: IconPickerProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Icon">
      {CATEGORY_ICON_OPTIONS.map(({ name, icon: Icon }) => {
        const selected = name === value;
        return (
          <PressableScale
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={name.replace(/-/g, " ")}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(name)}
            pressedScale={0.9}
            style={[
              styles.cell,
              selected
                ? { backgroundColor: withAlpha(color, 0.16), borderColor: color, borderWidth: 1.5 }
                : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <Icon size={22} color={selected ? color : colors.textSecondary} strokeWidth={2} />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  cell: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
