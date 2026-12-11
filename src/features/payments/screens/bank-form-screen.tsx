import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Hash from "lucide-react-native/icons/hash";
import Landmark from "lucide-react-native/icons/landmark";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { Button, EmptyState } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { BANK_ACCOUNT_MAX, BANK_NAME_MAX, type Bank } from "@/domain/payment";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { useBankActions, useBanks } from "../hooks/use-banks";
import { bankFormSchema, NEW_BANK, toBankFormInput, type BankFormInput, type BankFormValues } from "../schemas/bank.schema";
import { BankNameTakenError } from "../services/bank.service";

const FormTextField = BaseTextField<BankFormInput>;

const SAVE_ERROR = "We couldn't save this bank. Please try again.";

export function NewBankScreen() {
  return <BankForm />;
}

export function EditBankScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { all, loading } = useBanks();
  const bank = all.find((entry) => entry.id === id);

  if (bank) return <BankForm key={bank.id} bank={bank} />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/banks"));

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState icon={CircleAlert} title="Bank not found" message="It may belong to another business." actionLabel="Go back" onActionPress={goBack} />
      )}
    </View>
  );
}

function BankForm({ bank }: { bank?: Bank }) {
  const router = useRouter();
  const { create, update, setArchived } = useBankActions();
  const [busy, setBusy] = useState(false);

  const methods = useForm<BankFormInput, unknown, BankFormValues>({
    resolver: zodResolver(bankFormSchema),
    defaultValues: bank ? toBankFormInput(bank) : NEW_BANK,
    mode: "onTouched",
  });
  const {
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/banks"));

  const save = handleSubmit(async (values) => {
    clearErrors("root");
    try {
      if (bank) await update(bank.id, values);
      else await create(values);
      close();
    } catch (error) {
      if (error instanceof BankNameTakenError) {
        setError("name", { message: error.message }, { shouldFocus: true });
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
          <FormTextField
            name="name"
            label="Bank name"
            required
            icon={Landmark}
            placeholder="e.g. Nabil Bank"
            autoCapitalize="words"
            maxLength={BANK_NAME_MAX}
            autoFocus={!bank}
            nextField="accountNumber"
          />
          <FormTextField
            name="accountNumber"
            label="Account number"
            icon={Hash}
            hint="Optional. Helps tell two accounts at the same bank apart."
            placeholder="e.g. 0123456789"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={BANK_ACCOUNT_MAX}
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
