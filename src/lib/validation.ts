import { z } from "zod";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s-]+$/;

export function optionalText(max: number, label: string) {
  return z.string().trim().max(max, `${label} must be ${max} characters or fewer`);
}

export const optionalPhone = z
  .string()
  .trim()
  .refine((value) => {
    if (value === "") return true;
    const digits = value.replace(/\D/g, "").length;
    return PHONE_PATTERN.test(value) && digits >= 7 && digits <= 15;
  }, "Enter a valid phone number");

export const optionalEmail = z
  .string()
  .trim()
  .max(254, "Email is too long")
  .refine((value) => value === "" || EMAIL_PATTERN.test(value), "Enter a valid email address");
