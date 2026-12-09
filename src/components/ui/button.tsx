import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { AppText } from "./app-text";
import { PressableScale } from "./pressable-scale";

type ButtonProps = {
  label: string;
  icon?: LucideIcon;
  variant?: "primary" | "soft";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  /** Shows a spinner and blocks presses. */
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
};

const sizeStyles = {
  sm: { padding: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm }, icon: 16 },
  md: { padding: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md }, icon: 18 },
  lg: { padding: { paddingHorizontal: Spacing.xl, minHeight: 52 }, icon: 20 },
} as const;

export function Button({
  label,
  icon: Icon,
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
  style,
  onPress,
}: ButtonProps) {
  const colors = useThemeColors();
  const isPrimary = variant === "primary";
  const foreground = isPrimary ? colors.onPrimary : colors.primary;
  const inactive = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      pressedScale={inactive ? 1 : undefined}
      onPress={onPress}
      style={[
        styles.button,
        sizeStyles[size].padding,
        { backgroundColor: isPrimary ? colors.primary : colors.accent },
        disabled && !loading && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <LoadingSpinner size={sizeStyles[size].icon} color={foreground} strokeWidth={2.5} />
      ) : (
        Icon && <Icon size={sizeStyles[size].icon} color={foreground} strokeWidth={2.4} />
      )}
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
  disabled: {
    opacity: 0.45,
  },
});
