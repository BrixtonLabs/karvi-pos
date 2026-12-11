import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import type { Business } from "@/domain/business";
import { isLowStock } from "@/domain/product";
import { newProductDefaults, productFormSchema, toProductFormInput, type ProductFormInput } from "@/features/products/schemas/product.schema";
import { addProduct, countProducts, editProduct, listProducts, setProductArchived } from "@/features/products/services/product.service";

import { lowStockAlertsEnabled, lowStockNotice } from "../low-stock";
import { NEW_STOCK_ADJUSTMENT, type StockAdjustmentInput } from "../schemas/stock-adjustment.schema";
import { adjustStock } from "../services/stock.service";

describe("low stock", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  function productInput(overrides: Partial<ProductFormInput> = {}): ProductFormInput {
    return { ...newProductDefaults(shop), name: "Coca-Cola 500ml", sellingPrice: "60", trackStock: true, ...overrides };
  }

  function remove(quantity: string, overrides: Partial<StockAdjustmentInput> = {}): StockAdjustmentInput {
    return { ...NEW_STOCK_ADJUSTMENT, direction: "remove", reason: "damaged", quantity, ...overrides };
  }

  function add(quantity: string): StockAdjustmentInput {
    return { ...NEW_STOCK_ADJUSTMENT, direction: "add", reason: "received", quantity };
  }

  async function lowNames(businessId = shop.id) {
    return (await listProducts(db, businessId, { status: "active", lowStock: true })).items.map((p) => p.name);
  }

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  describe("low stock level", () => {
    it.each([
      ["5", 5000],
      ["2.5", 2500],
      ["0", 0],
      ["", null],
    ])("saves a level of %p as %p", async (lowStockLevel, expected) => {
      const product = await addProduct(db, shop.id, productInput({ lowStockLevel }));
      expect(product.lowStockLevel).toBe(expected);
    });

    it("can be changed and cleared when editing, without touching the stock", async () => {
      const product = await addProduct(db, shop.id, productInput({ openingStock: "20", lowStockLevel: "5" }));

      const raised = await editProduct(db, shop.id, product.id, { ...toProductFormInput(product, "NPR"), lowStockLevel: "8.5" });
      expect(raised).toMatchObject({ lowStockLevel: 8500, stockQuantity: 20000 });
      expect(toProductFormInput(raised, "NPR").lowStockLevel).toBe("8.5");

      const cleared = await editProduct(db, shop.id, product.id, { ...toProductFormInput(raised, "NPR"), lowStockLevel: "" });
      expect(cleared).toMatchObject({ lowStockLevel: null, stockQuantity: 20000 });
      expect(toProductFormInput(cleared, "NPR").lowStockLevel).toBe("");
    });

    it.each(["-1", "1.2345", "five"])("rejects a level of %p", (lowStockLevel) => {
      expect(productFormSchema("NPR").safeParse(productInput({ lowStockLevel })).success).toBe(false);
    });
  });

  describe("which products are low", () => {
    it("counts a product as low at or below its level, and never without one", () => {
      const base = { isActive: true, trackStock: true, stockQuantity: 5000, lowStockLevel: 5000 };

      expect(isLowStock(base)).toBe(true);
      expect(isLowStock({ ...base, stockQuantity: 4999 })).toBe(true);
      expect(isLowStock({ ...base, stockQuantity: 0, lowStockLevel: 0 })).toBe(true);
      expect(isLowStock({ ...base, stockQuantity: 5001 })).toBe(false);
      expect(isLowStock({ ...base, lowStockLevel: null })).toBe(false);
      expect(isLowStock({ ...base, trackStock: false })).toBe(false);
      expect(isLowStock({ ...base, isActive: false })).toBe(false);
    });

    it("filters and counts low stock products for one business only", async () => {
      await addProduct(db, shop.id, productInput({ name: "Plenty", openingStock: "50", lowStockLevel: "5" }));
      await addProduct(db, shop.id, productInput({ name: "At level", openingStock: "5", lowStockLevel: "5" }));
      await addProduct(db, shop.id, productInput({ name: "Below level", openingStock: "1", lowStockLevel: "5" }));
      await addProduct(db, shop.id, productInput({ name: "Empty, no level" }));
      await addProduct(db, shop.id, productInput({ name: "Untracked", trackStock: false, lowStockLevel: "5" }));
      const archived = await addProduct(db, shop.id, productInput({ name: "Archived", openingStock: "1", lowStockLevel: "5" }));
      await setProductArchived(db, shop.id, archived.id, true);
      await addProduct(db, cafe.id, productInput({ name: "Cafe beans", openingStock: "1", lowStockLevel: "5" }));

      expect(await lowNames()).toEqual(["At level", "Below level"]);
      expect(await countProducts(db, shop.id)).toEqual({ active: 5, archived: 1, lowStock: 2 });
      expect(await lowNames(cafe.id)).toEqual(["Cafe beans"]);
      expect((await countProducts(db, cafe.id)).lowStock).toBe(1);
    });

    it("combines the low stock filter with search", async () => {
      await addProduct(db, shop.id, productInput({ name: "Coke", openingStock: "1", lowStockLevel: "5" }));
      await addProduct(db, shop.id, productInput({ name: "Sprite", openingStock: "1", lowStockLevel: "5" }));
      await addProduct(db, shop.id, productInput({ name: "Coke Zero", openingStock: "30", lowStockLevel: "5" }));

      const found = await listProducts(db, shop.id, { status: "active", lowStock: true, search: "coke" });

      expect(found.items.map((p) => p.name)).toEqual(["Coke"]);
    });
  });

  describe("when an adjustment leaves a product low", () => {
    it("alerts every time stock is removed and the product is at or below its level", async () => {
      const product = await addProduct(db, shop.id, productInput({ openingStock: "10", lowStockLevel: "5" }));

      expect((await adjustStock(db, shop.id, product.id, remove("4"))).lowStockAlert).toBe(false);
      expect((await adjustStock(db, shop.id, product.id, remove("1"))).lowStockAlert).toBe(true);
      expect((await adjustStock(db, shop.id, product.id, remove("2"))).lowStockAlert).toBe(true);
      expect((await adjustStock(db, shop.id, product.id, remove("3", { reason: "expired" }))).lowStockAlert).toBe(true);
    });

    it("alerts for a product that was already low before the level was set", async () => {
      const product = await addProduct(db, shop.id, productInput({ openingStock: "3" }));
      await editProduct(db, shop.id, product.id, { ...toProductFormInput(product, "NPR"), lowStockLevel: "5" });

      expect((await adjustStock(db, shop.id, product.id, remove("1"))).lowStockAlert).toBe(true);
    });

    it("does not alert when stock is added, even if the product is still low", async () => {
      const product = await addProduct(db, shop.id, productInput({ openingStock: "1", lowStockLevel: "5" }));

      expect((await adjustStock(db, shop.id, product.id, add("1"))).lowStockAlert).toBe(false);
      expect((await adjustStock(db, shop.id, product.id, add("20"))).lowStockAlert).toBe(false);
    });

    it("never alerts for products without a level", async () => {
      const product = await addProduct(db, shop.id, productInput({ openingStock: "3" }));

      expect((await adjustStock(db, shop.id, product.id, remove("3"))).lowStockAlert).toBe(false);
    });
  });

  describe("alert settings", () => {
    it("needs both stock tracking and low stock alerts on for the business", () => {
      expect(lowStockAlertsEnabled({ stockTrackingEnabled: true, lowStockAlertEnabled: true })).toBe(true);
      expect(lowStockAlertsEnabled({ stockTrackingEnabled: true, lowStockAlertEnabled: false })).toBe(false);
      expect(lowStockAlertsEnabled({ stockTrackingEnabled: false, lowStockAlertEnabled: true })).toBe(false);
      expect(lowStockAlertsEnabled(null)).toBe(false);
    });
  });

  describe("notification message", () => {
    it("says how much is left and what the level is", () => {
      expect(lowStockNotice({ name: "Coca-Cola 500ml", stockQuantity: 3000, lowStockLevel: 5000, unitSymbol: "pcs" })).toEqual({
        title: "Low stock: Coca-Cola 500ml",
        body: "Only 3 pcs left. Your low stock level is 5 pcs. Time to reorder.",
      });
    });

    it("handles fractional quantities and products without a unit symbol", () => {
      expect(lowStockNotice({ name: "Rice", stockQuantity: 2500, lowStockLevel: 10000, unitSymbol: "kg" }).body).toBe(
        "Only 2.5 kg left. Your low stock level is 10 kg. Time to reorder.",
      );
      expect(lowStockNotice({ name: "Rice", stockQuantity: 2000, lowStockLevel: 4000, unitSymbol: null }).body).toBe(
        "Only 2 left. Your low stock level is 4. Time to reorder.",
      );
    });

    it("says the product has run out when nothing is left", () => {
      expect(lowStockNotice({ name: "Coca-Cola 500ml", stockQuantity: 0, lowStockLevel: 5000, unitSymbol: "pcs" })).toEqual({
        title: "Out of stock: Coca-Cola 500ml",
        body: "Coca-Cola 500ml has run out. Restock it so you don't miss sales.",
      });
    });
  });
});
