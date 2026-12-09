import type { ComponentProps } from "react";
import { useController, useFormContext, type FieldPathByValue } from "react-hook-form";

import { TextField } from "@/components/ui";

import type { OnboardingFormInput } from "../schemas/onboarding.schema";

type StringField = FieldPathByValue<OnboardingFormInput, string>;

type FormTextFieldProps = Omit<ComponentProps<typeof TextField>, "value" | "onChangeText" | "onBlur" | "error" | "ref"> & {
  name: StringField;
  /** Field to focus when the keyboard's "next" key is pressed. */
  nextField?: StringField;
};

/** TextField bound to the onboarding form; shows the field's validation error inline. */
export function FormTextField({ name, nextField, ...props }: FormTextFieldProps) {
  const { control, setFocus } = useFormContext<OnboardingFormInput>();
  const {
    field: { ref, value, onChange, onBlur },
    fieldState: { error },
  } = useController({ control, name });

  return (
    <TextField
      ref={ref}
      value={value}
      onChangeText={onChange}
      onBlur={onBlur}
      error={error?.message}
      returnKeyType={nextField ? "next" : "done"}
      submitBehavior={nextField ? "submit" : "blurAndSubmit"}
      onSubmitEditing={nextField ? () => setFocus(nextField) : undefined}
      {...props}
    />
  );
}
