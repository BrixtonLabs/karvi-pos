import Check from "lucide-react-native/icons/check";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import type { BusinessTypeOption } from "@/features/business/business-type-options";

type BusinessTypeCardProps = {
  option: BusinessTypeOption;
  selected: boolean;
  onSelect: () => void;
};

export function BusinessTypeCard({ option, selected, onSelect }: BusinessTypeCardProps) {
  const colors = useThemeColors();
  const Icon = option.icon;

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={option.label}
      onPress={onSelect}
      pressedScale={0.97}
      style={[
        styles.card,
        selected
          ? { backgroundColor: colors.accent, borderColor: colors.primary, borderWidth: 1.5 }
          : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: selected ? colors.primary : colors.surfaceSecondary }]}>
        <Icon size={20} color={selected ? colors.onPrimary : colors.primary} strokeWidth={2.2} />
      </View>
      <AppText variant="label" numberOfLines={2} style={styles.label}>
        {option.label}
      </AppText>
      {selected && (
        <View style={[styles.check, { backgroundColor: colors.primary }]}>
          <Check size={12} color={colors.onPrimary} strokeWidth={3} />
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 104,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    justifyContent: "space-between",
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    paddingRight: Spacing.lg,
  },
  check: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    width: 20,
    height: 20,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
