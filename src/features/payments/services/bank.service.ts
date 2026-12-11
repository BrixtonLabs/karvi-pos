import { createBank, findBankByName, getBankById, getBanksByBusiness, setBankActive, updateBank } from "@/database/repositories/bank.repository";
import type { Database } from "@/database/types/database.types";
import { emptyToNull } from "@/database/utils";
import type { Bank } from "@/domain/payment";

import { bankFormSchema, type BankFormInput } from "../schemas/bank.schema";

export class BankNameTakenError extends Error {
  constructor(readonly existing: Bank) {
    super(
      existing.isActive
        ? `You already have a bank named "${existing.name}".`
        : `"${existing.name}" is archived. Restore it instead of adding it again.`,
    );
    this.name = "BankNameTakenError";
  }
}

export class BankNotFoundError extends Error {
  constructor() {
    super("This bank no longer exists.");
    this.name = "BankNotFoundError";
  }
}

export function listBanks(db: Database, businessId: string): Promise<Bank[]> {
  return getBanksByBusiness(db, businessId);
}

export async function addBank(db: Database, businessId: string, input: BankFormInput): Promise<Bank> {
  const values = bankFormSchema.parse(input);
  return db.transaction(async (tx) => {
    const existing = await findBankByName(tx, businessId, values.name);
    if (existing) throw new BankNameTakenError(existing);
    return createBank(tx, { businessId, name: values.name, accountNumber: emptyToNull(values.accountNumber) });
  });
}

export async function editBank(db: Database, businessId: string, id: string, input: BankFormInput): Promise<Bank> {
  const values = bankFormSchema.parse(input);
  return db.transaction(async (tx) => {
    if (!(await getBankById(tx, businessId, id))) throw new BankNotFoundError();
    const existing = await findBankByName(tx, businessId, values.name);
    if (existing && existing.id !== id) throw new BankNameTakenError(existing);
    const updated = await updateBank(tx, businessId, id, { name: values.name, accountNumber: emptyToNull(values.accountNumber) });
    if (!updated) throw new BankNotFoundError();
    return updated;
  });
}

export async function setBankArchived(db: Database, businessId: string, id: string, archived: boolean): Promise<Bank> {
  const updated = await setBankActive(db, businessId, id, !archived);
  if (!updated) throw new BankNotFoundError();
  return updated;
}
