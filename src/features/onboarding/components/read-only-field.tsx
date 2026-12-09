import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

type ReadOnlyFieldProps = {
  label: string;
  value: string;
  icon: LucideIcon;
};

/** A settled value shown in field form (e.g. country while only Nepal is supported). */
export function ReadOnlyField({ label, value, icon: Icon }: ReadOnlyFieldProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.container} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="label">{label}</AppText>
      <View style={[styles.box, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>
        <Icon size={18} color={colors.primary} />
        <AppText numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: Spacing.xs + 2,
  },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    minHeight: 50,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  value: {
    flex: 1,
  },
});
