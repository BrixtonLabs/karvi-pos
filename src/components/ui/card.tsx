import { StyleSheet, View, type ViewProps } from "react-native";

import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

export function Card({ style, ...rest }: ViewProps) {
  const colors = useThemeColors();

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
  },
});
