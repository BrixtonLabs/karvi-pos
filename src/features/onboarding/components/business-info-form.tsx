import Banknote from "lucide-react-native/icons/banknote";
import Globe from "lucide-react-native/icons/globe";
import Mail from "lucide-react-native/icons/mail";
import MapPin from "lucide-react-native/icons/map-pin";
import Phone from "lucide-react-native/icons/phone";
import Store from "lucide-react-native/icons/store";
import User from "lucide-react-native/icons/user";
import { StyleSheet, View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";

import { FormTextField as BaseTextField, ReadOnlyField } from "@/components/form";
import { AppText } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { BusinessTypeField } from "@/features/business/components/business-type-field";

import { BUSINESS_NAME_MAX, type OnboardingFormInput } from "../schemas/onboarding.schema";

const FormTextField = BaseTextField<OnboardingFormInput>;

const COUNTRY_NAMES: Record<string, string> = { NP: "Nepal" };
const CURRENCY_NAMES: Record<string, string> = { NPR: "Nepalese Rupee" };

export function BusinessInfoForm() {
  const { control } = useFormContext<OnboardingFormInput>();
  const [country, currency] = useWatch({ control, name: ["country", "currency"] });

  return (
    <View style={styles.form}>
      <FormTextField
        name="name"
        label="Business name"
        required
        icon={Store}
        placeholder="e.g. Sharma General Store"
        autoCapitalize="words"
        autoComplete="organization"
        maxLength={BUSINESS_NAME_MAX}
      />

      <BusinessTypeField<OnboardingFormInput> name="businessType" />

      <View style={styles.row}>
        <ReadOnlyField label="Country" icon={Globe} value={`${COUNTRY_NAMES[country] ?? country} (${country})`} />
        <ReadOnlyField label="Currency" icon={Banknote} value={`${currency} · ${CURRENCY_NAMES[currency] ?? currency}`} />
      </View>

      <View style={styles.group}>
        <View style={styles.sectionLabel}>
          <AppText variant="heading">Contact details</AppText>
          <AppText variant="caption" tone="secondary">
            Optional. You can change these later in More.
          </AppText>
        </View>
        <FormTextField
          name="ownerName"
          nextField="phone"
          label="Owner name"
          icon={User}
          placeholder="Your full name"
          autoCapitalize="words"
          autoComplete="name"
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
          nextField="address"
          label="Email"
          icon={Mail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
        <FormTextField
          name="address"
          label="Business address"
          icon={MapPin}
          placeholder="Street, city"
          autoComplete="street-address"
          multiline
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.xxl,
  },
  group: {
    gap: Spacing.md,
  },
  sectionLabel: {
    gap: Spacing.xxs,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
});
