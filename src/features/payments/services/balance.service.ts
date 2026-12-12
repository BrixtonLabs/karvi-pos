import {
  createBalanceAdjustment,
  deleteOpeningBalance,
  getAdjustmentTotalsByAccount,
  getBalanceAdjustments,
} from "@/database/repositories/balance.repository";
import { getBankById, getBanksByBusiness } from "@/database/repositories/bank.repository";
import { getCreditPaymentTotalsByAccount } from "@/database/repositories/credit.repository";
import { getExpenseTotalsByAccount } from "@/database/repositories/expense.repository";
import { getRefundTotalsByAccount } from "@/database/repositories/sale-return.repository";
import { getCreditSoldTotal, getSaleTotalsByAccount } from "@/database/repositories/sale.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import { emptyToNull } from "@/database/utils";
import {
  sameAccount,
  WALLETS,
  type AccountTotal,
  type BalanceAccount,
  type BalanceAdjustment,
  type Balances,
  type PaymentTotals,
  type Wallet,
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

function sumFor(totals: readonly AccountTotal[], account: BalanceAccount): number {
  return totals.filter((entry) => sameAccount(entry, account)).reduce((sum, entry) => sum + entry.total, 0);
}

function perWallet(totals: readonly AccountTotal[]): Record<Wallet, number> {
  return { esewa: sumFor(totals, { method: "wallet", wallet: "esewa" }), khalti: sumFor(totals, { method: "wallet", wallet: "khalti" }) };
}

export async function getBalances(db: Database, businessId: string): Promise<Balances> {
  const [banks, sales, refunds, repayments, expenses, adjustments, openings] = await Promise.all([
    getBanksByBusiness(db, businessId),
    getSaleTotalsByAccount(db, businessId),
    getRefundTotalsByAccount(db, businessId),
    getCreditPaymentTotalsByAccount(db, businessId),
    getExpenseTotalsByAccount(db, businessId),
    getAdjustmentTotalsByAccount(db, businessId),
    getAdjustmentTotalsByAccount(db, businessId, "opening"),
  ]);
  const totals = [...sales, ...refunds, ...repayments, ...expenses, ...adjustments];

  return {
    cash: sumFor(totals, { method: "cash" }),
    wallets: perWallet(totals),
    banks: banks
      .map((bank) => {
        const account: BalanceAccount = { method: "bank_transfer", bankId: bank.id };
        return { bank, balance: sumFor(totals, account), opening: sumFor(openings, account) };
      })
      .filter((entry) => entry.bank.isActive || entry.balance !== 0),
    openings: { cash: sumFor(openings, { method: "cash" }), wallets: perWallet(openings) },
  };
}

export async function summarizePayments(db: Database, businessId: string, range: { from: string; to: string }): Promise<PaymentTotals> {
  const totals = [...(await getSaleTotalsByAccount(db, businessId, range)), ...(await getRefundTotalsByAccount(db, businessId, range))];
  return {
    cash: sumFor(totals, { method: "cash" }),
    wallets: perWallet(totals),
    bankTransfer: totals.filter((entry) => entry.method === "bank_transfer").reduce((sum, entry) => sum + entry.total, 0),
    credit: await getCreditSoldTotal(db, businessId, range),
  };
}

export function listBalanceAdjustments(db: Database, businessId: string, limit = RECENT_ADJUSTMENTS_LIMIT): Promise<BalanceAdjustment[]> {
  return getBalanceAdjustments(db, businessId, limit);
}

export async function writeOpeningBalance(db: SqlExecutor, businessId: string, account: BalanceAccount, amount: number): Promise<BalanceAdjustment | null> {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > MAX_MINOR_AMOUNT) throw new BalanceAdjustmentError("Enter a valid amount, like 500", "amount");
  await deleteOpeningBalance(db, businessId, account);
  if (amount === 0) return null;
  return createBalanceAdjustment(db, { businessId, kind: "opening", account, amount, note: null });
}

async function checkAccount(db: SqlExecutor, businessId: string, account: BalanceAccount) {
  if (account.method === "wallet" && !(WALLETS as readonly string[]).includes(account.wallet)) throw new BalanceAdjustmentError("Choose eSewa or Khalti.");
  if (account.method === "bank_transfer" && !(await getBankById(db, businessId, account.bankId))) {
    throw new BalanceAdjustmentError("This bank no longer exists.");
  }
}

export async function adjustBalance(
  db: Database,
  businessId: string,
  currency: string,
  account: BalanceAccount,
  input: BalanceAdjustmentInput,
): Promise<BalanceAdjustment | null> {
  const parsed = balanceAdjustmentSchema(currency).safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new BalanceAdjustmentError(issue?.message ?? "Enter a valid amount.", issue?.path[0] === "note" ? "note" : "amount");
  }
  const { action, amount, note } = parsed.data;
  if (amount < 0 || amount > MAX_MINOR_AMOUNT) throw new BalanceAdjustmentError("Enter a valid amount, like 500", "amount");

  return db.transaction(async (tx) => {
    await checkAccount(tx, businessId, account);
    if (action === "opening") return writeOpeningBalance(tx, businessId, account, amount);
    return createBalanceAdjustment(tx, {
      businessId,
      kind: "adjustment",
      account,
      amount: action === "add" ? amount : -amount,
      note: emptyToNull(note),
    });
  });
}
