import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import Banknote from "lucide-react-native/icons/banknote";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Hash from "lucide-react-native/icons/hash";
import Landmark from "lucide-react-native/icons/landmark";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { Button, EmptyState, SelectField, type SelectGroup } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { NEPAL_BANK_GROUPS } from "@/domain/nepal-banks";
import { BANK_ACCOUNT_MAX, BANK_NAME_MAX, type Bank } from "@/domain/payment";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { currencyConfig } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";

import { useBalances } from "../hooks/use-balances";
import { useBankActions, useBanks } from "../hooks/use-banks";
import { bankFormSchema, NEW_BANK, OTHER_BANK, toBankFormInput, type BankFormInput, type BankFormValues } from "../schemas/bank.schema";
import { BankNameTakenError } from "../services/bank.service";

const FormTextField = BaseTextField<BankFormInput>;

const SAVE_ERROR = "We couldn't save this bank. Please try again.";

const BANK_OPTIONS: readonly SelectGroup[] = [
  ...NEPAL_BANK_GROUPS.map((group) => ({ title: group.title, options: group.banks.map((name) => ({ value: name, label: name })) })),
  { title: "Not listed", options: [{ value: OTHER_BANK, label: "Other bank" }] },
];

export function NewBankScreen() {
  return <BankForm />;
}

export function EditBankScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { all, loading } = useBanks();
  const { balances, loading: balancesLoading } = useBalances();
  const bank = all.find((entry) => entry.id === id);

  if (bank && !balancesLoading) {
    const opening = balances.banks.find((entry) => entry.bank.id === bank.id)?.opening ?? 0;
    return <BankForm key={bank.id} bank={bank} opening={opening} />;
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/banks"));

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading || balancesLoading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState icon={CircleAlert} title="Bank not found" message="It may belong to another business." actionLabel="Go back" onActionPress={goBack} />
      )}
    </View>
  );
}

function BankForm({ bank, opening = 0 }: { bank?: Bank; opening?: number }) {
  const router = useRouter();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const { create, update, setArchived } = useBankActions();
  const [busy, setBusy] = useState(false);
  const schema = useMemo(() => bankFormSchema(currency), [currency]);

  const methods = useForm<BankFormInput, unknown, BankFormValues>({
    resolver: zodResolver(schema),
    defaultValues: bank ? toBankFormInput(bank, opening, currency) : NEW_BANK,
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
  const choice = useWatch({ control, name: "bank" });

  const close = () => (router.canGoBack() ? router.back() : router.replace("/banks"));

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      if (bank) await update(bank.id, getValues());
      else await create(getValues());
      close();
    } catch (error) {
      if (error instanceof BankNameTakenError) {
        setError("accountNumber", { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[banks] Failed to save bank", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  const runArchive = async (archived: boolean) => {
    if (!bank) return;
    setBusy(true);
    try {
      await setArchived(bank.id, archived);
      close();
    } catch (error) {
      setBusy(false);
      Alert.alert(archived ? "Couldn't archive bank" : "Couldn't restore bank", error instanceof Error ? error.message : String(error));
    }
  };

  const toggleArchived = () => {
    if (!bank) return;
    if (!bank.isActive) return void runArchive(false);
    Alert.alert(
      `Archive "${bank.name}"?`,
      "It won't be offered for new sales. Sales already paid into it keep it. You can restore it any time.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Archive", style: "destructive", onPress: () => void runArchive(true) },
      ],
    );
  };

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={bank ? "Edit bank" : "New bank"}
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting && !busy && (!bank || isDirty)}
        saveLabel={bank ? "Save changes" : "Add bank"}
        error={errors.root?.save?.message}
      >
        <EditSection title="Bank" description="Customers who pay by bank transfer send money to this account.">
          <Controller
            control={control}
            name="bank"
            render={({ field, fieldState }) => (
              <SelectField
                label="Bank"
                required
                icon={Landmark}
                value={field.value}
                groups={BANK_OPTIONS}
                placeholder="Choose a bank"
                searchPlaceholder="Search banks"
                error={fieldState.error?.message}
                onSelect={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          {choice === OTHER_BANK && (
            <FormTextField
              name="otherName"
              label="Bank name"
              required
              icon={Landmark}
              placeholder="e.g. a bank not in the list"
              autoCapitalize="words"
              maxLength={BANK_NAME_MAX}
              nextField="accountNumber"
            />
          )}
          <FormTextField
            name="accountNumber"
            label="Account number"
            icon={Hash}
            hint="Optional. Needed to add two accounts at the same bank."
            placeholder="e.g. 0123456789"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={BANK_ACCOUNT_MAX}
            nextField="openingBalance"
          />
        </EditSection>

        <EditSection title="Opening balance" description="Money already in this account when you start using Karvi.">
          <FormTextField
            name="openingBalance"
            label="Opening balance"
            icon={Banknote}
            suffix={currencyConfig(currency).symbol}
            hint="Optional"
            placeholder="0"
            keyboardType="decimal-pad"
            inputMode="decimal"
          />
        </EditSection>

        {bank && (
          <Button
            label={bank.isActive ? "Archive bank" : "Restore bank"}
            icon={bank.isActive ? Archive : ArchiveRestore}
            variant="soft"
            disabled={busy || isSubmitting}
            onPress={toggleArchived}
          />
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
});
