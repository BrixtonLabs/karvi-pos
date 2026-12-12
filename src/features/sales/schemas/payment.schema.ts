import { z } from "zod";

import { MAX_SALE_PAYMENTS, SALE_PAYMENT_METHODS, WALLETS, type SalePaymentInput } from "@/domain/payment";
import { formatMoney, parseMoney } from "@/lib/money";

const paymentLineSchema = z.object({
  method: z.enum(SALE_PAYMENT_METHODS),
  wallet: z.enum(WALLETS),
  bankId: z.string(),
  amount: z.string().trim(),
});

export function paymentFormSchema(currency: string, total: number, hasCustomer = false) {
  return z
    .object({
      split: z.boolean(),
      lines: z.array(paymentLineSchema).min(1).max(MAX_SALE_PAYMENTS),
    })
    .superRefine((values, ctx) => {
      let paid = 0;
      let amountsValid = true;
      let creditLines = 0;
      values.lines.forEach((line, index) => {
        if (line.method === "credit") {
          creditLines += 1;
          if (!hasCustomer) ctx.addIssue({ code: "custom", path: ["lines", index, "method"], message: "Choose a customer to sell on udharo" });
          else if (creditLines > 1) ctx.addIssue({ code: "custom", path: ["lines", index, "method"], message: "Add udharo only once" });
        }
        if (line.method === "bank_transfer" && line.bankId === "") {
          ctx.addIssue({ code: "custom", path: ["lines", index, "bankId"], message: "Choose the bank it was paid into" });
        }
        if (!values.split) return;
        const amount = line.amount === "" ? null : parseMoney(line.amount, currency);
        let message: string | null = null;
        if (line.amount === "") message = "Enter an amount";
        else if (amount === null) message = "Enter a valid amount, like 500";
        else if (amount === 0) message = "Enter an amount above zero";
        if (message) {
          amountsValid = false;
          ctx.addIssue({ code: "custom", path: ["lines", index, "amount"], message });
        } else {
          paid += amount ?? 0;
        }
      });
      if (values.split && amountsValid && paid !== total) {
        ctx.addIssue({
          code: "custom",
          path: ["lines"],
          message: `The payments add up to ${formatMoney(paid, currency)}, but the total is ${formatMoney(total, currency)}.`,
        });
      }
    })
    .transform((values): SalePaymentInput[] =>
      values.lines.map((line) => ({
        method: line.method,
        wallet: line.method === "wallet" ? line.wallet : null,
        bankId: line.method === "bank_transfer" ? line.bankId : null,
        amount: values.split ? parseMoney(line.amount, currency) : null,
      })),
    );
}

export type PaymentFormInput = z.input<ReturnType<typeof paymentFormSchema>>;
export type PaymentLineInput = PaymentFormInput["lines"][number];

export function newPaymentLine(overrides: Partial<PaymentLineInput> = {}): PaymentLineInput {
  return { method: "cash", wallet: WALLETS[0], bankId: "", amount: "", ...overrides };
}

export const NEW_PAYMENT_FORM: PaymentFormInput = { split: false, lines: [newPaymentLine()] };

export function paidSoFar(lines: readonly PaymentLineInput[], currency: string): number {
  return lines.reduce((sum, line) => sum + (line.amount.trim() === "" ? 0 : (parseMoney(line.amount, currency) ?? 0)), 0);
}
