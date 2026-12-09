import type { ComponentProps } from "react";
import { useController, useFormContext, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { TextField } from "@/components/ui";

type FormTextFieldProps<T extends FieldValues> = Omit<
  ComponentProps<typeof TextField>,
  "value" | "onChangeText" | "onBlur" | "error" | "ref"
> & {
  name: FieldPathByValue<T, string>;
  nextField?: FieldPathByValue<T, string>;
};

export function FormTextField<T extends FieldValues = FieldValues>({ name, nextField, ...props }: FormTextFieldProps<T>) {
  const { control, setFocus } = useFormContext<T>();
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
