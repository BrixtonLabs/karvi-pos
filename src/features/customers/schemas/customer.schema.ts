import { z } from "zod";

import {
  CUSTOMER_ADDRESS_MAX,
  CUSTOMER_NAME_MAX,
  CUSTOMER_NOTE_MAX,
  CUSTOMER_PHONE_MAX,
  isValidPhone,
  normalizePhone,
  type Customer,
} from "@/domain/customer";
import { optionalText } from "@/lib/validation";

export const customerFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the customer's name").max(CUSTOMER_NAME_MAX, `Keep the name under ${CUSTOMER_NAME_MAX} characters`),
  phone: z
    .string()
    .trim()
    .min(1, "Enter a phone number")
    .max(CUSTOMER_PHONE_MAX, "Enter a valid phone number, like 9841234567")
    .transform(normalizePhone)
    .refine(isValidPhone, "Enter a valid phone number, like 9841234567"),
  address: optionalText(CUSTOMER_ADDRESS_MAX, "Address").transform((value) => value || null),
  note: optionalText(CUSTOMER_NOTE_MAX, "Note").transform((value) => value || null),
});

export type CustomerFormInput = z.input<typeof customerFormSchema>;
export type CustomerFormValues = z.output<typeof customerFormSchema>;

export const NEW_CUSTOMER: CustomerFormInput = { name: "", phone: "", address: "", note: "" };

export function toCustomerFormInput(customer: Customer): CustomerFormInput {
  return { name: customer.name, phone: customer.phone, address: customer.address ?? "", note: customer.note ?? "" };
}
