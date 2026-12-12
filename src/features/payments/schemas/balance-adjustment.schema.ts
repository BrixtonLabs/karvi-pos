import { z } from "zod";

import { BALANCE_ACTIONS, BALANCE_NOTE_MAX } from "@/domain/payment";
import { moneyText } from "@/lib/money-schema";
import { optionalText } from "@/lib/validation";

export function balanceAdjustmentSchema(currency: string) {
  return z
    .object({
      action: z.enum(BALANCE_ACTIONS, { error: "Choose what to change" }),
      amount: moneyText(currency, { required: true, allowZero: true }),
      note: optionalText(BALANCE_NOTE_MAX, "Note"),
    })
    .superRefine((values, ctx) => {
      if (values.action !== "opening" && values.amount === 0) {
        ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter an amount above zero" });
      }
    });
}

export type BalanceAdjustmentInput = z.input<ReturnType<typeof balanceAdjustmentSchema>>;
export type BalanceAdjustmentValues = z.output<ReturnType<typeof balanceAdjustmentSchema>>;

export const NEW_BALANCE_ADJUSTMENT: BalanceAdjustmentInput = { action: "add", amount: "", note: "" };
