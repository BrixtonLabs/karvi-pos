import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import Banknote from "lucide-react-native/icons/banknote";
import Bell from "lucide-react-native/icons/bell";
import Boxes from "lucide-react-native/icons/boxes";
import Clock from "lucide-react-native/icons/clock";
import Globe from "lucide-react-native/icons/globe";
import Mail from "lucide-react-native/icons/mail";
import MapPin from "lucide-react-native/icons/map-pin";
import Percent from "lucide-react-native/icons/percent";
import Phone from "lucide-react-native/icons/phone";
import Receipt from "lucide-react-native/icons/receipt";
import Store from "lucide-react-native/icons/store";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormSwitchRow as BaseSwitchRow, FormTextField as BaseTextField, ReadOnlyField } from "@/components/form";
import { Card } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Business } from "@/domain/business";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";

import { BusinessTypeField } from "../components/business-type-field";
import { EditSection, EditSheet } from "../components/edit-sheet";
import { BUSINESS_NAME_MAX } from "../schemas/business-fields";
import {
  businessProfileSchema,
  toBusinessProfileInput,
  type BusinessProfileInput,
  type BusinessProfileValues,
} from "../schemas/business-profile.schema";

const FormTextField = BaseTextField<BusinessProfileInput>;
const FormSwitchRow = BaseSwitchRow<BusinessProfileInput>;

const SAVE_ERROR = "We couldn't save your business details. Please try again.";

export function BusinessProfileScreen() {
  const business = useAppStore((state) => state.activeBusiness);
  if (!business) return null;
  return <BusinessProfileForm key={business.id} business={business} />;
}

function BusinessProfileForm({ business }: { business: Business }) {
  const router = useRouter();
  const colors = useThemeColors();
  const updateBusinessProfile = useAppStore((state) => state.updateBusinessProfile);

  const methods = useForm<BusinessProfileInput, unknown, BusinessProfileValues>({
    resolver: zodResolver(businessProfileSchema),
    defaultValues: toBusinessProfileInput(business),
    mode: "onTouched",
  });
  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;
  const taxEnabled = useWatch({ control, name: "taxEnabled" });

  const close = () => (router.canGoBack() ? router.back() : router.replace("/more"));

  const save = handleSubmit(async (values) => {
    clearErrors("root");
    try {
      await updateBusinessProfile(values);
      close();
    } catch (error) {
      console.error("[business] Failed to save business profile", error);
      setError("root.save", { message: SAVE_ERROR });
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title="Business profile"
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={isDirty && !isSubmitting}
        error={errors.root?.save?.message}
      >
        <EditSection title="Business details">
          <FormTextField
            name="name"
            nextField="phone"
            label="Business name"
            required
            icon={Store}
            placeholder="e.g. Sharma General Store"
            autoCapitalize="words"
            autoComplete="organization"
            maxLength={BUSINESS_NAME_MAX}
          />
          <BusinessTypeField<BusinessProfileInput>
            name="businessType"
            hint="Changing the type won't change the categories you already have."
          />
          <View style={styles.row}>
            <ReadOnlyField label="Country" icon={Globe} value={business.country} />
            <ReadOnlyField label="Currency" icon={Banknote} value={business.currency} />
          </View>
        </EditSection>

        <EditSection title="Business contact" description="Shown on receipts for this business.">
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
            placeholder="shop@example.com"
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
        </EditSection>

        <EditSection title="Preferences">
          <Card style={styles.card}>
            <FormSwitchRow
              name="stockTrackingEnabled"
              icon={Boxes}
              title="Stock tracking"
              description="Keep count of product quantities as you sell."
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <FormSwitchRow
              name="lowStockAlertEnabled"
              icon={Bell}
              title="Low-stock notifications"
              description="Get alerted when a product is running low."
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <FormSwitchRow name="taxEnabled" icon={Receipt} title="Tax" description="Add tax to your sales and receipts." />
            {taxEnabled && (
              <View style={styles.taxField}>
                <FormTextField
                  name="defaultTaxRate"
                  label="Default tax rate"
                  icon={Percent}
                  suffix="%"
                  placeholder="e.g. 13"
                  keyboardType="decimal-pad"
                  hint="Optional. Between 0 and 100."
                />
              </View>
            )}
          </Card>
          <ReadOnlyField label="Timezone" icon={Clock} value={business.timezone} />
        </EditSection>
      </EditSheet>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  card: {
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40 + Spacing.md,
  },
  taxField: {
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
});
