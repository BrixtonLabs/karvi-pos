import { StyleSheet, View } from "react-native";

import { Radius } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import { renderCategoryIcon } from "../category-icons";

type CategoryBadgeProps = {
  icon: string | null;
  color: string | null;
  size?: number;
  muted?: boolean;
};

export function CategoryBadge({ icon, color, size = 44, muted = false }: CategoryBadgeProps) {
  const colors = useThemeColors();
  const tint = muted ? colors.textMuted : (color ?? colors.primary);

  return (
    <View style={[styles.badge, { width: size, height: size, backgroundColor: withAlpha(tint, 0.14) }]}>
      {renderCategoryIcon(icon, { size: size * 0.48, color: tint, strokeWidth: 2.2 })}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.md,
  },
});
