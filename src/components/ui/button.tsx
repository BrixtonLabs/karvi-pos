import type { LucideIcon } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { AppText } from "./app-text";
import { PressableScale } from "./pressable-scale";

type ButtonProps = {
  label: string;
  icon?: LucideIcon;
  variant?: "primary" | "soft";
  size?: "sm" | "md";
  onPress?: () => void;
};

export function Button({ label, icon: Icon, variant = "primary", size = "md", onPress }: ButtonProps) {
  const colors = useThemeColors();
  const isPrimary = variant === "primary";
  const foreground = isPrimary ? colors.onPrimary : colors.primary;

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        size === "sm" ? styles.small : styles.medium,
        { backgroundColor: isPrimary ? colors.primary : colors.accent },
      ]}
    >
      {Icon && <Icon size={size === "sm" ? 16 : 18} color={foreground} strokeWidth={2.4} />}
      <AppText variant="label" style={{ color: foreground }}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    borderRadius: Radius.pill,
  },
  small: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  medium: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
});
