import { StyleSheet, View } from "react-native";

import { AppText, Button, ChipGroup } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Category } from "@/domain/category";
import { useThemeColors } from "@/hooks/use-theme-colors";

const NONE = "__none__";

type ProductCategorySelectorProps = {
  value: string | null;
  categories: Category[];
  currentArchived?: { id: string; name: string } | null;
  error?: string;
  onChange: (categoryId: string | null) => void;
  onManage?: () => void;
};

export function ProductCategorySelector({ value, categories, currentArchived, error, onChange, onManage }: ProductCategorySelectorProps) {
  const colors = useThemeColors();
  const active = categories.filter((category) => category.isActive);
  const names = new Map(active.map((category) => [category.id, category.name]));
  const options = [NONE, ...active.map((category) => category.id)];
  if (currentArchived && !names.has(currentArchived.id)) {
    options.push(currentArchived.id);
    names.set(currentArchived.id, `${currentArchived.name} (archived)`);
  }

  return (
    <View style={styles.group}>
      <View style={styles.header}>
        <AppText variant="label">Category</AppText>
        {onManage && <Button label="Manage" variant="soft" size="sm" onPress={onManage} />}
      </View>
      <ChipGroup
        options={options}
        selected={value ?? NONE}
        labelFor={(option) => (option === NONE ? "None" : (names.get(option) ?? "Unknown"))}
        onSelect={(option) => onChange(option === NONE ? null : option)}
      />
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : value && currentArchived?.id === value ? (
        <AppText variant="caption" tone="muted">
          This category is archived. The product keeps it, but you can only switch to active categories.
        </AppText>
      ) : active.length === 0 ? (
        <AppText variant="caption" tone="muted">
          No active categories yet. You can leave this product uncategorized.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
