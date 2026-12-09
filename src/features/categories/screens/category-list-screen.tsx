import { useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Plus from "lucide-react-native/icons/plus";
import Search from "lucide-react-native/icons/search";
import Tags from "lucide-react-native/icons/tags";
import { Fragment, useState, type ReactNode } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, ChipGroup, EmptyState, IconButton, Screen, ScreenHeader, SearchField, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { BUSINESS_TYPE_LABELS } from "@/domain/business-type";
import type { Category } from "@/domain/category";
import { useActiveBusiness } from "@/hooks/use-active-business";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { CategoryRow } from "../components/category-row";
import { useCategories, useCategoryActions } from "../hooks/use-categories";

const FILTERS = ["Active", "Archived"] as const;
type Filter = (typeof FILTERS)[number];

function CategoryList({ categories, renderTrailing }: { categories: Category[]; renderTrailing?: (c: Category) => ReactNode }) {
  const router = useRouter();
  const colors = useThemeColors();

  return (
    <Card style={styles.list}>
      {categories.map((category, index) => (
        <Fragment key={category.id}>
          {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <CategoryRow
            category={category}
            onPress={() => router.push({ pathname: "/categories/[id]", params: { id: category.id } })}
            trailing={renderTrailing?.(category)}
          />
        </Fragment>
      ))}
    </Card>
  );
}

export function CategoryListScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { business } = useActiveBusiness();
  const { active, defaults, custom, archived, loading, error, reload } = useCategories();
  const { setArchived } = useCategoryActions();
  const [filter, setFilter] = useState<Filter>("Active");
  const [query, setQuery] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const term = query.trim().toLowerCase();
  const matches = (category: Category) => !term || category.name.toLowerCase().includes(term);
  const addCategory = () => router.push("/categories/new");

  const restore = async (category: Category) => {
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
      <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/more"))} />
      <ScreenHeader
        title="Categories"
        subtitle={loading ? "Loading…" : `${active.length} active · ${archived.length} archived`}
        action={<IconButton icon={Plus} label="Add category" filled onPress={addCategory} />}
      />
    </View>
  );

  let content: ReactNode;
  if (error) {
    content = <EmptyState icon={CircleAlert} title="Couldn't load categories" message={error} actionLabel="Try again" onActionPress={reload} />;
  } else if (loading && active.length + archived.length === 0) {
    content = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (filter === "Archived") {
    const shown = archived.filter(matches);
    content =
      shown.length > 0 ? (
        <CategoryList
          categories={shown}
          renderTrailing={(category) => (
            <Button
              label="Restore"
              variant="soft"
              size="sm"
              loading={restoringId === category.id}
              onPress={() => restore(category)}
            />
          )}
        />
      ) : (
        <EmptyState
          icon={term ? Search : Archive}
          title={term ? "No matches" : "Nothing archived"}
          message={term ? `No archived category matches "${query.trim()}".` : "Categories you archive will appear here so you can restore them."}
        />
      );
  } else {
    const shownDefaults = defaults.filter(matches);
    const shownCustom = custom.filter(matches);
    content =
      term && shownDefaults.length + shownCustom.length === 0 ? (
        <EmptyState icon={Search} title="No matches" message={`No category matches "${query.trim()}".`} />
      ) : (
        <View style={styles.sections}>
          {shownDefaults.length > 0 && (
            <Section title="Default categories">
              {business && (
                <AppText variant="caption" tone="secondary">
                  Suggested for {BUSINESS_TYPE_LABELS[business.businessType]}. Rename or archive them — changes only apply to{" "}
                  {business.name}.
                </AppText>
              )}
              <CategoryList categories={shownDefaults} />
            </Section>
          )}
          <Section title="Your categories" actionLabel={shownCustom.length > 0 ? "Add" : undefined} onActionPress={addCategory}>
            {shownCustom.length > 0 ? (
              <CategoryList categories={shownCustom} />
            ) : term ? (
              <AppText variant="caption" tone="muted">
                No custom category matches.
              </AppText>
            ) : (
              <EmptyState
                icon={Tags}
                title="No custom categories yet"
                message="Create your own categories to group products your way."
                actionLabel="Add category"
                onActionPress={addCategory}
              />
            )}
          </Section>
        </View>
      );
  }

  return (
    <Screen header={header}>
      <View style={styles.controls}>
        <SearchField placeholder="Search categories" value={query} onChangeText={setQuery} />
        <ChipGroup options={FILTERS} selected={filter} onSelect={setFilter} />
      </View>
      {content}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.lg,
    alignItems: "flex-start",
  },
  controls: {
    gap: Spacing.md,
  },
  sections: {
    gap: Spacing.xxl,
  },
  list: {
    paddingVertical: Spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44 + Spacing.md,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
});
