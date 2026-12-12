import { getBankById } from "@/database/repositories/bank.repository";
import { getCustomerBalance } from "@/database/repositories/credit.repository";
import { getProductWithRelations, setProductStockQuantity } from "@/database/repositories/product.repository";
import {
  createSaleReturn,
  createSaleReturnItem,
  getNextReturnNumber,
  getRefundedAmount,
  getReturnedCredit,
  hasSaleStockMovement,
} from "@/database/repositories/sale-return.repository";
import { getSaleById, getSaleItems } from "@/database/repositories/sale.repository";
import { createStockMovement } from "@/database/repositories/stock-movement.repository";
import type { Database } from "@/database/types/database.types";
import { splitRefund } from "@/domain/credit";
import { creditAmountOf, isPaymentMethod, isWallet } from "@/domain/payment";
import type { SaleWithItems } from "@/domain/sale";
import { formatQuantity } from "@/lib/quantity";
import { planRefund, RETURN_NOTE_MAX, type RefundInput, type ReturnLineInput, type SaleReturn } from "@/domain/sale-return";

import { getSale, SaleNotFoundError } from "./sale.service";

export class SaleReturnError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SaleReturnError";
  }
}

export type ReturnItemsInput = {
  lines: readonly ReturnLineInput[];
  refund: RefundInput;
  note?: string | null;
};

export type CompletedReturn = {
  saleReturn: SaleReturn;
  sale: SaleWithItems;
};

function mergeReturnLines(lines: readonly ReturnLineInput[]): ReturnLineInput[] {
  const merged = new Map<string, number>();
  for (const line of lines) {
    if (!line.saleItemId) throw new SaleReturnError("A product in this return is missing.");
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 0) throw new SaleReturnError("Every returned quantity must be zero or more.");
    if (line.quantity === 0) continue;
    merged.set(line.saleItemId, (merged.get(line.saleItemId) ?? 0) + line.quantity);
  }
  if (merged.size === 0) throw new SaleReturnError("Choose at least one item to return.");
  return [...merged].map(([saleItemId, quantity]) => ({ saleItemId, quantity }));
}

function checkRefund(refund: RefundInput): RefundInput {
  if (!isPaymentMethod(refund.method)) throw new SaleReturnError("Choose how the money was given back.");
  if (refund.method === "wallet" && !isWallet(refund.wallet)) throw new SaleReturnError("Choose eSewa or Khalti for the refund.");
  if (refund.method === "bank_transfer" && !refund.bankId) throw new SaleReturnError("Choose the bank the refund was sent from.");
  return {
    method: refund.method,
    wallet: refund.method === "wallet" ? refund.wallet : null,
    bankId: refund.method === "bank_transfer" ? refund.bankId : null,
  };
}

export async function returnItems(db: Database, businessId: string, saleId: string, input: ReturnItemsInput): Promise<CompletedReturn> {
  const lines = mergeReturnLines(input.lines);
  const refund = checkRefund(input.refund);
  const note = input.note?.trim() ?? "";
  if (note.length > RETURN_NOTE_MAX) throw new SaleReturnError(`Keep the note under ${RETURN_NOTE_MAX} characters.`);

  const saleReturnId = await db.transaction(async (tx) => {
    const sale = await getSaleById(tx, businessId, saleId);
    if (!sale) throw new SaleNotFoundError();
    const items = await getSaleItems(tx, sale.id);

    for (const line of lines) {
      const item = items.find((entry) => entry.id === line.saleItemId);
      if (!item) throw new SaleReturnError("One of the items is not part of this sale.");
      const left = item.quantity - item.returnedQuantity;
      if (left <= 0) throw new SaleReturnError(`"${item.productName}" has already been returned.`);
      if (line.quantity > left) throw new SaleReturnError(`You can return at most ${formatQuantity(left)}${item.unitSymbol ? ` ${item.unitSymbol}` : ""} of "${item.productName}".`);
    }

    const returned = new Map(items.map((item) => [item.id, item.returnedQuantity]));
    const plan = planRefund({ ...sale, items }, lines, returned, await getRefundedAmount(tx, sale.id));
    const saleCredit = creditAmountOf(sale.payments);
    const split =
      saleCredit > 0 && sale.customerId
        ? splitRefund(plan.total, saleCredit - (await getReturnedCredit(tx, sale.id)), await getCustomerBalance(tx, businessId, sale.customerId))
        : { credit: 0, money: plan.total };
    const given = split.money > 0 ? refund : { method: "cash" as const, wallet: null, bankId: null };

    if (given.bankId) {
      const bank = await getBankById(tx, businessId, given.bankId);
      if (!bank) throw new SaleReturnError("The bank for this refund no longer exists. Choose another one.");
      if (!bank.isActive) throw new SaleReturnError(`"${bank.name}" is archived. Restore it or choose another bank.`);
    }

    const returnNumber = await getNextReturnNumber(tx, businessId);
    const id = await createSaleReturn(tx, {
      businessId,
      saleId: sale.id,
      returnNumber,
      itemCount: lines.length,
      refundAmount: plan.total,
      creditAmount: split.credit,
      refundMethod: given.method,
      wallet: given.wallet,
      bankId: given.bankId,
      note,
    });

    for (const [position, line] of lines.entries()) {
      const item = items.find((entry) => entry.id === line.saleItemId);
      if (!item) continue;
      await createSaleReturnItem(tx, {
        returnId: id,
        saleItemId: item.id,
        productId: item.productId,
        quantity: line.quantity,
        amount: plan.amounts.get(item.id) ?? 0,
        position,
      });

      if (!(await hasSaleStockMovement(tx, sale.id, item.productId))) continue;
      const product = await getProductWithRelations(tx, businessId, item.productId);
      if (!product) continue;
      const quantityAfter = product.stockQuantity + line.quantity;
      await setProductStockQuantity(tx, businessId, product.id, quantityAfter);
      await createStockMovement(tx, {
        businessId,
        productId: product.id,
        reason: "return",
        quantityChange: line.quantity,
        quantityAfter,
        note: `Return #${returnNumber} for sale #${sale.saleNumber}`,
        saleId: sale.id,
        saleReturnId: id,
      });
    }

    return id;
  });

  const sale = await getSale(db, businessId, saleId);
  const saleReturn = sale.returns.find((entry) => entry.id === saleReturnId);
  if (!saleReturn) throw new SaleReturnError("The return was saved but could not be read back.");
  return { saleReturn, sale };
}
