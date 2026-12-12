import type { PaymentMethod, Wallet } from "./payment";

export const CREDIT_NOTE_MAX = 200;

export const CREDIT_ENTRY_KINDS = ["sale", "return", "payment"] as const;

export type CreditEntryKind = (typeof CREDIT_ENTRY_KINDS)[number];

export type CreditPayment = {
  id: string;
  businessId: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  bankName: string | null;
  note: string | null;
  paidAt: string;
  createdAt: string;
};

export type NewCreditPayment = {
  businessId: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  note: string | null;
  paidAt: string;
};

export type CreditEntry = {
  kind: CreditEntryKind;
  id: string;
  saleId: string | null;
  number: number | null;
  at: string;
  amount: number;
  method: PaymentMethod | null;
  wallet: Wallet | null;
  bankName: string | null;
  note: string | null;
  balanceAfter: number;
};

export type CreditSummary = {
  customers: number;
  total: number;
};

export function splitRefund(refund: number, saleCreditLeft: number, customerBalance: number): { credit: number; money: number } {
  const credit = Math.max(Math.min(refund, saleCreditLeft, customerBalance), 0);
  return { credit, money: refund - credit };
}
