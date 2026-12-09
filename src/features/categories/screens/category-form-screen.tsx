import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import Check from "lucide-react-native/icons/check";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Info from "lucide-react-native/icons/info";
import X from "lucide-react-native/icons/x";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, IconButton, TextField } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { BUSINESS_TYPE_LABELS } from "@/domain/business-type";
import { CATEGORY_COLORS, CATEGORY_DESCRIPTION_MAX, CATEGORY_NAME_MAX, type Category } from "@/domain/category";
import { useActiveBusiness } from "@/hooks/use-active-business";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import { CategoryBadge } from "../components/category-badge";
import { ColorPicker } from "../components/color-picker";
import { IconPicker } from "../components/icon-picker";
import { useCategories, useCategoryActions } from "../hooks/use-categories";
import {
  categoryFormSchema,
  NEW_CATEGORY_DEFAULTS,
  type CategoryFormInput,
  type CategoryFormValues,
} from "../schemas/category.schema";
import { CategoryNameTakenError, toCategoryFormInput } from "../services/category.service";

const SAVE_ERROR = "We couldn't save this category. Please try again.";

export function NewCategoryScreen() {
  return <CategoryForm />;
}

export function EditCategoryScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { categories, loading } = useCategories();
  const category = categories.find((c) => c.id === id);

  if (category) return <CategoryForm key={category.id} category={category} />;

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title="Category not found"
          message="It may belong to another business or no longer exist."
          actionLabel="Go back"
          onActionPress={() => (router.canGoBack() ? router.back() : router.replace("/categories"))}
        />
      )}
    </View>
  );
}

function CategoryForm({ category }: { category?: Category }) {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { business } = useActiveBusiness();
  const { create, update, setArchived } = useCategoryActions();
  const isEdit = category !== undefined;

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = useForm<CategoryFormInput, unknown, CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: category ? toCategoryFormInput(category, CATEGORY_COLORS.orange) : NEW_CATEGORY_DEFAULTS,
    mode: "onTouched",
  });
  const [name, icon, color] = useWatch({ control, name: ["name", "icon", "color"] });

  const close = () => (router.canGoBack() ? router.back() : router.replace("/categories"));

  const save = handleSubmit(async (values) => {
    clearErrors("root");
    try {
      if (category) await update(category.id, values);
      else await create(values);
      close();
    } catch (error) {
      if (error instanceof CategoryNameTakenError) {
        setError("name", { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[categories] Failed to save category", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  const toggleArchived = () => {
    if (!category) return;
    const archiving = category.isActive;
    const run = async () => {
      try {
        await setArchived(category.id, archiving);
        close();
      } catch (error) {
        Alert.alert(
          archiving ? "Couldn't archive category" : "Couldn't restore category",
          error instanceof Error ? error.message : String(error),
        );
      }
    };
    if (!archiving) return void run();
    Alert.alert(
      `Archive "${category.name}"?`,
      "It will be hidden from your category list. You can restore it any time from Archived.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Archive", style: "destructive", onPress: () => void run() },
      ],
    );
  };

  const saveError = errors.root?.save?.message;
  const subtitle = category?.isDefault ? "Default category" : "Custom category";

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
          <IconButton icon={X} label="Close" onPress={close} />
          <AppText variant="heading" accessibilityRole="header">
            {isEdit ? "Edit category" : "New category"}
          </AppText>
          <View style={styles.topBarSpacer} />
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <Card style={styles.preview}>
            <CategoryBadge icon={icon} color={color} size={56} muted={category ? !category.isActive : false} />
            <View style={styles.previewText}>
              <AppText variant="heading" numberOfLines={1} tone={name.trim() ? "default" : "muted"}>
                {name.trim() || "Category name"}
              </AppText>
              <AppText variant="caption" tone="secondary">
                {category && !category.isActive ? `${subtitle} · Archived` : subtitle}
              </AppText>
            </View>
          </Card>

          {category?.isDefault && business && (
            <View style={[styles.note, { backgroundColor: colors.accent }]}>
              <Info size={18} color={colors.primary} />
              <AppText variant="caption" tone="secondary" style={styles.noteText}>
                This category came from the {BUSINESS_TYPE_LABELS[business.businessType]} defaults. Your changes only
                apply to {business.name}.
              </AppText>
            </View>
          )}

          <Controller
            control={control}
            name="name"
            render={({ field: { ref, value, onChange, onBlur }, fieldState }) => (
              <TextField
                ref={ref}
                label="Name"
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={fieldState.error?.message}
                placeholder="e.g. Cold Drinks"
                autoCapitalize="words"
                maxLength={CATEGORY_NAME_MAX}
                autoFocus={!isEdit}
                returnKeyType="next"
              />
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field: { ref, value, onChange, onBlur }, fieldState }) => (
              <TextField
                ref={ref}
                label="Description"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={fieldState.error?.message}
                hint="Optional"
                placeholder="What goes in this category?"
                maxLength={CATEGORY_DESCRIPTION_MAX}
                multiline
              />
            )}
          />

          <View style={styles.group}>
            <AppText variant="label">Color</AppText>
            <Controller control={control} name="color" render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} />} />
          </View>

          <View style={styles.group}>
            <AppText variant="label">Icon</AppText>
            <Controller
              control={control}
              name="icon"
              render={({ field }) => <IconPicker value={field.value} color={color} onChange={field.onChange} />}
            />
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
          ]}
        >
          {saveError && (
            <View
              accessibilityRole="alert"
              style={[styles.error, { backgroundColor: withAlpha(colors.danger, 0.1), borderColor: withAlpha(colors.danger, 0.3) }]}
            >
              <CircleAlert size={18} color={colors.danger} />
              <AppText variant="caption" style={[styles.noteText, { color: colors.danger }]}>
                {saveError}
              </AppText>
            </View>
          )}
          <View style={styles.actions}>
            {category && (
              <Button
                label={category.isActive ? "Archive" : "Restore"}
                icon={category.isActive ? Archive : ArchiveRestore}
                variant="soft"
                size="lg"
                disabled={isSubmitting}
                onPress={toggleArchived}
                style={styles.secondary}
              />
            )}
            <Button
              label={isSubmitting ? "Saving…" : isEdit ? "Save changes" : "Add category"}
              icon={Check}
              size="lg"
              loading={isSubmitting}
              disabled={isEdit && !isDirty}
              onPress={save}
              style={styles.primary}
            />
          </View>
        </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarSpacer: {
    width: 44,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  preview: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  previewText: {
    flex: 1,
    gap: Spacing.xxs,
  },
  note: {
    flexDirection: "row",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  noteText: {
    flex: 1,
  },
  group: {
    gap: Spacing.md,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  secondary: {
    flex: 1,
  },
  primary: {
    flex: 2,
  },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
