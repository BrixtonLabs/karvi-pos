import { createBank, findBankAccount, getBankById, getBanksByBusiness, setBankActive, updateBank } from "@/database/repositories/bank.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import { emptyToNull } from "@/database/utils";
import type { Bank } from "@/domain/payment";

import { bankFormSchema, type BankFormInput } from "../schemas/bank.schema";
import { writeOpeningBalance } from "./balance.service";

export class BankNameTakenError extends Error {
  constructor(readonly existing: Bank) {
    const account = existing.accountNumber ? `${existing.name} account ${existing.accountNumber}` : `${existing.name} without an account number`;
    super(existing.isActive ? `You already have ${account}.` : `${account} is archived. Restore it instead of adding it again.`);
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

async function checkUnique(db: SqlExecutor, businessId: string, name: string, accountNumber: string | null, id?: string) {
  const existing = await findBankAccount(db, businessId, name, accountNumber);
  if (existing && existing.id !== id) throw new BankNameTakenError(existing);
}

export async function addBank(db: Database, businessId: string, currency: string, input: BankFormInput): Promise<Bank> {
  const values = bankFormSchema(currency).parse(input);
  const accountNumber = emptyToNull(values.accountNumber);
  return db.transaction(async (tx) => {
    await checkUnique(tx, businessId, values.name, accountNumber);
    const bank = await createBank(tx, { businessId, name: values.name, accountNumber });
    await writeOpeningBalance(tx, businessId, { method: "bank_transfer", bankId: bank.id }, values.openingBalance);
    return bank;
  });
}

export async function editBank(db: Database, businessId: string, currency: string, id: string, input: BankFormInput): Promise<Bank> {
  const values = bankFormSchema(currency).parse(input);
  const accountNumber = emptyToNull(values.accountNumber);
  return db.transaction(async (tx) => {
    if (!(await getBankById(tx, businessId, id))) throw new BankNotFoundError();
    await checkUnique(tx, businessId, values.name, accountNumber, id);
    const updated = await updateBank(tx, businessId, id, { name: values.name, accountNumber });
    if (!updated) throw new BankNotFoundError();
    await writeOpeningBalance(tx, businessId, { method: "bank_transfer", bankId: id }, values.openingBalance);
    return updated;
  });
}

export async function setBankArchived(db: Database, businessId: string, id: string, archived: boolean): Promise<Bank> {
  const updated = await setBankActive(db, businessId, id, !archived);
  if (!updated) throw new BankNotFoundError();
  return updated;
}
