import { z } from "zod";

import { CREDIT_NOTE_MAX } from "@/domain/credit";
import { PAYMENT_METHODS, WALLETS } from "@/domain/payment";
import { daysBetween, dateKey } from "@/lib/date";
import { formatMoney, toMoneyInput } from "@/lib/money";
import { moneyText } from "@/lib/money-schema";
import { optionalText } from "@/lib/validation";

export const OLDEST_PAYMENT_DAYS = 365;

export function creditPaymentSchema(currency: string, balance: number, today = dateKey(new Date())) {
  return z
    .object({
      amount: moneyText(currency, { required: true, allowZero: false }),
      method: z.enum(PAYMENT_METHODS),
      wallet: z.enum(WALLETS),
      bankId: z.string(),
      paidOn: z.string(),
      note: optionalText(CREDIT_NOTE_MAX, "Note"),
    })
    .superRefine((values, ctx) => {
      if (values.amount > balance) {
        ctx.addIssue({ code: "custom", path: ["amount"], message: `They owe ${formatMoney(balance, currency)}. Enter that or less.` });
      }
      if (values.method === "bank_transfer" && values.bankId === "") {
        ctx.addIssue({ code: "custom", path: ["bankId"], message: "Choose the bank it was paid into" });
      }
      const age = daysBetween(values.paidOn, today);
      if (Number.isNaN(age)) ctx.addIssue({ code: "custom", path: ["paidOn"], message: "Choose the date it was paid" });
      else if (age < 0) ctx.addIssue({ code: "custom", path: ["paidOn"], message: "The date can't be in the future" });
      else if (age > OLDEST_PAYMENT_DAYS) ctx.addIssue({ code: "custom", path: ["paidOn"], message: "Choose a date within the last year" });
    })
    .transform((values) => ({
      amount: values.amount,
      method: values.method,
      wallet: values.method === "wallet" ? values.wallet : null,
      bankId: values.method === "bank_transfer" ? values.bankId : null,
      paidOn: values.paidOn,
      note: values.note === "" ? null : values.note,
    }));
}

export type CreditPaymentInput = z.input<ReturnType<typeof creditPaymentSchema>>;
export type CreditPaymentValues = z.output<ReturnType<typeof creditPaymentSchema>>;

export function newCreditPayment(balance: number, currency: string, today = dateKey(new Date())): CreditPaymentInput {
  return { amount: balance > 0 ? toMoneyInput(balance, currency) : "", method: "cash", wallet: WALLETS[0], bankId: "", paidOn: today, note: "" };
}
