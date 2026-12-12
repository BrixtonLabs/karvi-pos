import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Lock from "lucide-react-native/icons/lock";
import Plus from "lucide-react-native/icons/plus";
import { useState, type ReactNode } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, EmptyState, IconButton, PressableScale, Screen, ScreenHeader, Section } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import type { ExpenseCategory } from "@/domain/expense";
import { CategoryBadge } from "@/features/categories/components/category-badge";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useExpenseStore } from "@/stores/expense-store";

import { useExpenseCategories } from "../hooks/use-expenses";

function usage(category: ExpenseCategory) {
  return category.expenseCount === 0 ? "Not used yet" : `${category.expenseCount} expense${category.expenseCount === 1 ? "" : "s"}`;
}

export function ExpenseCategoriesScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { all, loading, error, reload } = useExpenseCategories();
  const setArchived = useExpenseStore((state) => state.setCategoryArchived);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const builtIn = all.filter((category) => category.isDefault);
  const own = all.filter((category) => !category.isDefault && category.isActive);
  const archived = all.filter((category) => !category.isDefault && !category.isActive);

  const addCategory = () => router.push("/expenses/categories/new");
  const openCategory = (category: ExpenseCategory) => router.push({ pathname: "/expenses/categories/[id]", params: { id: category.id } });

  const restore = async (category: ExpenseCategory) => {
    setRestoringId(category.id);
    try {
      await setArchived(category.id, false);
    } catch (restoreError) {
      Alert.alert("Couldn't restore category", restoreError instanceof Error ? restoreError.message : String(restoreError));
    } finally {
      setRestoringId(null);
    }
  };

  const header = (
    <View style={styles.header}>
      <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/expenses"))} />
      <ScreenHeader title="Expense categories" subtitle="Group your costs" action={<IconButton icon={Plus} label="Add category" filled onPress={addCategory} />} />
    </View>
  );

  let content: ReactNode;
  if (error) {
    content = <EmptyState icon={CircleAlert} title="Couldn't load categories" message={error} actionLabel="Try again" onActionPress={reload} />;
  } else if (loading) {
    content = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else {
    content = (
      <View style={styles.sections}>
        <Section title="Your categories" actionLabel="Add" onActionPress={addCategory}>
          {own.length > 0 ? (
            own.map((category) => <CategoryItem key={category.id} category={category} onPress={() => openCategory(category)} />)
          ) : (
            <AppText variant="caption" tone="muted">
              Add your own, such as Tea for staff or Shop repairs.
            </AppText>
          )}
        </Section>
        <Section title="Built in">
          {builtIn.map((category) => (
            <CategoryItem key={category.id} category={category} />
          ))}
        </Section>
        {archived.length > 0 && (
          <Section title="Archived">
            <AppText variant="caption" tone="secondary">
              Archived categories can&apos;t be chosen for new expenses. Old expenses keep them.
            </AppText>
            {archived.map((category) => (
              <CategoryItem
                key={category.id}
                category={category}
                onPress={() => openCategory(category)}
                trailing={<Button label="Restore" variant="soft" size="sm" loading={restoringId === category.id} onPress={() => void restore(category)} />}
              />
            ))}
          </Section>
        )}
      </View>
    );
  }

  return <Screen header={header}>{content}</Screen>;
}

function CategoryItem({ category, onPress, trailing }: { category: ExpenseCategory; onPress?: () => void; trailing?: ReactNode }) {
  const colors = useThemeColors();
  const body = (
    <>
      <CategoryBadge icon={category.icon} color={category.color} size={40} muted={!category.isActive} />
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          {category.name}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {usage(category)}
        </AppText>
      </View>
      {trailing ?? (onPress ? <ChevronRight size={18} color={colors.textMuted} /> : <Lock size={16} color={colors.textMuted} />)}
    </>
  );
  const style = [styles.item, { backgroundColor: colors.surface, borderColor: colors.border }];

  if (!onPress) {
    return (
      <View style={style} accessible accessibilityLabel={`${category.name}, built in, ${usage(category)}`}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${category.name}, ${usage(category)}`} accessibilityHint="Opens the category" pressedScale={0.98} onPress={onPress} style={style}>
      {body}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.lg,
    alignItems: "flex-start",
  },
  sections: {
    gap: Spacing.xxl,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
});
