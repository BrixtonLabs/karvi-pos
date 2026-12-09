import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import Info from "lucide-react-native/icons/info";
import Mail from "lucide-react-native/icons/mail";
import Phone from "lucide-react-native/icons/phone";
import User from "lucide-react-native/icons/user";
import { FormProvider, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormTextField as BaseTextField } from "@/components/form";
import { AppText } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import type { Owner } from "@/domain/owner";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";

import { EditSection, EditSheet } from "../components/edit-sheet";
import { PERSON_NAME_MAX } from "../schemas/business-fields";
import {
  ownerProfileSchema,
  toOwnerProfileInput,
  type OwnerProfileInput,
  type OwnerProfileValues,
} from "../schemas/owner-profile.schema";

const FormTextField = BaseTextField<OwnerProfileInput>;

const SAVE_ERROR = "We couldn't save your details. Please try again.";

export function OwnerProfileScreen() {
  const owner = useAppStore((state) => state.owner);
  return <OwnerProfileForm key={owner?.id ?? "new"} owner={owner} />;
}

function OwnerProfileForm({ owner }: { owner: Owner | null }) {
  const router = useRouter();
  const colors = useThemeColors();
  const updateOwnerProfile = useAppStore((state) => state.updateOwnerProfile);

  const methods = useForm<OwnerProfileInput, unknown, OwnerProfileValues>({
    resolver: zodResolver(ownerProfileSchema),
    defaultValues: toOwnerProfileInput(owner),
    mode: "onTouched",
  });
  const {
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/more"));

  const save = handleSubmit(async (values) => {
    clearErrors("root");
    try {
      await updateOwnerProfile(values);
      close();
    } catch (error) {
      console.error("[business] Failed to save owner profile", error);
      setError("root.save", { message: SAVE_ERROR });
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title="Personal info"
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={isDirty && !isSubmitting}
        error={errors.root?.save?.message}
      >
        <View style={[styles.note, { backgroundColor: colors.accent }]}>
          <Info size={18} color={colors.primary} />
          <AppText variant="caption" tone="secondary" style={styles.noteText}>
            These are your own details as the owner. They stay the same across all your businesses.
          </AppText>
        </View>

        <EditSection title="Your details">
          <FormTextField
            name="name"
            nextField="phone"
            label="Full name"
            icon={User}
            placeholder="Your full name"
            autoCapitalize="words"
            autoComplete="name"
            maxLength={PERSON_NAME_MAX}
          />
          <FormTextField
            name="phone"
            nextField="email"
            label="Phone number"
            icon={Phone}
            placeholder="98XXXXXXXX"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
          />
          <FormTextField
            name="email"
            label="Email"
            icon={Mail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
          />
        </EditSection>
      </EditSheet>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: "row",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  noteText: {
    flex: 1,
  },
});
