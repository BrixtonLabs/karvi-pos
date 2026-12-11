import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import { getProductById } from "@/database/repositories/product.repository";
import { sumStockMovements } from "@/database/repositories/stock-movement.repository";
import type { Business } from "@/domain/business";
import type { ProductWithRelations } from "@/domain/product";
import { newProductDefaults, toProductFormInput, type ProductFormInput } from "@/features/products/schemas/product.schema";
import {
  addProduct,
  editProduct,
  ProductInUseError,
  ProductNotFoundError,
  removeProduct,
  setProductArchived,
} from "@/features/products/services/product.service";

import { NEW_STOCK_ADJUSTMENT, type StockAdjustmentInput } from "../schemas/stock-adjustment.schema";
import { adjustStock, listStockHistory, StockAdjustmentError } from "../services/stock.service";

describe("stock service", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  function productInput(overrides: Partial<ProductFormInput> = {}): ProductFormInput {
    return { ...newProductDefaults(shop), name: "Coca-Cola 500ml", sellingPrice: "60", trackStock: true, ...overrides };
  }

  function adjustment(overrides: Partial<StockAdjustmentInput> = {}): StockAdjustmentInput {
    return { ...NEW_STOCK_ADJUSTMENT, quantity: "5", ...overrides };
  }

  async function expectAdjustmentError(promise: Promise<unknown>, field: "quantity" | null, message: RegExp) {
    const error = await promise.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(StockAdjustmentError);
    expect((error as StockAdjustmentError).field).toBe(field);
    expect((error as Error).message).toMatch(message);
  }

  async function expectUnchanged(product: ProductWithRelations, movements: number) {
    expect((await getProductById(db, product.id))?.stockQuantity).toBe(product.stockQuantity);
    expect((await listStockHistory(db, product.businessId, product.id, { limit: 50 })).items).toHaveLength(movements);
  }

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  it("records the opening stock as the first movement", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "12" }));

    const history = await listStockHistory(db, shop.id, product.id);

    expect(history.items).toHaveLength(1);
    expect(history.items[0]).toMatchObject({
      businessId: shop.id,
      productId: product.id,
      reason: "opening",
      quantityChange: 12000,
      quantityAfter: 12000,
      note: null,
    });
  });

  it("records no movement when a product starts with no stock", async () => {
    const empty = await addProduct(db, shop.id, productInput());
    const untracked = await addProduct(db, shop.id, productInput({ name: "Phone repair", trackStock: false, openingStock: "9" }));

    expect((await listStockHistory(db, shop.id, empty.id)).items).toEqual([]);
    expect((await listStockHistory(db, shop.id, untracked.id)).items).toEqual([]);
  });

  it("adds stock with a reason and a note", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "10" }));

    const { product: updated, movement } = await adjustStock(
      db,
      shop.id,
      product.id,
      adjustment({ quantity: "2.5", reason: "received", note: "  Delivery from supplier  " }),
    );

    expect(updated.stockQuantity).toBe(12500);
    expect(movement).toMatchObject({ reason: "received", quantityChange: 2500, quantityAfter: 12500, note: "Delivery from supplier" });
    expect((await getProductById(db, product.id))?.stockQuantity).toBe(12500);
  });

  it.each(["damaged", "expired", "lost", "correction"] as const)("removes stock as %s", async (reason) => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "10" }));

    const { product: updated, movement } = await adjustStock(db, shop.id, product.id, adjustment({ direction: "remove", quantity: "4", reason }));

    expect(updated.stockQuantity).toBe(6000);
    expect(movement).toMatchObject({ reason, quantityChange: -4000, quantityAfter: 6000, note: null });
  });

  it("lets a correction go either way", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "10" }));

    await adjustStock(db, shop.id, product.id, adjustment({ direction: "add", quantity: "1", reason: "correction" }));
    const { product: updated } = await adjustStock(db, shop.id, product.id, adjustment({ direction: "remove", quantity: "3", reason: "correction" }));

    expect(updated.stockQuantity).toBe(8000);
  });

  it("allows removing all the stock but never more", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "3", unitId: "unit_kilogram" }));

    await expectAdjustmentError(
      adjustStock(db, shop.id, product.id, adjustment({ direction: "remove", quantity: "3.001", reason: "damaged" })),
      "quantity",
      /only have 3 kg/,
    );
    await expectUnchanged(product, 1);

    const { product: emptied } = await adjustStock(db, shop.id, product.id, adjustment({ direction: "remove", quantity: "3", reason: "damaged" }));
    expect(emptied.stockQuantity).toBe(0);
  });

  it("keeps history newest first and always adding up to the stock on hand", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "20" }));
    await adjustStock(db, shop.id, product.id, adjustment({ quantity: "30", reason: "received" }));
    await adjustStock(db, shop.id, product.id, adjustment({ direction: "remove", quantity: "4.5", reason: "expired" }));
    await adjustStock(db, shop.id, product.id, adjustment({ direction: "remove", quantity: "0.5", reason: "lost" }));

    const history = await listStockHistory(db, shop.id, product.id);
    const current = await getProductById(db, product.id);

    expect(history.items.map((m) => m.reason)).toEqual(["lost", "expired", "received", "opening"]);
    expect(history.items.map((m) => m.quantityAfter)).toEqual([45000, 45500, 50000, 20000]);
    expect(current?.stockQuantity).toBe(45000);
    expect(await sumStockMovements(db, shop.id, product.id)).toBe(45000);
  });

  it("pages through long histories", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "1" }));
    for (let i = 0; i < 12; i += 1) await adjustStock(db, shop.id, product.id, adjustment({ quantity: "1" }));

    const first = await listStockHistory(db, shop.id, product.id, { limit: 10 });
    const second = await listStockHistory(db, shop.id, product.id, { limit: 10, offset: 10 });

    expect(first.items).toHaveLength(10);
    expect(first.hasMore).toBe(true);
    expect(second.items).toHaveLength(3);
    expect(second.hasMore).toBe(false);
    expect(second.items.at(-1)?.reason).toBe("opening");
  });

  it("does not change stock when a product is edited", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "7" }));

    const edited = await editProduct(db, shop.id, product.id, { ...toProductFormInput(product, "NPR"), name: "Coke", openingStock: "50" });

    expect(edited.stockQuantity).toBe(7000);
    expect((await listStockHistory(db, shop.id, product.id)).items).toHaveLength(1);
  });

  it.each([
    ["an empty quantity", { quantity: "" }],
    ["a zero quantity", { quantity: "0" }],
    ["a negative quantity", { quantity: "-2" }],
    ["too many decimals", { quantity: "1.2345" }],
    ["a reason that adds stock when removing", { direction: "remove" as const, reason: "received" as const }],
    ["a reason that removes stock when adding", { direction: "add" as const, reason: "damaged" as const }],
    ["the opening reason", { reason: "opening" as const }],
    ["an unknown reason", { reason: "stolen" as StockAdjustmentInput["reason"] }],
    ["a note over 200 characters", { note: "x".repeat(201) }],
  ])("rejects %s without writing", async (_label, overrides) => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "10" }));

    await expect(adjustStock(db, shop.id, product.id, adjustment(overrides))).rejects.toThrow();
    await expectUnchanged(product, 1);
  });

  it("refuses products that do not track stock or are archived", async () => {
    const untracked = await addProduct(db, shop.id, productInput({ name: "Phone repair", trackStock: false }));
    const archived = await addProduct(db, shop.id, productInput({ name: "Old stock", openingStock: "2" }));
    await setProductArchived(db, shop.id, archived.id, true);

    await expectAdjustmentError(adjustStock(db, shop.id, untracked.id, adjustment()), null, /tracking is off/);
    await expectAdjustmentError(adjustStock(db, shop.id, archived.id, adjustment()), null, /archived/);
    await expectUnchanged(untracked, 0);
    await expectUnchanged(archived, 1);
  });

  it("keeps each business's stock and history separate", async () => {
    const product = await addProduct(db, shop.id, productInput({ openingStock: "10" }));

    await expect(adjustStock(db, cafe.id, product.id, adjustment())).rejects.toBeInstanceOf(ProductNotFoundError);
    await expect(adjustStock(db, shop.id, "missing", adjustment())).rejects.toBeInstanceOf(ProductNotFoundError);

    expect((await listStockHistory(db, cafe.id, product.id)).items).toEqual([]);
    await expectUnchanged(product, 1);
  });

  it("keeps products with stock history from being deleted", async () => {
    const withHistory = await addProduct(db, shop.id, productInput({ openingStock: "10" }));
    const withoutHistory = await addProduct(db, shop.id, productInput({ name: "Sprite 500ml" }));
    await setProductArchived(db, shop.id, withHistory.id, true);
    await setProductArchived(db, shop.id, withoutHistory.id, true);

    await expect(removeProduct(db, shop.id, withHistory.id)).rejects.toBeInstanceOf(ProductInUseError);
    await expect(removeProduct(db, shop.id, withoutHistory.id)).resolves.toBeUndefined();
    expect(await getProductById(db, withHistory.id)).not.toBeNull();
  });
});
