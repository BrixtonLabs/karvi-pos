import { z } from "zod";

import { CATEGORY_COLORS } from "@/domain/category";
import { EXPENSE_CATEGORY_NAME_MAX, type ExpenseCategory } from "@/domain/expense";
import { CATEGORY_ICON_NAMES } from "@/features/categories/category-icon-names";

export const expenseCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a category name")
    .max(EXPENSE_CATEGORY_NAME_MAX, `Name must be ${EXPENSE_CATEGORY_NAME_MAX} characters or fewer`),
  icon: z.enum(CATEGORY_ICON_NAMES, { error: "Choose an icon" }),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a color"),
});

export type ExpenseCategoryInput = z.input<typeof expenseCategorySchema>;
export type ExpenseCategoryValues = z.output<typeof expenseCategorySchema>;

export const NEW_EXPENSE_CATEGORY: ExpenseCategoryInput = { name: "", icon: "tag", color: CATEGORY_COLORS.red };

export function toExpenseCategoryInput(category: ExpenseCategory): ExpenseCategoryInput {
  const icon = (CATEGORY_ICON_NAMES as readonly string[]).includes(category.icon ?? "") ? (category.icon as ExpenseCategoryInput["icon"]) : "tag";
  return { name: category.name, icon, color: category.color ?? CATEGORY_COLORS.red };
}
