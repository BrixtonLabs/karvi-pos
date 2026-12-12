import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Tag from "lucide-react-native/icons/tag";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { AppText, Button, EmptyState } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { EXPENSE_CATEGORY_NAME_MAX, type ExpenseCategory } from "@/domain/expense";
import { ColorPicker } from "@/features/categories/components/color-picker";
import { IconPicker } from "@/features/categories/components/icon-picker";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useExpenseStore } from "@/stores/expense-store";

import { useExpenseCategories } from "../hooks/use-expenses";
import {
  expenseCategorySchema,
  NEW_EXPENSE_CATEGORY,
  toExpenseCategoryInput,
  type ExpenseCategoryInput,
  type ExpenseCategoryValues,
} from "../schemas/expense-category.schema";
import { ExpenseCategoryError } from "../services/expense.service";

const FormTextField = BaseTextField<ExpenseCategoryInput>;

const SAVE_ERROR = "We couldn't save this category. Please try again.";

export function NewExpenseCategoryScreen() {
  return <CategoryForm />;
}

export function EditExpenseCategoryScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { all, loading } = useExpenseCategories();
  const category = all.find((entry) => entry.id === id && !entry.isDefault);

  if (category) return <CategoryForm key={category.id} category={category} />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/expenses/categories"));

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState icon={CircleAlert} title="Category not found" message="It may have been deleted, or it is built in." actionLabel="Go back" onActionPress={goBack} />
      )}
    </View>
  );
}

function CategoryForm({ category }: { category?: ExpenseCategory }) {
  const router = useRouter();
  const createCategory = useExpenseStore((state) => state.createCategory);
  const updateCategory = useExpenseStore((state) => state.updateCategory);
  const setArchived = useExpenseStore((state) => state.setCategoryArchived);
  const removeCategory = useExpenseStore((state) => state.removeCategory);
  const [busy, setBusy] = useState(false);

  const methods = useForm<ExpenseCategoryInput, unknown, ExpenseCategoryValues>({
    resolver: zodResolver(expenseCategorySchema),
    defaultValues: category ? toExpenseCategoryInput(category) : NEW_EXPENSE_CATEGORY,
    mode: "onTouched",
  });
  const {
    control,
    handleSubmit,
    getValues,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;
  const color = useWatch({ control, name: "color" });

  const close = () => (router.canGoBack() ? router.back() : router.replace("/expenses/categories"));

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      if (category) await updateCategory(category.id, getValues());
      else await createCategory(getValues());
      close();
    } catch (error) {
      if (error instanceof ExpenseCategoryError && error.field) setError(error.field, { message: error.message }, { shouldFocus: true });
      else if (error instanceof ExpenseCategoryError) setError("root.save", { message: error.message });
      else {
        console.error("[expenses] Failed to save a category", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  const run = async (task: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    try {
      await task();
      close();
    } catch (error) {
      setBusy(false);
      Alert.alert(failure, error instanceof Error ? error.message : String(error));
    }
  };

  const toggleArchived = () => {
    if (!category) return;
    if (!category.isActive) return void run(() => setArchived(category.id, false), "Couldn't restore category");
    Alert.alert(`Archive "${category.name}"?`, "It won't be offered for new expenses. Expenses already in it keep it. You can restore it any time.", [
      { text: "Cancel", style: "cancel" },
      { text: "Archive", style: "destructive", onPress: () => void run(() => setArchived(category.id, true), "Couldn't archive category") },
    ]);
  };

  const confirmDelete = () => {
    if (!category) return;
    Alert.alert(`Delete "${category.name}"?`, "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void run(() => removeCategory(category.id), "Couldn't delete category") },
    ]);
  };

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={category ? "Edit category" : "New category"}
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting && !busy && (!category || isDirty)}
        saveLabel={category ? "Save changes" : "Add category"}
        error={errors.root?.save?.message}
      >
        <EditSection title="Category">
          <FormTextField name="name" label="Name" required icon={Tag} placeholder="Tea for staff" autoCapitalize="sentences" maxLength={EXPENSE_CATEGORY_NAME_MAX} autoFocus={!category} />
          <View style={styles.group}>
            <AppText variant="label">Color</AppText>
            <Controller control={control} name="color" render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} />} />
          </View>
          <View style={styles.group}>
            <AppText variant="label">Icon</AppText>
            <Controller control={control} name="icon" render={({ field }) => <IconPicker value={field.value} color={color} onChange={field.onChange} />} />
          </View>
        </EditSection>

        {category && (
          <View style={styles.actions}>
            <Button
              label={category.isActive ? "Archive category" : "Restore category"}
              icon={category.isActive ? Archive : ArchiveRestore}
              variant="soft"
              disabled={busy}
              onPress={toggleArchived}
            />
            {category.expenseCount === 0 && <Button label="Delete category" icon={Trash2} variant="soft" disabled={busy} onPress={confirmDelete} />}
          </View>
        )}
      </EditSheet>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
  group: {
    gap: Spacing.sm,
  },
  actions: {
    gap: Spacing.sm,
  },
});
