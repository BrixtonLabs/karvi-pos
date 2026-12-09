import type { ComponentProps } from "react";
import { useController, useFormContext, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { SwitchRow } from "@/components/ui";

type FormSwitchRowProps<T extends FieldValues> = Omit<ComponentProps<typeof SwitchRow>, "value" | "onValueChange"> & {
  name: FieldPathByValue<T, boolean>;
};

export function FormSwitchRow<T extends FieldValues = FieldValues>({ name, ...props }: FormSwitchRowProps<T>) {
  const { control } = useFormContext<T>();
  const { field } = useController({ control, name });
  return <SwitchRow {...props} value={field.value} onValueChange={field.onChange} />;
}
