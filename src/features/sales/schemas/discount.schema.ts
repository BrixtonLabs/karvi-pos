import { z } from "zod";

import { discountAmount, DISCOUNT_TYPES, parseDiscount, toDiscountInput, type Discount } from "@/lib/discount";
import { formatMoney } from "@/lib/money";

export function discountSchema(currency: string, base: number) {
  return z
    .object({
      type: z.enum(DISCOUNT_TYPES),
      value: z.string().trim(),
    })
    .superRefine((values, ctx) => {
      const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["value"], message });
      if (values.value === "") return issue("Enter a discount");

      const discount = parseDiscount(values.type, values.value, currency);
      if (!discount) {
        return issue(values.type === "percent" ? "Enter a percentage between 0 and 100, like 10 or 12.5" : "Enter an amount above zero, like 50");
      }
      if (discountAmount(base, discount) === null) issue(`The discount can't be more than ${formatMoney(base, currency)}`);
    })
    .transform((values): Discount => parseDiscount(values.type, values.value, currency) ?? { type: values.type, value: 0 });
}

export type DiscountInput = z.input<ReturnType<typeof discountSchema>>;

export function toDiscountFormInput(discount: Discount | null, currency: string): DiscountInput {
  return discount ? { type: discount.type, value: toDiscountInput(discount, currency) } : { type: "amount", value: "" };
}
