import Banknote from "lucide-react-native/icons/banknote";
import Globe from "lucide-react-native/icons/globe";
import Mail from "lucide-react-native/icons/mail";
import MapPin from "lucide-react-native/icons/map-pin";
import Phone from "lucide-react-native/icons/phone";
import Store from "lucide-react-native/icons/store";
import User from "lucide-react-native/icons/user";
import { StyleSheet, View } from "react-native";
import { useController, useFormContext, useWatch } from "react-hook-form";

import { AppText } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { BUSINESS_TYPE_OPTIONS } from "@/features/business/business-type-options";
import { BUSINESS_NAME_MAX, type OnboardingFormInput } from "../schemas/onboarding.schema";

import { BusinessTypeCard } from "./business-type-card";
import { FormTextField } from "./form-text-field";
import { ReadOnlyField } from "./read-only-field";

const COUNTRY_NAMES: Record<string, string> = { NP: "Nepal" };
const CURRENCY_NAMES: Record<string, string> = { NPR: "Nepalese Rupee" };

export function BusinessInfoForm() {
  const colors = useThemeColors();
  const { control } = useFormContext<OnboardingFormInput>();
  const { field: typeField, fieldState: typeState } = useController({ control, name: "businessType" });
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

      <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel="Business type">
        <AppText variant="label">
          Business type
          <AppText variant="label" tone="primary"> *</AppText>
        </AppText>
        <View style={styles.grid}>
          {BUSINESS_TYPE_OPTIONS.map((option) => (
            <View key={option.value} style={styles.gridItem}>
              <BusinessTypeCard
                option={option}
                selected={typeField.value === option.value}
                onSelect={() => {
                  typeField.onChange(option.value);
                  typeField.onBlur();
                }}
              />
            </View>
          ))}
        </View>
        {typeState.error && (
          <AppText variant="caption" style={{ color: colors.danger }}>
            {typeState.error.message}
          </AppText>
        )}
      </View>

      <View style={styles.row}>
        <ReadOnlyField label="Country" icon={Globe} value={`${COUNTRY_NAMES[country] ?? country} (${country})`} />
        <ReadOnlyField label="Currency" icon={Banknote} value={`${currency} · ${CURRENCY_NAMES[currency] ?? currency}`} />
      </View>

      <View style={styles.group}>
        <View style={styles.sectionLabel}>
          <AppText variant="heading">Contact details</AppText>
          <AppText variant="caption" tone="secondary">
            Optional — appears on receipts later.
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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -Spacing.xs - 1,
    rowGap: Spacing.sm + 2,
  },
  gridItem: {
    width: "50%",
    paddingHorizontal: Spacing.xs + 1,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
});
