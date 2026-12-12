import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness, updateBusiness } from "@/database/repositories/business.repository";
import { getProductById } from "@/database/repositories/product.repository";
import { sumStockMovements } from "@/database/repositories/stock-movement.repository";
import type { Business } from "@/domain/business";
import { newProductDefaults, toProductFormInput, type ProductFormInput } from "@/features/products/schemas/product.schema";
import { addProduct, editProduct, listProducts, ProductInUseError, removeProduct, setProductArchived } from "@/features/products/services/product.service";
import { listStockHistory } from "@/features/stock/services/stock.service";

import {
  completeSale,
  dayRange,
  getSale,
  InsufficientStockError,
  listSales,
  SaleError,
  SaleNotFoundError,
  summarizeSales,
} from "../services/sale.service";

describe("sale service", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  function productInput(overrides: Partial<ProductFormInput> = {}): ProductFormInput {
    return { ...newProductDefaults(shop), name: "Coca-Cola 500ml", sellingPrice: "60", trackStock: true, ...overrides };
  }

  async function stockOf(id: string) {
    return (await getProductById(db, id))?.stockQuantity;
  }

  async function saleCount(businessId = shop.id) {
    return (await listSales(db, businessId)).items.length;
  }

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  it("saves a sale with its lines, prices and totals", async () => {
    const coke = await addProduct(db, shop.id, productInput({ costPrice: "45", openingStock: "24", unitId: "unit_bottle" }));
    const rice = await addProduct(db, shop.id, productInput({ name: "Rice", sellingPrice: "95.50", openingStock: "50", unitId: "unit_kilogram" }));

    const { sale } = await completeSale(db, shop.id, [
      { productId: coke.id, quantity: 2000 },
      { productId: rice.id, quantity: 1500 },
    ]);

    expect(sale).toMatchObject({ businessId: shop.id, saleNumber: 1, itemCount: 2, subtotal: 26325, total: 26325 });
    expect(sale.items).toHaveLength(2);
    expect(sale.items[0]).toMatchObject({
      productId: coke.id,
      productName: "Coca-Cola 500ml",
      unitSymbol: "bottle",
      quantity: 2000,
      unitPrice: 6000,
      costPrice: 4500,
      lineTotal: 12000,
      position: 0,
    });
    expect(sale.items[1]).toMatchObject({ productName: "Rice", unitSymbol: "kg", quantity: 1500, unitPrice: 9550, lineTotal: 14325, position: 1 });
    expect(await getSale(db, shop.id, sale.id)).toEqual(sale);
  });

  it("rounds a fractional line to the nearest minor unit", async () => {
    const rice = await addProduct(db, shop.id, productInput({ name: "Rice", sellingPrice: "99.99", openingStock: "50" }));

    const { sale } = await completeSale(db, shop.id, [{ productId: rice.id, quantity: 333 }]);

    expect(sale.items[0].lineTotal).toBe(3330);
    expect(sale.total).toBe(3330);
  });

  it("numbers sales in order for each business", async () => {
    const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
    const coffee = await addProduct(db, cafe.id, productInput({ name: "Coffee", openingStock: "24" }));

    const first = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);
    const second = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);
    const other = await completeSale(db, cafe.id, [{ productId: coffee.id, quantity: 1000 }]);

    expect([first.sale.saleNumber, second.sale.saleNumber, other.sale.saleNumber]).toEqual([1, 2, 1]);
  });

  it("merges repeated lines for the same product", async () => {
    const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

    const { sale } = await completeSale(db, shop.id, [
      { productId: coke.id, quantity: 1000 },
      { productId: coke.id, quantity: 2500 },
    ]);

    expect(sale.items).toHaveLength(1);
    expect(sale.items[0]).toMatchObject({ quantity: 3500, lineTotal: 21000 });
    expect(await stockOf(coke.id)).toBe(20500);
  });

  describe("stock", () => {
    it("reduces stock and records a sale movement linked to the sale", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 5000 }]);

      expect(await stockOf(coke.id)).toBe(19000);
      const history = await listStockHistory(db, shop.id, coke.id);
      expect(history.items.map((m) => m.reason)).toEqual(["sale", "opening"]);
      expect(history.items[0]).toMatchObject({ quantityChange: -5000, quantityAfter: 19000, note: "Sale #1", saleId: sale.id });
      expect(await sumStockMovements(db, shop.id, coke.id)).toBe(19000);
    });

    it("leaves stock alone for products that do not track it", async () => {
      const repair = await addProduct(db, shop.id, productInput({ name: "Phone repair", trackStock: false }));

      const { sale } = await completeSale(db, shop.id, [{ productId: repair.id, quantity: 3000 }]);

      expect(sale.total).toBe(18000);
      expect(await stockOf(repair.id)).toBe(0);
      expect((await listStockHistory(db, shop.id, repair.id)).items).toEqual([]);
    });

    it("leaves stock alone when the business has stock tracking off", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "2" }));
      await updateBusiness(db, shop.id, { stockTrackingEnabled: false });

      await expect(completeSale(db, shop.id, [{ productId: coke.id, quantity: 9000 }])).resolves.toBeDefined();
      expect(await stockOf(coke.id)).toBe(2000);
    });

    it("refuses to sell more than is in stock", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "3", unitId: "unit_bottle" }));
      const rice = await addProduct(db, shop.id, productInput({ name: "Rice", openingStock: "10" }));
      const lines = [
        { productId: coke.id, quantity: 5000 },
        { productId: rice.id, quantity: 1000 },
      ];

      const error = await completeSale(db, shop.id, lines).then(
        () => null,
        (e: unknown) => e,
      );

      expect(error).toBeInstanceOf(InsufficientStockError);
      expect((error as InsufficientStockError).shortages).toEqual([
        { productId: coke.id, productName: "Coca-Cola 500ml", unitSymbol: "bottle", requested: 5000, available: 3000 },
      ]);
      expect(await saleCount()).toBe(0);
      expect(await stockOf(coke.id)).toBe(3000);
      expect(await stockOf(rice.id)).toBe(10000);
    });

    it("never takes stock below zero, even across several sales", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "3" }));

      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);
      await expect(completeSale(db, shop.id, [{ productId: coke.id, quantity: 1001 }])).rejects.toBeInstanceOf(InsufficientStockError);
      await expect(
        completeSale(db, shop.id, [
          { productId: coke.id, quantity: 600 },
          { productId: coke.id, quantity: 600 },
        ]),
      ).rejects.toBeInstanceOf(InsufficientStockError);

      expect(await stockOf(coke.id)).toBe(1000);
      expect(await sumStockMovements(db, shop.id, coke.id)).toBe(1000);
      expect(await saleCount()).toBe(1);
    });

    it("refuses to sell a product that is out of stock", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "0" }));

      await expect(completeSale(db, shop.id, [{ productId: coke.id, quantity: 1 }])).rejects.toBeInstanceOf(InsufficientStockError);
      expect(await stockOf(coke.id)).toBe(0);
    });

    it("lets the last unit be sold without asking", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "3" }));

      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 3000 }]);

      expect(await stockOf(coke.id)).toBe(0);
    });

    it("reports products the sale left at or below their low stock level", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "10", lowStockLevel: "5" }));
      const rice = await addProduct(db, shop.id, productInput({ name: "Rice", openingStock: "50", lowStockLevel: "5" }));
      const soap = await addProduct(db, shop.id, productInput({ name: "Soap", openingStock: "4" }));

      const { lowStock } = await completeSale(db, shop.id, [
        { productId: coke.id, quantity: 6000 },
        { productId: rice.id, quantity: 1000 },
        { productId: soap.id, quantity: 4000 },
      ]);

      expect(lowStock.map((p) => [p.name, p.stockQuantity])).toEqual([["Coca-Cola 500ml", 4000]]);
    });
  });

  it("lists only products that can be sold when asked for those in stock", async () => {
    await addProduct(db, shop.id, productInput({ name: "In stock", openingStock: "2" }));
    await addProduct(db, shop.id, productInput({ name: "Out of stock", openingStock: "0" }));
    await addProduct(db, shop.id, productInput({ name: "Service", trackStock: false }));

    const sellable = await listProducts(db, shop.id, { status: "active", inStock: true });
    const all = await listProducts(db, shop.id, { status: "active" });

    expect(sellable.items.map((p) => p.name).sort()).toEqual(["In stock", "Service"]);
    expect(all.items).toHaveLength(3);
  });

  describe("prices", () => {
    it("keeps the price a product had when it was sold", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      await editProduct(db, shop.id, coke.id, { ...toProductFormInput(coke, "NPR"), name: "Coke", sellingPrice: "75" });

      const saved = await getSale(db, shop.id, sale.id);
      expect(saved.items[0]).toMatchObject({ productName: "Coca-Cola 500ml", unitPrice: 6000, lineTotal: 6000 });
      expect(saved.total).toBe(6000);
    });
  });

  describe("discounts", () => {
    it("saves a sale without discounts as before", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);

      expect(sale).toMatchObject({ subtotal: 12000, discount: null, discountAmount: 0, total: 12000 });
      expect(sale.items[0]).toMatchObject({ discount: null, discountAmount: 0, lineTotal: 12000 });
    });

    it("takes an amount or a percentage off a line", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const rice = await addProduct(db, shop.id, productInput({ name: "Rice", sellingPrice: "95.50", openingStock: "50" }));

      const { sale } = await completeSale(db, shop.id, [
        { productId: coke.id, quantity: 2000, discount: { type: "amount", value: 1000 } },
        { productId: rice.id, quantity: 1500, discount: { type: "percent", value: 1000 } },
      ]);

      expect(sale.items[0]).toMatchObject({ discount: { type: "amount", value: 1000 }, discountAmount: 1000, lineTotal: 11000 });
      expect(sale.items[1]).toMatchObject({ discount: { type: "percent", value: 1000 }, discountAmount: 1433, lineTotal: 12892 });
      expect(sale).toMatchObject({ subtotal: 23892, discount: null, discountAmount: 0, total: 23892 });
      expect(await getSale(db, shop.id, sale.id)).toEqual(sale);
    });

    it("takes a discount off the whole sale, after line discounts", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const lines = [{ productId: coke.id, quantity: 2000, discount: { type: "amount" as const, value: 2000 } }];

      const percent = await completeSale(db, shop.id, lines, { discount: { type: "percent", value: 500 } });
      const amount = await completeSale(db, shop.id, lines, { discount: { type: "amount", value: 250 } });

      expect(percent.sale).toMatchObject({ subtotal: 10000, discount: { type: "percent", value: 500 }, discountAmount: 500, total: 9500 });
      expect(amount.sale).toMatchObject({ subtotal: 10000, discount: { type: "amount", value: 250 }, discountAmount: 250, total: 9750 });
    });

    it("allows a discount of the full amount", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }], { discount: { type: "percent", value: 10000 } });

      expect(sale).toMatchObject({ subtotal: 6000, discountAmount: 6000, total: 0 });
    });

    it("refuses a line discount larger than the line", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      await expect(
        completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000, discount: { type: "amount", value: 6001 } }]),
      ).rejects.toThrow(/more than its amount/);
      expect(await saleCount()).toBe(0);
      expect(await stockOf(coke.id)).toBe(24000);
    });

    it("refuses a sale discount larger than the sale", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const lines = [{ productId: coke.id, quantity: 1000, discount: { type: "amount" as const, value: 1000 } }];

      await expect(completeSale(db, shop.id, lines, { discount: { type: "amount", value: 5001 } })).rejects.toThrow(/more than the total/);
      await expect(completeSale(db, shop.id, lines, { discount: { type: "amount", value: 5000 } })).resolves.toBeDefined();
      expect(await saleCount()).toBe(1);
    });

    it.each([
      ["a percentage above 100", { type: "percent" as const, value: 10001 }],
      ["a zero discount", { type: "amount" as const, value: 0 }],
      ["a negative discount", { type: "amount" as const, value: -500 }],
      ["an unknown type", { type: "bogus" as "amount", value: 500 }],
    ])("rejects %s on a line and on the sale", async (_label, discount) => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      await expect(completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000, discount }])).rejects.toBeInstanceOf(SaleError);
      await expect(completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }], { discount })).rejects.toBeInstanceOf(SaleError);
      expect(await saleCount()).toBe(0);
    });

    it("keeps the discount when the product price changes later", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000, discount: { type: "percent", value: 1000 } }]);

      await editProduct(db, shop.id, coke.id, { ...toProductFormInput(coke, "NPR"), sellingPrice: "100" });

      expect((await getSale(db, shop.id, sale.id)).items[0]).toMatchObject({ unitPrice: 6000, discountAmount: 600, lineTotal: 5400 });
    });

    it("adds up the discounts given in a day", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "100" }));
      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000, discount: { type: "amount", value: 1000 } }], {
        discount: { type: "amount", value: 500 },
      });
      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      expect(await summarizeSales(db, shop.id, dayRange())).toEqual({ count: 2, total: 16500, discount: 1500, tax: 0, returns: 0, refunded: 0 });
    });

    it("still reduces stock by the full quantity", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 4000, discount: { type: "percent", value: 5000 } }]);

      expect(await stockOf(coke.id)).toBe(20000);
    });
  });

  describe("tax", () => {
    it("adds no tax when the business has tax turned off", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);

      expect(sale).toMatchObject({ subtotal: 12000, taxRate: 0, taxAmount: 0, total: 12000 });
    });

    it("adds tax at the business rate on top of the subtotal", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 13 });
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);

      expect(sale).toMatchObject({ subtotal: 12000, discountAmount: 0, taxRate: 1300, taxAmount: 1560, total: 13560 });
      expect(sale.items[0]).toMatchObject({ unitPrice: 6000, lineTotal: 12000 });
      expect(await getSale(db, shop.id, sale.id)).toEqual(sale);
    });

    it("taxes the amount left after discounts", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 13 });
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000, discount: { type: "amount", value: 1000 } }], {
        discount: { type: "percent", value: 1000 },
      });

      expect(sale).toMatchObject({ subtotal: 11000, discountAmount: 1100, taxRate: 1300, taxAmount: 1287, total: 11187 });
    });

    it("supports a rate with decimals and rounds to the nearest minor unit", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 12.5 });
      const rice = await addProduct(db, shop.id, productInput({ name: "Rice", sellingPrice: "99.99", openingStock: "50" }));

      const { sale } = await completeSale(db, shop.id, [{ productId: rice.id, quantity: 1000 }]);

      expect(sale).toMatchObject({ subtotal: 9999, taxRate: 1250, taxAmount: 1250, total: 11249 });
    });

    it("keeps the rate a sale was made with when the business rate changes", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 13 });
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const before = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      await updateBusiness(db, shop.id, { defaultTaxRate: 5 });
      const after = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);
      await updateBusiness(db, shop.id, { taxEnabled: false });
      const off = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      expect(await getSale(db, shop.id, before.sale.id)).toMatchObject({ taxRate: 1300, taxAmount: 780, total: 6780 });
      expect(after.sale).toMatchObject({ taxRate: 500, taxAmount: 300, total: 6300 });
      expect(off.sale).toMatchObject({ taxRate: 0, taxAmount: 0, total: 6000 });
    });

    it("adds no tax when tax is on but no rate is set, or the sale is fully discounted", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: null });
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const noRate = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      await updateBusiness(db, shop.id, { defaultTaxRate: 13 });
      const free = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }], { discount: { type: "percent", value: 10000 } });

      expect(noRate.sale).toMatchObject({ taxRate: 0, taxAmount: 0, total: 6000 });
      expect(free.sale).toMatchObject({ taxRate: 0, taxAmount: 0, total: 0 });
    });

    it("uses each business's own tax setting", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 13 });
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));
      const coffee = await addProduct(db, cafe.id, productInput({ name: "Coffee", openingStock: "24" }));

      const taxed = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);
      const untaxed = await completeSale(db, cafe.id, [{ productId: coffee.id, quantity: 1000 }]);

      expect(taxed.sale.taxAmount).toBe(780);
      expect(untaxed.sale.taxAmount).toBe(0);
    });

    it("adds up the tax collected in a day", async () => {
      await updateBusiness(db, shop.id, { taxEnabled: true, defaultTaxRate: 13 });
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "100" }));
      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);
      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      expect(await summarizeSales(db, shop.id, dayRange())).toEqual({ count: 2, total: 20340, discount: 0, tax: 2340, returns: 0, refunded: 0 });
    });
  });

  describe("rejections", () => {
    it.each([
      ["an empty cart", []],
      ["a zero quantity", [{ productId: "x", quantity: 0 }]],
      ["a negative quantity", [{ productId: "x", quantity: -1000 }]],
      ["a fractional internal quantity", [{ productId: "x", quantity: 1.5 }]],
      ["a missing product id", [{ productId: "", quantity: 1000 }]],
      ["a product that does not exist", [{ productId: "missing", quantity: 1000 }]],
    ])("rejects %s without writing", async (_label, lines) => {
      await expect(completeSale(db, shop.id, lines)).rejects.toBeInstanceOf(SaleError);
      expect(await saleCount()).toBe(0);
    });

    it("rejects archived products and products from another business", async () => {
      const archived = await addProduct(db, shop.id, productInput({ openingStock: "5" }));
      await setProductArchived(db, shop.id, archived.id, true);
      const coffee = await addProduct(db, cafe.id, productInput({ name: "Coffee", openingStock: "5" }));

      await expect(completeSale(db, shop.id, [{ productId: archived.id, quantity: 1000 }])).rejects.toThrow(/archived/);
      await expect(completeSale(db, shop.id, [{ productId: coffee.id, quantity: 1000 }])).rejects.toBeInstanceOf(SaleError);
      expect(await saleCount()).toBe(0);
      expect(await stockOf(coffee.id)).toBe(5000);
    });

    it("writes nothing when a later line fails", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "24" }));

      await expect(
        completeSale(db, shop.id, [
          { productId: coke.id, quantity: 1000 },
          { productId: "missing", quantity: 1000 },
        ]),
      ).rejects.toBeInstanceOf(SaleError);

      expect(await saleCount()).toBe(0);
      expect(await stockOf(coke.id)).toBe(24000);
      expect((await listStockHistory(db, shop.id, coke.id)).items).toHaveLength(1);
    });
  });

  describe("reading sales", () => {
    it("lists a business's own sales newest first and pages them", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "100" }));
      const coffee = await addProduct(db, cafe.id, productInput({ name: "Coffee", openingStock: "100" }));
      for (let i = 0; i < 5; i += 1) await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);
      await completeSale(db, cafe.id, [{ productId: coffee.id, quantity: 1000 }]);

      const first = await listSales(db, shop.id, { limit: 3 });
      const second = await listSales(db, shop.id, { limit: 3, offset: 3 });

      expect(first.items.map((s) => s.saleNumber)).toEqual([5, 4, 3]);
      expect(first.hasMore).toBe(true);
      expect(second.items.map((s) => s.saleNumber)).toEqual([2, 1]);
      expect(second.hasMore).toBe(false);
      expect(await saleCount(cafe.id)).toBe(1);
    });

    it("does not show a sale to another business", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "10" }));
      const { sale } = await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      await expect(getSale(db, cafe.id, sale.id)).rejects.toBeInstanceOf(SaleNotFoundError);
      await expect(getSale(db, shop.id, "missing")).rejects.toBeInstanceOf(SaleNotFoundError);
    });

    it("totals the sales of a day", async () => {
      const coke = await addProduct(db, shop.id, productInput({ openingStock: "100" }));
      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 2000 }]);
      await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);

      const today = dayRange();
      const tomorrow = dayRange(new Date(Date.now() + 24 * 60 * 60 * 1000));

      expect(await summarizeSales(db, shop.id, today)).toEqual({ count: 2, total: 18000, discount: 0, tax: 0, returns: 0, refunded: 0 });
      expect(await summarizeSales(db, shop.id, tomorrow)).toEqual({ count: 0, total: 0, discount: 0, tax: 0, returns: 0, refunded: 0 });
      expect(await summarizeSales(db, cafe.id, today)).toEqual({ count: 0, total: 0, discount: 0, tax: 0, returns: 0, refunded: 0 });
    });
  });

  it("keeps sold products from being deleted", async () => {
    const coke = await addProduct(db, shop.id, productInput({ trackStock: false }));
    await completeSale(db, shop.id, [{ productId: coke.id, quantity: 1000 }]);
    await setProductArchived(db, shop.id, coke.id, true);

    await expect(removeProduct(db, shop.id, coke.id)).rejects.toBeInstanceOf(ProductInUseError);
  });
});
