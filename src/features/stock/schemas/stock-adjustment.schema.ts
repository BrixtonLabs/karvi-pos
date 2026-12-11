import { z } from "zod";

import { ADJUSTMENT_REASONS, STOCK_DIRECTIONS, STOCK_NOTE_MAX, STOCK_REASONS } from "@/domain/stock";
import { parseQuantity } from "@/lib/quantity";
import { optionalText } from "@/lib/validation";

export const stockAdjustmentSchema = z
  .object({
    direction: z.enum(STOCK_DIRECTIONS, { error: "Choose whether to add or remove stock" }),
    quantity: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (value === "") {
          ctx.addIssue({ code: "custom", message: "Enter a quantity" });
          return;
        }
        const quantity = parseQuantity(value);
        if (quantity === null) ctx.addIssue({ code: "custom", message: "Enter a valid quantity, like 12 or 2.5" });
        else if (quantity === 0) ctx.addIssue({ code: "custom", message: "Enter a quantity above zero" });
      })
      .transform((value) => parseQuantity(value) ?? 0),
    reason: z.enum(STOCK_REASONS, { error: "Choose a reason" }),
    note: optionalText(STOCK_NOTE_MAX, "Note"),
  })
  .superRefine((values, ctx) => {
    if (!(ADJUSTMENT_REASONS[values.direction] as readonly string[]).includes(values.reason)) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Choose a reason" });
    }
  });

export type StockAdjustmentInput = z.input<typeof stockAdjustmentSchema>;
export type StockAdjustmentValues = z.output<typeof stockAdjustmentSchema>;

export const NEW_STOCK_ADJUSTMENT: StockAdjustmentInput = {
  direction: "add",
  quantity: "",
  reason: "received",
  note: "",
};
