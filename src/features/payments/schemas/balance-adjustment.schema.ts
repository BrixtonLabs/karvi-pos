import { z } from "zod";

import { BALANCE_DIRECTIONS, BALANCE_NOTE_MAX } from "@/domain/payment";
import { parseMoney } from "@/lib/money";
import { optionalText } from "@/lib/validation";

export function balanceAdjustmentSchema(currency: string) {
  return z.object({
    direction: z.enum(BALANCE_DIRECTIONS, { error: "Choose whether to add or take out money" }),
    amount: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (value === "") {
          ctx.addIssue({ code: "custom", message: "Enter an amount" });
          return;
        }
        const amount = parseMoney(value, currency);
        if (amount === null) ctx.addIssue({ code: "custom", message: "Enter a valid amount, like 500" });
        else if (amount === 0) ctx.addIssue({ code: "custom", message: "Enter an amount above zero" });
      })
      .transform((value) => parseMoney(value, currency) ?? 0),
    note: optionalText(BALANCE_NOTE_MAX, "Note"),
  });
}

export type BalanceAdjustmentInput = z.input<ReturnType<typeof balanceAdjustmentSchema>>;
export type BalanceAdjustmentValues = z.output<ReturnType<typeof balanceAdjustmentSchema>>;

export const NEW_BALANCE_ADJUSTMENT: BalanceAdjustmentInput = { direction: "add", amount: "", note: "" };
