import { createBalanceAdjustment, getAdjustmentTotalsByAccount, getBalanceAdjustments } from "@/database/repositories/balance.repository";
import { getBankById, getBanksByBusiness } from "@/database/repositories/bank.repository";
import { getSaleTotalsByAccount } from "@/database/repositories/sale.repository";
import type { Database } from "@/database/types/database.types";
import { emptyToNull } from "@/database/utils";
import {
  NO_PAYMENT_TOTALS,
  type AccountTotal,
  type BalanceAccount,
  type BalanceAdjustment,
  type Balances,
  type PaymentTotals,
} from "@/domain/payment";
import { MAX_MINOR_AMOUNT } from "@/lib/money";

import { balanceAdjustmentSchema, type BalanceAdjustmentInput } from "../schemas/balance-adjustment.schema";

export const RECENT_ADJUSTMENTS_LIMIT = 20;

export class BalanceAdjustmentError extends Error {
  constructor(
    message: string,
    readonly field?: "amount" | "note",
  ) {
    super(message);
    this.name = "BalanceAdjustmentError";
  }
}

export async function getBalances(db: Database, businessId: string): Promise<Balances> {
  const [banks, sales, adjustments] = await Promise.all([
    getBanksByBusiness(db, businessId),
    getSaleTotalsByAccount(db, businessId),
    getAdjustmentTotalsByAccount(db, businessId),
  ]);

  const totals = [...sales, ...adjustments];
  const sumWhere = (match: (entry: AccountTotal) => boolean) => totals.filter(match).reduce((sum, entry) => sum + entry.total, 0);

  return {
    cash: sumWhere((entry) => entry.method === "cash"),
    online: sumWhere((entry) => entry.method === "online"),
    banks: banks
      .map((bank) => ({ bank, balance: sumWhere((entry) => entry.method === "bank_transfer" && entry.bankId === bank.id) }))
      .filter((entry) => entry.bank.isActive || entry.balance !== 0),
  };
}

export async function summarizePayments(db: Database, businessId: string, range: { from: string; to: string }): Promise<PaymentTotals> {
  const totals = { ...NO_PAYMENT_TOTALS };
  for (const entry of await getSaleTotalsByAccount(db, businessId, range)) totals[entry.method] += entry.total;
  return totals;
}

export function listBalanceAdjustments(db: Database, businessId: string, limit = RECENT_ADJUSTMENTS_LIMIT): Promise<BalanceAdjustment[]> {
  return getBalanceAdjustments(db, businessId, limit);
}

export async function adjustBalance(
  db: Database,
  businessId: string,
  currency: string,
  account: BalanceAccount,
  input: BalanceAdjustmentInput,
): Promise<BalanceAdjustment> {
  const parsed = balanceAdjustmentSchema(currency).safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0] === "note" ? "note" : "amount";
    throw new BalanceAdjustmentError(issue?.message ?? "Enter a valid amount.", field);
  }
  const { direction, amount, note } = parsed.data;
  if (amount <= 0 || amount > MAX_MINOR_AMOUNT) throw new BalanceAdjustmentError("Enter a valid amount, like 500", "amount");

  return db.transaction(async (tx) => {
    let bankId: string | null = null;
    if (account.method === "bank_transfer") {
      const bank = await getBankById(tx, businessId, account.bankId);
      if (!bank) throw new BalanceAdjustmentError("This bank no longer exists.");
      bankId = bank.id;
    }
    return createBalanceAdjustment(tx, {
      businessId,
      method: account.method,
      bankId,
      amount: direction === "add" ? amount : -amount,
      note: emptyToNull(note),
    });
  });
}
