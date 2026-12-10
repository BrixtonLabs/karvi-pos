import { ScrollView, StyleSheet } from "react-native";

import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { AppText } from "./app-text";
import { PressableScale } from "./pressable-scale";

type ChipGroupProps<T extends string> = {
  options: readonly T[];
  selected: T;
  onSelect: (option: T) => void;
  labelFor?: (option: T) => string;
};

export function ChipGroup<T extends string>({ options, selected, onSelect, labelFor }: ChipGroupProps<T>) {
  const colors = useThemeColors();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map((option) => {
        const active = option === selected;
        return (
          <PressableScale
            key={option}
            onPress={() => onSelect(option)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.chip,
              active
                ? { backgroundColor: colors.primary, borderColor: colors.primary }
                : { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <AppText variant="label" tone={active ? "inverse" : "secondary"}>
              {labelFor ? labelFor(option) : option}
            </AppText>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Spacing.sm,
  },
  chip: {
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
});
