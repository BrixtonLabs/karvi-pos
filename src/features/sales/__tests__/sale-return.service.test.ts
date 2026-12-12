import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness, updateBusiness } from "@/database/repositories/business.repository";
import { getProductById } from "@/database/repositories/product.repository";
import type { Business } from "@/domain/business";
import type { RefundInput } from "@/domain/sale-return";
import { NEW_BANK } from "@/features/payments/schemas/bank.schema";
import { getBalances, summarizePayments } from "@/features/payments/services/balance.service";
import { addBank, setBankArchived } from "@/features/payments/services/bank.service";
import { newProductDefaults, type ProductFormInput } from "@/features/products/schemas/product.schema";
import { addProduct } from "@/features/products/services/product.service";
import { listStockHistory } from "@/features/stock/services/stock.service";

import { returnItems, SaleReturnError } from "../services/sale-return.service";
import { completeSale, dayRange, getSale, listSales, SaleNotFoundError, summarizeSales } from "../services/sale.service";

const CASH: RefundInput = { method: "cash", wallet: null, bankId: null };
const ESEWA: RefundInput = { method: "wallet", wallet: "esewa", bankId: null };

describe("sale returns", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  function productInput(overrides: Partial<ProductFormInput> = {}): ProductFormInput {
    return { ...newProductDefaults(shop), name: "Coca-Cola 500ml", sellingPrice: "60", trackStock: true, openingStock: "20", ...overrides };
  }

  const stockOf = async (id: string) => (await getProductById(db, id))?.stockQuantity;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  it("returns part of a sale, refunds its share and puts the stock back", async () => {
    const coke = await addProduct(db, shop.id, productInput());
    const rice = await addProduct(db, shop.id, productInput({ name: "Rice", sellingPrice: "100", unitId: "unit_kilogram" }));
    const { sale } = await completeSale(db, shop.id, [
      { productId: coke.id, quantity: 3000 },
      { productId: rice.id, quantity: 2000 },
    ]);
    expect(await stockOf(coke.id)).toBe(17000);

    const cokeLine = sale.items[0];
    const { saleReturn, sale: after } = await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: cokeLine.id, quantity: 1000 }], refund: CASH, note: "  Expired  " });

    expect(saleReturn).toMatchObject({ returnNumber: 1, itemCount: 1, refundAmount: 6000, refundMethod: "cash", note: "Expired" });
    expect(saleReturn.items).toEqual([expect.objectContaining({ productName: "Coca-Cola 500ml", quantity: 1000, amount: 6000 })]);
    expect(after).toMatchObject({ total: 38000, refunded: 6000, returnState: "partial" });
    expect(after.items[0].returnedQuantity).toBe(1000);
    expect(after.items[1].returnedQuantity).toBe(0);
    expect(await stockOf(coke.id)).toBe(18000);

    const history = await listStockHistory(db, shop.id, coke.id);
    expect(history.items[0]).toMatchObject({ reason: "return", quantityChange: 1000, quantityAfter: 18000, note: "Return #1 for sale #1", saleId: sale.id, saleReturnId: saleReturn.id });
  });

  it("never edits the sale itself", async () => {
    const coke = await addProduct(db, shop.id, productInput());
    const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);

    await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 2000 }], refund: CASH });

    const after = await getSale(db, shop.id, sale.id);
    expect(after).toMatchObject({ total: sale.total, subtotal: sale.subtotal, itemCount: 1, payments: sale.payments, returnState: "full", refunded: sale.total });
    expect(after.items[0]).toMatchObject({ quantity: 2000, lineTotal: 12000, returnedQuantity: 2000 });
  });

  it("shares the sale discount and tax across the returned items", async () => {
    await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 13 });
    const coke = await addProduct(db, shop.id, productInput());
    const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 3000 }], { discount: { type: "percent", value: 1000 } });
    expect(sale.total).toBe(18306);

    const first = await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: CASH });
    const second = await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: CASH });
    const last = await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: CASH });

    expect([first.saleReturn.refundAmount, second.saleReturn.refundAmount, last.saleReturn.refundAmount]).toEqual([6102, 6102, 6102]);
    expect(last.sale.refunded).toBe(sale.total);
  });

  it("gives the last return whatever is left, so rounding never refunds more than was paid", async () => {
    const pen = await addProduct(db, shop.id, productInput({ name: "Pen", sellingPrice: "10" }));
    const { sale } = await completeSale(db, shop.id, [{ productId: pen.id, quantity: 3000 }], { discount: { type: "amount", value: 1000 } });
    expect(sale.total).toBe(2000);

    const amounts = [];
    for (let i = 0; i < 3; i += 1) {
      amounts.push((await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: CASH })).saleReturn.refundAmount);
    }
    expect(amounts).toEqual([667, 667, 666]);
  });

  it("refuses to return more than is left", async () => {
    const coke = await addProduct(db, shop.id, productInput());
    const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);
    const line = sale.items[0].id;

    await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1500 }], refund: CASH });

    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1000 }], refund: CASH })).rejects.toThrow(
      'You can return at most 0.5 pcs of "Coca-Cola 500ml".',
    );
    await expect(
      returnItems(db, shop.id, sale.id, {
        lines: [
          { saleItemId: line, quantity: 300 },
          { saleItemId: line, quantity: 300 },
        ],
        refund: CASH,
      }),
    ).rejects.toThrow(SaleReturnError);
    await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 500 }], refund: CASH });
    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1 }], refund: CASH })).rejects.toThrow("has already been returned");
    expect(await stockOf(coke.id)).toBe(20000);
  });

  it("checks what is returned and how it is refunded", async () => {
    const coke = await addProduct(db, shop.id, productInput());
    const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);
    const line = sale.items[0].id;
    const other = (await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }])).sale;

    await expect(returnItems(db, shop.id, sale.id, { lines: [], refund: CASH })).rejects.toThrow("Choose at least one item to return.");
    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 0 }], refund: CASH })).rejects.toThrow("Choose at least one item");
    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: -1 }], refund: CASH })).rejects.toThrow(SaleReturnError);
    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: other.items[0].id, quantity: 1000 }], refund: CASH })).rejects.toThrow(
      "not part of this sale",
    );
    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1000 }], refund: { method: "wallet", wallet: null, bankId: null } })).rejects.toThrow(
      "Choose eSewa or Khalti",
    );
    await expect(
      returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1000 }], refund: { method: "bank_transfer", wallet: null, bankId: null } }),
    ).rejects.toThrow("Choose the bank");
    await expect(returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1000 }], refund: CASH, note: "x".repeat(201) })).rejects.toThrow(
      "under 200 characters",
    );
    await expect(returnItems(db, cafe.id, sale.id, { lines: [{ saleItemId: line, quantity: 1000 }], refund: CASH })).rejects.toThrow(SaleNotFoundError);

    const bank = await addBank(db, shop.id, "NPR", { ...NEW_BANK, bank: "Nabil Bank" });
    await setBankArchived(db, shop.id, bank.id, true);
    await expect(
      returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: line, quantity: 1000 }], refund: { method: "bank_transfer", wallet: null, bankId: bank.id } }),
    ).rejects.toThrow("is archived");

    expect((await getSale(db, shop.id, sale.id)).returns).toEqual([]);
    expect(await stockOf(coke.id)).toBe(17000);
  });

  it("does not put stock back for products that were not taken out of stock", async () => {
    const service = await addProduct(db, shop.id, productInput({ name: "Delivery", trackStock: false, openingStock: "" }));
    const coke = await addProduct(db, shop.id, productInput());
    await updateBusiness(db, shop.id, { stockTrackingEnabled: false });
    const { sale } = await completeSale(db, shop.id, [
      { productId: service.id, quantity: 1000 },
      { productId: coke.id, quantity: 1000 },
    ]);
    await updateBusiness(db, shop.id, { stockTrackingEnabled: true });

    await returnItems(db, shop.id, sale.id, {
      lines: sale.items.map((item) => ({ saleItemId: item.id, quantity: 1000 })),
      refund: CASH,
    });

    expect(await stockOf(coke.id)).toBe(20000);
    expect((await listStockHistory(db, shop.id, coke.id)).items.map((movement) => movement.reason)).toEqual(["opening"]);
  });

  it("takes refunds out of the balance they were given from", async () => {
    const coke = await addProduct(db, shop.id, productInput());
    const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 3000 }]);

    await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: ESEWA });

    expect(await getBalances(db, shop.id)).toMatchObject({ cash: 18000, wallets: { esewa: -6000, khalti: 0 } });
    expect(await summarizePayments(db, shop.id, dayRange())).toMatchObject({ cash: 18000, wallets: { esewa: -6000 } });
    expect(await summarizeSales(db, shop.id, dayRange())).toMatchObject({ count: 1, total: 18000, returns: 1, refunded: 6000 });
  });

  it("numbers returns per business", async () => {
    const coke = await addProduct(db, shop.id, productInput());
    const cafeCoke = await addProduct(db, cafe.id, { ...newProductDefaults(cafe), name: "Coke", sellingPrice: "60", trackStock: false });
    const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);
    const cafeSale = (await completeSale(db, cafe.id, [{ productId: cafeCoke.id, quantity: 1000 }])).sale;

    await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: CASH });
    const second = await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: CASH });
    const cafeReturn = await returnItems(db, cafe.id, cafeSale.id, { lines: [{ saleItemId: cafeSale.items[0].id, quantity: 1000 }], refund: CASH });

    expect(second.saleReturn.returnNumber).toBe(2);
    expect(cafeReturn.saleReturn.returnNumber).toBe(1);
    expect(second.sale.returns.map((entry) => entry.returnNumber)).toEqual([1, 2]);
  });
});

describe("sales history", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
  });

  afterEach(() => db.close());

  async function sell(name: string) {
    const product = await addProduct(db, shop.id, { ...newProductDefaults(shop), name, sellingPrice: "50", trackStock: false });
    return (await completeSale(db, shop.id, [{ productId: product.id, quantity: 1000 }])).sale;
  }

  it("searches by sale number or product name and filters by date", async () => {
    await sell("Wai Wai Noodles");
    await sell("Coca-Cola");
    const third = await sell("100% Juice");
    await db.run("UPDATE sales SET created_at = '2026-01-15T10:00:00.000Z' WHERE sale_number = 1");

    const numbers = async (query: Parameters<typeof listSales>[2]) => (await listSales(db, shop.id, query)).items.map((sale) => sale.saleNumber);

    expect(await numbers({})).toEqual([3, 2, 1]);
    expect(await numbers({ search: "#2" })).toEqual([2]);
    expect(await numbers({ search: "3" })).toEqual([3]);
    expect(await numbers({ search: "noodles" })).toEqual([1]);
    expect(await numbers({ search: "100%" })).toEqual([3]);
    expect(await numbers({ search: "%" })).toEqual([3]);
    expect(await numbers({ search: "nothing" })).toEqual([]);
    expect(await numbers({ ...dayRange() })).toEqual([3, 2]);
    expect(await numbers({ from: "2026-01-01T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" })).toEqual([1]);
    expect(await numbers({ limit: 1, offset: 1 })).toEqual([2]);
    expect((await listSales(db, shop.id, { limit: 2 })).hasMore).toBe(true);
    expect(third.returnState).toBe("none");
  });
});
