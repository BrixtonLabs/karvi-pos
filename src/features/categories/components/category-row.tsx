import ChevronRight from "lucide-react-native/icons/chevron-right";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Category } from "@/domain/category";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { CategoryBadge } from "./category-badge";

type CategoryRowProps = {
  category: Category;
  onPress: () => void;
  trailing?: ReactNode;
};

export function CategoryRow({ category, onPress, trailing }: CategoryRowProps) {
  const colors = useThemeColors();
  const subtitle = category.description || (category.isDefault ? "Default category" : "Custom category");

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${category.name}${category.isActive ? "" : ", archived"}`}
      accessibilityHint="Opens the category to edit it"
      pressedScale={0.98}
      onPress={onPress}
      style={styles.row}
    >
      <CategoryBadge icon={category.icon} color={category.color} muted={!category.isActive} />
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1} tone={category.isActive ? "default" : "secondary"}>
          {category.name}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      {trailing ?? <ChevronRight size={18} color={colors.textMuted} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
