import { z } from "zod";

import { CATEGORY_COLORS, CATEGORY_DESCRIPTION_MAX, CATEGORY_NAME_MAX } from "@/domain/category";

import { CATEGORY_ICON_NAMES, DEFAULT_CATEGORY_ICON } from "../category-icon-names";

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a category name")
    .max(CATEGORY_NAME_MAX, `Name must be ${CATEGORY_NAME_MAX} characters or fewer`),
  description: z.string().trim().max(CATEGORY_DESCRIPTION_MAX, `Description must be ${CATEGORY_DESCRIPTION_MAX} characters or fewer`),
  icon: z.enum(CATEGORY_ICON_NAMES, { error: "Choose an icon" }),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a color"),
});

export type CategoryFormInput = z.input<typeof categoryFormSchema>;
export type CategoryFormValues = z.output<typeof categoryFormSchema>;

export const NEW_CATEGORY_DEFAULTS: CategoryFormInput = {
  name: "",
  description: "",
  icon: DEFAULT_CATEGORY_ICON,
  color: CATEGORY_COLORS.orange,
};
