import { z } from "zod";

import { EXPENSE_NOTE_MAX, OLDEST_EXPENSE_DAYS, type Expense } from "@/domain/expense";
import { PAYMENT_METHODS, WALLETS } from "@/domain/payment";
import { dateKey, daysBetween } from "@/lib/date";
import { toMoneyInput } from "@/lib/money";
import { moneyText } from "@/lib/money-schema";
import { optionalText } from "@/lib/validation";

export function expenseFormSchema(currency: string, today = dateKey(new Date())) {
  return z
    .object({
      categoryId: z.string(),
      amount: moneyText(currency, { required: true, allowZero: false }),
      method: z.enum(PAYMENT_METHODS),
      wallet: z.enum(WALLETS),
      bankId: z.string(),
      spentOn: z.string(),
      note: optionalText(EXPENSE_NOTE_MAX, "Note"),
    })
    .superRefine((values, ctx) => {
      if (values.categoryId === "") ctx.addIssue({ code: "custom", path: ["categoryId"], message: "Choose a category" });
      if (values.method === "bank_transfer" && values.bankId === "") {
        ctx.addIssue({ code: "custom", path: ["bankId"], message: "Choose the bank it was paid from" });
      }
      const age = daysBetween(values.spentOn, today);
      if (Number.isNaN(age)) ctx.addIssue({ code: "custom", path: ["spentOn"], message: "Choose the date" });
      else if (age < 0) ctx.addIssue({ code: "custom", path: ["spentOn"], message: "The date can't be in the future" });
      else if (age > OLDEST_EXPENSE_DAYS) ctx.addIssue({ code: "custom", path: ["spentOn"], message: "Choose a date within the last year" });
    })
    .transform((values) => ({
      categoryId: values.categoryId,
      amount: values.amount,
      method: values.method,
      wallet: values.method === "wallet" ? values.wallet : null,
      bankId: values.method === "bank_transfer" ? values.bankId : null,
      spentOn: values.spentOn,
      note: values.note === "" ? null : values.note,
    }));
}

export type ExpenseFormInput = z.input<ReturnType<typeof expenseFormSchema>>;
export type ExpenseFormValues = z.output<ReturnType<typeof expenseFormSchema>>;

export function newExpenseForm(today = dateKey(new Date()), categoryId = ""): ExpenseFormInput {
  return { categoryId, amount: "", method: "cash", wallet: WALLETS[0], bankId: "", spentOn: today, note: "" };
}

export function toExpenseFormInput(expense: Expense, currency: string): ExpenseFormInput {
  return {
    categoryId: expense.categoryId,
    amount: toMoneyInput(expense.amount, currency),
    method: expense.method,
    wallet: expense.wallet ?? WALLETS[0],
    bankId: expense.bankId ?? "",
    spentOn: dateKey(new Date(expense.spentAt)),
    note: expense.note ?? "",
  };
}
