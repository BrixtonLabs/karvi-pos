import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Banknote from "lucide-react-native/icons/banknote";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import FileText from "lucide-react-native/icons/file-text";
import Plus from "lucide-react-native/icons/plus";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { DateStepper, EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { AppText, Button, ChipGroup, EmptyState } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { EXPENSE_NOTE_MAX, OLDEST_EXPENSE_DAYS, type Expense } from "@/domain/expense";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, WALLET_LABELS, WALLETS } from "@/domain/payment";
import { useBanks } from "@/features/payments/hooks/use-banks";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { dateKey } from "@/lib/date";
import { currencyConfig } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";
import { useExpenseStore } from "@/stores/expense-store";

import { useExpense, useExpenseCategories } from "../hooks/use-expenses";
import { expenseFormSchema, newExpenseForm, toExpenseFormInput, type ExpenseFormInput, type ExpenseFormValues } from "../schemas/expense.schema";
import { ExpenseError } from "../services/expense.service";

const FormTextField = BaseTextField<ExpenseFormInput>;

const SAVE_ERROR = "We couldn't save this expense. Please try again.";

export function NewExpenseScreen() {
  return <ExpenseForm />;
}

export function EditExpenseScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { expense, loading, notFound, error, reload } = useExpense(id);
  const [opened, setOpened] = useState<Expense | null>(null);

  if (expense && expense.id !== opened?.id) setOpened(expense);
  if (opened) return <ExpenseForm key={opened.id} expense={opened} />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/expenses"));

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Expense not found" : "Couldn't load expense"}
          message={notFound ? "It may have been deleted." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? goBack : reload}
        />
      )}
    </View>
  );
}

function ExpenseForm({ expense }: { expense?: Expense }) {
  const router = useRouter();
  const colors = useThemeColors();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const create = useExpenseStore((state) => state.create);
  const update = useExpenseStore((state) => state.update);
  const remove = useExpenseStore((state) => state.remove);
  const filterCategory = useExpenseStore((state) => state.categoryId);
  const { all: categories, loading: categoriesLoading } = useExpenseCategories();
  const { banks, loading: banksLoading } = useBanks();
  const [deleting, setDeleting] = useState(false);
  const today = useMemo(() => dateKey(new Date()), []);
  const schema = useMemo(() => expenseFormSchema(currency, today), [currency, today]);

  const methods = useForm<ExpenseFormInput, unknown, ExpenseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: expense ? toExpenseFormInput(expense, currency) : newExpenseForm(today, filterCategory ?? ""),
    mode: "onTouched",
  });
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;
  const [method, categoryId] = useWatch({ control, name: ["method", "categoryId"] });

  const choices = categories.filter((category) => category.isActive || category.id === categoryId);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const bankChoices = banks.some((bank) => bank.id === expense?.bankId) || !expense?.bankId ? banks : [...banks, { id: expense.bankId, name: expense.bankName ?? "Bank" }];
  const bankNames = new Map(bankChoices.map((bank) => [bank.id, bank.name]));

  const close = () => (router.canGoBack() ? router.back() : router.replace("/expenses"));

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      if (expense) await update(expense.id, getValues());
      else await create(getValues());
      close();
    } catch (error) {
      if (error instanceof ExpenseError && error.field) {
        setError(error.field, { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[expenses] Failed to save an expense", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  const confirmDelete = () => {
    if (!expense) return;
    Alert.alert("Delete this expense?", "It is removed from your expenses and the money goes back to the balance it was paid from.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try {
            await remove(expense.id);
            close();
          } catch (error) {
            setDeleting(false);
            Alert.alert("Couldn't delete expense", error instanceof Error ? error.message : String(error));
          }
        },
      },
    ]);
  };

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={expense ? "Edit expense" : "New expense"}
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting && !deleting && (!expense || isDirty)}
        saveLabel={expense ? "Save changes" : "Add expense"}
        error={errors.root?.save?.message}
      >
        <EditSection title="Expense">
          <FormTextField
            name="amount"
            label="Amount"
            required
            icon={Banknote}
            suffix={currencyConfig(currency).symbol}
            placeholder="0"
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoFocus={!expense}
          />

          <Controller
            control={control}
            name="categoryId"
            render={({ field, fieldState }) => (
              <View style={styles.group}>
                <View style={styles.labelRow}>
                  <AppText variant="label">Category</AppText>
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push("/expenses/categories/new")}>
                    <AppText variant="caption" tone="primary">
                      New category
                    </AppText>
                  </Pressable>
                </View>
                {categoriesLoading ? (
                  <LoadingSpinner color={colors.primary} />
                ) : (
                  <ChipGroup
                    options={choices.map((category) => category.id)}
                    selected={field.value}
                    labelFor={(id) => categoryNames.get(id) ?? "Category"}
                    onSelect={field.onChange}
                  />
                )}
                {fieldState.error?.message && (
                  <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
                    {fieldState.error.message}
                  </AppText>
                )}
              </View>
            )}
          />

          <Controller
            control={control}
            name="spentOn"
            render={({ field, fieldState }) => (
              <DateStepper label="Date" value={field.value} today={today} oldestDays={OLDEST_EXPENSE_DAYS} error={fieldState.error?.message} onChange={field.onChange} />
            )}
          />
        </EditSection>

        <EditSection title="Paid from" description="The money is taken out of this balance.">
          <ChipGroup
            options={PAYMENT_METHODS}
            selected={method}
            labelFor={(option) => PAYMENT_METHOD_LABELS[option]}
            onSelect={(next) => {
              setValue("method", next, { shouldDirty: true });
              if (next === "bank_transfer" && getValues("bankId") === "" && bankChoices[0]) setValue("bankId", bankChoices[0].id);
              clearErrors("bankId");
            }}
          />
          {method === "wallet" && (
            <Controller
              control={control}
              name="wallet"
              render={({ field }) => <ChipGroup options={WALLETS} selected={field.value} labelFor={(option) => WALLET_LABELS[option]} onSelect={field.onChange} />}
            />
          )}
          {method === "bank_transfer" && (
            <Controller
              control={control}
              name="bankId"
              render={({ field, fieldState }) => (
                <View style={styles.group}>
                  {banksLoading ? (
                    <LoadingSpinner color={colors.primary} />
                  ) : bankChoices.length > 0 ? (
                    <ChipGroup options={bankChoices.map((bank) => bank.id)} selected={field.value} labelFor={(bankId) => bankNames.get(bankId) ?? "Bank"} onSelect={field.onChange} />
                  ) : (
                    <View style={[styles.notice, { backgroundColor: colors.accent }]}>
                      <AppText variant="caption" tone="secondary">
                        Add the bank this was paid from.
                      </AppText>
                      <Button label="Add bank" icon={Plus} variant="soft" size="sm" onPress={() => router.push("/banks/new")} />
                    </View>
                  )}
                  {fieldState.error?.message && (
                    <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
                      {fieldState.error.message}
                    </AppText>
                  )}
                </View>
              )}
            />
          )}
        </EditSection>

        <EditSection title="Note" description="Optional.">
          <FormTextField name="note" label="Note" icon={FileText} placeholder="For example, December rent" multiline maxLength={EXPENSE_NOTE_MAX} />
        </EditSection>

        {expense && <Button label="Delete expense" icon={Trash2} variant="soft" loading={deleting} disabled={deleting || isSubmitting} onPress={confirmDelete} />}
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
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  notice: {
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: "flex-start",
  },
});
