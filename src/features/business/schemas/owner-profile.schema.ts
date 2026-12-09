import { z } from "zod";

import type { Owner, OwnerUpdate } from "@/domain/owner";
import { optionalEmail, optionalPhone } from "@/lib/validation";

import { personNameField } from "./business-fields";

export const ownerProfileSchema = z.object({
  name: personNameField,
  phone: optionalPhone,
  email: optionalEmail,
});

export type OwnerProfileInput = z.input<typeof ownerProfileSchema>;
export type OwnerProfileValues = z.output<typeof ownerProfileSchema>;

export const EMPTY_OWNER_PROFILE: OwnerProfileInput = { name: "", phone: "", email: "" };

export function toOwnerProfileInput(owner: Owner | null): OwnerProfileInput {
  if (!owner) return EMPTY_OWNER_PROFILE;
  return { name: owner.name ?? "", phone: owner.phone ?? "", email: owner.email ?? "" };
}

export function toOwnerUpdate(values: OwnerProfileValues): OwnerUpdate {
  return { name: values.name, phone: values.phone, email: values.email };
}
