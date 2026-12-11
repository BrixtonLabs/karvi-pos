import { z } from "zod";

import { BANK_ACCOUNT_MAX, BANK_NAME_MAX, type Bank } from "@/domain/payment";
import { optionalText } from "@/lib/validation";

export const bankFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the bank name").max(BANK_NAME_MAX, `Bank name must be ${BANK_NAME_MAX} characters or fewer`),
  accountNumber: optionalText(BANK_ACCOUNT_MAX, "Account number"),
});

export type BankFormInput = z.input<typeof bankFormSchema>;
export type BankFormValues = z.output<typeof bankFormSchema>;

export const NEW_BANK: BankFormInput = { name: "", accountNumber: "" };

export function toBankFormInput(bank: Bank): BankFormInput {
  return { name: bank.name, accountNumber: bank.accountNumber ?? "" };
}
