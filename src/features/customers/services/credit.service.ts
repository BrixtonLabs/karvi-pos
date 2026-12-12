import { getBankById } from "@/database/repositories/bank.repository";
import { createCreditPayment, getCreditHistory, getCreditSummary, getCustomerBalance } from "@/database/repositories/credit.repository";
import { getCustomerById } from "@/database/repositories/customer.repository";
import type { Database } from "@/database/types/database.types";
import type { CreditEntry, CreditPayment, CreditSummary } from "@/domain/credit";
import { formatMoney } from "@/lib/money";
import { dateKey, timestampForDateKey } from "@/lib/date";

import { creditPaymentSchema, type CreditPaymentInput } from "../schemas/credit-payment.schema";
import { CustomerNotFoundError } from "./customer.service";

export const CREDIT_HISTORY_PAGE_SIZE = 20;

export class CreditPaymentError extends Error {
  constructor(
    message: string,
    readonly field?: "amount" | "bankId" | "paidOn" | "note",
  ) {
    super(message);
    this.name = "CreditPaymentError";
  }
}

export type CreditHistoryPage = {
  items: CreditEntry[];
  hasMore: boolean;
};

export function summarizeCredit(db: Database, businessId: string): Promise<CreditSummary> {
  return getCreditSummary(db, businessId);
}

export async function listCreditHistory(
  db: Database,
  businessId: string,
  customerId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<CreditHistoryPage> {
  const limit = options.limit ?? CREDIT_HISTORY_PAGE_SIZE;
  const rows = await getCreditHistory(db, businessId, customerId, limit + 1, Math.max(options.offset ?? 0, 0));
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export async function recordCreditPayment(
  db: Database,
  businessId: string,
  currency: string,
  customerId: string,
  input: CreditPaymentInput,
  now = new Date(),
): Promise<CreditPayment> {
  return db.transaction(async (tx) => {
    const customer = await getCustomerById(tx, businessId, customerId);
    if (!customer) throw new CustomerNotFoundError();
    const balance = await getCustomerBalance(tx, businessId, customerId);
    if (balance <= 0) throw new CreditPaymentError(`${customer.name} doesn't owe anything.`, "amount");

    const parsed = creditPaymentSchema(currency, balance, dateKey(now)).safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      throw new CreditPaymentError(
        issue?.message ?? `Enter up to ${formatMoney(balance, currency)}.`,
        field === "bankId" || field === "paidOn" || field === "note" ? field : "amount",
      );
    }
    const values = parsed.data;

    if (values.bankId) {
      const bank = await getBankById(tx, businessId, values.bankId);
      if (!bank) throw new CreditPaymentError("This bank no longer exists. Choose another one.", "bankId");
      if (!bank.isActive) throw new CreditPaymentError(`"${bank.name}" is archived. Restore it or choose another bank.`, "bankId");
    }

    return createCreditPayment(tx, {
      businessId,
      customerId,
      amount: values.amount,
      method: values.method,
      wallet: values.wallet,
      bankId: values.bankId,
      note: values.note,
      paidAt: timestampForDateKey(values.paidOn, now),
    });
  });
}
