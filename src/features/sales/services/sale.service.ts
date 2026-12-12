import { getBankById } from "@/database/repositories/bank.repository";
import { getBusinessById } from "@/database/repositories/business.repository";
import { getCustomerById } from "@/database/repositories/customer.repository";
import { getProductWithRelations, setProductStockQuantity } from "@/database/repositories/product.repository";
import {
  createSale,
  createSaleItem,
  createSalePayment,
  getNextSaleNumber,
  getSaleById,
  getSaleItems,
  getSalesByBusiness,
  getSalesSummary,
} from "@/database/repositories/sale.repository";
import { getReturnsBySale } from "@/database/repositories/sale-return.repository";
import { createStockMovement } from "@/database/repositories/stock-movement.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import { DEFAULT_PAYMENT_METHOD, isSalePaymentMethod, isWallet, MAX_SALE_PAYMENTS, type SalePaymentInput } from "@/domain/payment";
import { isLowStock, type ProductWithRelations } from "@/domain/product";
import { SALE_MAX_LINES, type Sale, type SaleLineInput, type SaleQuery, type SalesSummary, type SaleWithItems } from "@/domain/sale";
import { BusinessRequiredError } from "@/features/products/services/product.service";
import { discountAmount, isValidDiscount, type Discount } from "@/lib/discount";
import { formatMoney, lineTotal, MAX_MINOR_AMOUNT } from "@/lib/money";
import { MAX_QUANTITY } from "@/lib/quantity";
import { taxAmount, taxRateOf } from "@/lib/tax";

export class SaleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SaleError";
  }
}

export class SaleNotFoundError extends Error {
  constructor() {
    super("This sale no longer exists.");
    this.name = "SaleNotFoundError";
  }
}

export type StockShortage = {
  productId: string;
  productName: string;
  unitSymbol: string | null;
  requested: number;
  available: number;
};

export class InsufficientStockError extends Error {
  constructor(readonly shortages: StockShortage[]) {
    super(
      shortages.length === 1
        ? `There is not enough ${shortages[0].productName} in stock.`
        : `${shortages.length} products do not have enough stock.`,
    );
    this.name = "InsufficientStockError";
  }
}

export type CompletedSale = {
  sale: SaleWithItems;
  lowStock: ProductWithRelations[];
};

export type SalesPage = {
  items: Sale[];
  hasMore: boolean;
};

function mergeLines(lines: readonly SaleLineInput[]): Required<SaleLineInput>[] {
  const merged = new Map<string, Required<SaleLineInput>>();
  for (const line of lines) {
    if (!line.productId) throw new SaleError("A product in this sale is missing.");
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) throw new SaleError("Every product in a sale needs a quantity above zero.");
    if (line.discount && !isValidDiscount(line.discount)) throw new SaleError("One of the discounts is not valid.");
    const existing = merged.get(line.productId);
    merged.set(line.productId, {
      productId: line.productId,
      quantity: (existing?.quantity ?? 0) + line.quantity,
      discount: line.discount ?? existing?.discount ?? null,
    });
  }
  if (merged.size === 0) throw new SaleError("Add at least one product to the sale.");
  if (merged.size > SALE_MAX_LINES) throw new SaleError(`A sale can have at most ${SALE_MAX_LINES} products.`);
  for (const line of merged.values()) {
    if (line.quantity > MAX_QUANTITY) throw new SaleError("One of the quantities is too large.");
  }
  return [...merged.values()];
}

async function loadSale(db: SqlExecutor, businessId: string, id: string): Promise<SaleWithItems> {
  const sale = await getSaleById(db, businessId, id);
  if (!sale) throw new SaleNotFoundError();
  const [items, returns] = await Promise.all([getSaleItems(db, sale.id), getReturnsBySale(db, businessId, sale.id)]);
  return { ...sale, items, returns };
}

export type CompleteSaleOptions = {
  discount?: Discount | null;
  payments?: readonly SalePaymentInput[];
  customerId?: string | null;
};

function checkPayments(payments: readonly SalePaymentInput[]): SalePaymentInput[] {
  if (payments.length === 0) throw new SaleError("Choose how this sale was paid.");
  if (payments.length > MAX_SALE_PAYMENTS) throw new SaleError(`A sale can be split into at most ${MAX_SALE_PAYMENTS} payments.`);
  const split = payments.length > 1;
  if (payments.filter((payment) => payment.method === "credit").length > 1) throw new SaleError("Add udharo only once in a sale.");
  return payments.map((payment) => {
    if (!isSalePaymentMethod(payment.method)) throw new SaleError("Choose how this sale was paid.");
    if (payment.method === "wallet" && !isWallet(payment.wallet)) throw new SaleError("Choose eSewa or Khalti for this sale.");
    if (payment.method === "bank_transfer" && !payment.bankId) throw new SaleError("Choose the bank this sale was paid into.");
    const amount = payment.amount ?? null;
    if (split && amount === null) throw new SaleError("Enter how much was paid each way.");
    if (amount !== null && (!Number.isSafeInteger(amount) || amount < (split ? 1 : 0) || amount > MAX_MINOR_AMOUNT)) {
      throw new SaleError("One of the payment amounts is not valid.");
    }
    return {
      method: payment.method,
      wallet: payment.method === "wallet" ? payment.wallet : null,
      bankId: payment.method === "bank_transfer" ? payment.bankId : null,
      amount,
    };
  });
}

export async function completeSale(
  db: Database,
  businessId: string,
  lines: readonly SaleLineInput[],
  options: CompleteSaleOptions = {},
): Promise<CompletedSale> {
  const merged = mergeLines(lines);
  const saleDiscount = options.discount ?? null;
  if (saleDiscount && !isValidDiscount(saleDiscount)) throw new SaleError("The discount on this sale is not valid.");
  const payments = checkPayments(options.payments ?? [{ method: DEFAULT_PAYMENT_METHOD, wallet: null, bankId: null }]);

  return db.transaction(async (tx) => {
    const business = await getBusinessById(tx, businessId);
    if (!business) throw new BusinessRequiredError();

    const customerId = options.customerId ?? null;
    if (!customerId && payments.some((payment) => payment.method === "credit")) throw new SaleError("Choose a customer to sell on udharo.");
    if (customerId) {
      const customer = await getCustomerById(tx, businessId, customerId);
      if (!customer) throw new SaleError("The customer for this sale no longer exists. Choose another one.");
      if (!customer.isActive) throw new SaleError(`${customer.name} is archived. Restore them or choose another customer.`);
    }

    for (const bankId of new Set(payments.map((payment) => payment.bankId).filter((id): id is string => id !== null))) {
      const bank = await getBankById(tx, businessId, bankId);
      if (!bank) throw new SaleError("The bank for this sale no longer exists. Choose another one.");
      if (!bank.isActive) throw new SaleError(`"${bank.name}" is archived. Restore it or choose another bank.`);
    }

    const priced: {
      product: ProductWithRelations;
      quantity: number;
      discount: Discount | null;
      discountAmount: number;
      total: number;
      deductsStock: boolean;
    }[] = [];
    const shortages: StockShortage[] = [];
    let subtotal = 0;

    for (const line of merged) {
      const product = await getProductWithRelations(tx, businessId, line.productId);
      if (!product) throw new SaleError("A product in this sale no longer exists. Remove it and try again.");
      if (!product.isActive) throw new SaleError(`"${product.name}" is archived. Remove it from the sale or restore it first.`);

      const gross = lineTotal(product.sellingPrice, line.quantity);
      if (gross === null) throw new SaleError(`The amount for "${product.name}" is too large.`);
      const lineDiscount = discountAmount(gross, line.discount);
      if (lineDiscount === null) throw new SaleError(`The discount on "${product.name}" is more than its amount.`);
      const total = gross - lineDiscount;
      subtotal += total;
      if (subtotal > MAX_MINOR_AMOUNT) throw new SaleError("The total for this sale is too large.");

      const deductsStock = business.stockTrackingEnabled && product.trackStock;
      if (deductsStock && line.quantity > product.stockQuantity) {
        shortages.push({
          productId: product.id,
          productName: product.name,
          unitSymbol: product.unitSymbol,
          requested: line.quantity,
          available: product.stockQuantity,
        });
      }
      priced.push({ product, quantity: line.quantity, discount: lineDiscount > 0 ? line.discount : null, discountAmount: lineDiscount, total, deductsStock });
    }

    if (shortages.length > 0) throw new InsufficientStockError(shortages);

    const saleDiscountAmount = discountAmount(subtotal, saleDiscount);
    if (saleDiscountAmount === null) throw new SaleError("The discount is more than the total of this sale.");

    const taxRate = taxRateOf(business);
    const tax = taxAmount(subtotal - saleDiscountAmount, taxRate);
    const total = subtotal - saleDiscountAmount + (tax ?? 0);
    if (tax === null || total > MAX_MINOR_AMOUNT) throw new SaleError("The total for this sale is too large.");

    const paid = payments.reduce((sum, payment) => sum + (payment.amount ?? total), 0);
    if (paid !== total) {
      throw new SaleError(`The payments add up to ${formatMoney(paid, business.currency)}, but the sale total is ${formatMoney(total, business.currency)}.`);
    }

    const sale = await createSale(tx, {
      businessId,
      saleNumber: await getNextSaleNumber(tx, businessId),
      itemCount: priced.length,
      subtotal,
      discount: saleDiscountAmount > 0 ? saleDiscount : null,
      discountAmount: saleDiscountAmount,
      taxRate: tax > 0 ? taxRate : 0,
      taxAmount: tax,
      total,
      customerId,
    });

    for (const [position, payment] of payments.entries()) {
      await createSalePayment(tx, {
        saleId: sale.id,
        method: payment.method,
        wallet: payment.wallet,
        bankId: payment.bankId,
        amount: payment.amount ?? total,
        position,
      });
    }

    const lowStock: ProductWithRelations[] = [];
    for (const [position, { product, quantity, discount, discountAmount: lineDiscount, total, deductsStock }] of priced.entries()) {
      await createSaleItem(tx, {
        saleId: sale.id,
        productId: product.id,
        productName: product.name,
        unitSymbol: product.unitSymbol,
        quantity,
        unitPrice: product.sellingPrice,
        costPrice: product.costPrice,
        discount,
        discountAmount: lineDiscount,
        lineTotal: total,
        position,
      });
      if (!deductsStock) continue;

      const quantityAfter = product.stockQuantity - quantity;
      await setProductStockQuantity(tx, businessId, product.id, quantityAfter);
      await createStockMovement(tx, {
        businessId,
        productId: product.id,
        reason: "sale",
        quantityChange: -quantity,
        quantityAfter,
        note: `Sale #${sale.saleNumber}`,
        saleId: sale.id,
      });
      const updated = { ...product, stockQuantity: quantityAfter };
      if (isLowStock(updated)) lowStock.push(updated);
    }

    return { sale: await loadSale(tx, businessId, sale.id), lowStock };
  });
}

export function getSale(db: Database, businessId: string, id: string): Promise<SaleWithItems> {
  return loadSale(db, businessId, id);
}

export async function listSales(db: Database, businessId: string, options: SaleQuery = {}): Promise<SalesPage> {
  const limit = options.limit ?? 20;
  const rows = await getSalesByBusiness(db, businessId, { ...options, limit: limit + 1 });
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export function dayRange(date = new Date()): { from: string; to: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function summarizeSales(db: Database, businessId: string, range: { from: string; to: string }): Promise<SalesSummary> {
  return getSalesSummary(db, businessId, range.from, range.to);
}
