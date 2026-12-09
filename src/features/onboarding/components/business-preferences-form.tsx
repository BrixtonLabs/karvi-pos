import Bell from "lucide-react-native/icons/bell";
import Boxes from "lucide-react-native/icons/boxes";
import Clock from "lucide-react-native/icons/clock";
import Percent from "lucide-react-native/icons/percent";
import Receipt from "lucide-react-native/icons/receipt";
import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { useController, useFormContext, useWatch, type FieldPathByValue } from "react-hook-form";

import { Card, SwitchRow } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import type { OnboardingFormInput } from "../schemas/onboarding.schema";

import { FormTextField } from "./form-text-field";
import { ReadOnlyField } from "./read-only-field";

type BooleanField = FieldPathByValue<OnboardingFormInput, boolean>;

function FormSwitchRow({ name, ...props }: Omit<ComponentProps<typeof SwitchRow>, "value" | "onValueChange"> & { name: BooleanField }) {
  const { control } = useFormContext<OnboardingFormInput>();
  const { field } = useController({ control, name });
  return <SwitchRow {...props} value={field.value} onValueChange={field.onChange} />;
}

export function BusinessPreferencesForm() {
  const colors = useThemeColors();
  const { control } = useFormContext<OnboardingFormInput>();
  const [taxEnabled, timezone] = useWatch({ control, name: ["taxEnabled", "timezone"] });

  return (
    <View style={styles.form}>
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

      <ReadOnlyField label="Timezone" icon={Clock} value={timezone} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.xxl,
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
