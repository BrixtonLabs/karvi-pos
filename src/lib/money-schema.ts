import { z } from "zod";

import { parseMoney } from "./money";

export function moneyText(currency: string, options: { required: boolean; allowZero: boolean }) {
  return z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value === "") {
        if (options.required) ctx.addIssue({ code: "custom", message: "Enter an amount" });
        return;
      }
      const amount = parseMoney(value, currency);
      if (amount === null) ctx.addIssue({ code: "custom", message: "Enter a valid amount, like 500" });
      else if (amount === 0 && !options.allowZero) ctx.addIssue({ code: "custom", message: "Enter an amount above zero" });
    })
    .transform((value) => (value === "" ? 0 : (parseMoney(value, currency) ?? 0)));
}
