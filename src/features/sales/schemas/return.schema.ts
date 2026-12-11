import { z } from "zod";

import { PAYMENT_METHODS, WALLETS, type PaymentMethod, type Wallet } from "@/domain/payment";
import { RETURN_NOTE_MAX } from "@/domain/sale-return";

import type { ReturnItemsInput } from "../services/sale-return.service";

export const returnFormSchema = z
  .object({
    quantities: z.record(z.string(), z.number().int().nonnegative()),
    method: z.enum(PAYMENT_METHODS),
    wallet: z.enum(WALLETS),
    bankId: z.string(),
    note: z.string().trim().max(RETURN_NOTE_MAX, `Keep the note under ${RETURN_NOTE_MAX} characters`),
  })
  .superRefine((values, ctx) => {
    if (!Object.values(values.quantities).some((quantity) => quantity > 0)) {
      ctx.addIssue({ code: "custom", path: ["quantities"], message: "Choose at least one item to return" });
    }
    if (values.method === "bank_transfer" && values.bankId === "") {
      ctx.addIssue({ code: "custom", path: ["bankId"], message: "Choose the bank the refund was sent from" });
    }
  })
  .transform(
    (values): ReturnItemsInput => ({
      lines: Object.entries(values.quantities)
        .filter(([, quantity]) => quantity > 0)
        .map(([saleItemId, quantity]) => ({ saleItemId, quantity })),
      refund: {
        method: values.method,
        wallet: values.method === "wallet" ? values.wallet : null,
        bankId: values.method === "bank_transfer" ? values.bankId : null,
      },
      note: values.note === "" ? null : values.note,
    }),
  );

export type ReturnFormInput = z.input<typeof returnFormSchema>;

export function newReturnForm(refund: { method: PaymentMethod; wallet: Wallet | null; bankId: string | null }): ReturnFormInput {
  return {
    quantities: {},
    method: refund.method,
    wallet: refund.wallet ?? "esewa",
    bankId: refund.bankId ?? "",
    note: "",
  };
}
