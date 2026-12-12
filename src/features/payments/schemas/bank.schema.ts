import { z } from "zod";

import { BANK_ACCOUNT_MAX, BANK_NAME_MAX, type Bank } from "@/domain/payment";
import { isListedBank } from "@/domain/nepal-banks";
import { toMoneyInput } from "@/lib/money";
import { moneyText } from "@/lib/money-schema";
import { optionalText } from "@/lib/validation";

export const OTHER_BANK = "other";

export function bankFormSchema(currency: string) {
  return z
    .object({
      bank: z.string().trim(),
      otherName: z.string().trim().max(BANK_NAME_MAX, `Bank name must be ${BANK_NAME_MAX} characters or fewer`),
      accountNumber: optionalText(BANK_ACCOUNT_MAX, "Account number"),
      openingBalance: moneyText(currency, { required: false, allowZero: true }),
    })
    .superRefine((values, ctx) => {
      if (values.bank === "") ctx.addIssue({ code: "custom", path: ["bank"], message: "Choose a bank" });
      else if (values.bank === OTHER_BANK && values.otherName === "") ctx.addIssue({ code: "custom", path: ["otherName"], message: "Enter the bank name" });
    })
    .transform((values) => ({
      name: values.bank === OTHER_BANK ? values.otherName : values.bank,
      accountNumber: values.accountNumber,
      openingBalance: values.openingBalance,
    }));
}

export type BankFormInput = z.input<ReturnType<typeof bankFormSchema>>;
export type BankFormValues = z.output<ReturnType<typeof bankFormSchema>>;

export const NEW_BANK: BankFormInput = { bank: "", otherName: "", accountNumber: "", openingBalance: "" };

export function toBankFormInput(bank: Bank, openingBalance: number, currency: string): BankFormInput {
  const listed = isListedBank(bank.name);
  return {
    bank: listed ? bank.name : OTHER_BANK,
    otherName: listed ? "" : bank.name,
    accountNumber: bank.accountNumber ?? "",
    openingBalance: openingBalance > 0 ? toMoneyInput(openingBalance, currency) : "",
  };
}
