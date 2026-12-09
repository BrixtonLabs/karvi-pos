import type { LucideIcon } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { Radius } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { PressableScale } from "./pressable-scale";

type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  filled?: boolean;
  onPress?: () => void;
};

export function IconButton({ icon: Icon, label, filled = false, onPress }: IconButtonProps) {
  const colors = useThemeColors();

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      pressedScale={0.9}
      style={[
        styles.button,
        filled
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <Icon size={20} color={filled ? colors.onPrimary : colors.text} strokeWidth={2.2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.pill,
  },
});
