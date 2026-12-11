import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import { archiveCategory, createCategory, deleteCategory } from "@/database/repositories/category.repository";
import {
  archiveProduct,
  checkProductBarcodeExists,
  checkProductSkuExists,
  countProductReferences,
  createProduct,
  deleteProduct,
  getActiveProducts,
  getArchivedProducts,
  getProductById,
  getProductCounts,
  getProductsByBusiness,
  getProductWithRelations,
  restoreProduct,
  searchProducts,
  updateProduct,
} from "@/database/repositories/product.repository";
import type { NewProduct } from "@/domain/product";

import { createTestDatabase } from "./helpers/test-database";

describe("product repository", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let businessId: string;
  let otherBusinessId: string;

  function product(overrides: Partial<NewProduct> = {}): NewProduct {
    return {
      businessId,
      categoryId: null,
      unitId: "unit_piece",
      name: "Coca-Cola 500ml",
      sku: null,
      barcode: null,
      description: null,
      costPrice: 0,
      sellingPrice: 6000,
      imageUri: null,
      trackStock: true,
      ...overrides,
    };
  }

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    businessId = (await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" })).id;
    otherBusinessId = (await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" })).id;
  });

  afterEach(() => db.close());

  it("creates the products table with its indexes", async () => {
    const indexes = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'products'");
    expect(indexes.map((i) => i.name)).toEqual(
      expect.arrayContaining([
        "products_business_id_idx",
        "products_category_id_idx",
        "products_business_active_idx",
        "products_business_name_idx",
        "products_business_sku_idx",
        "products_business_barcode_idx",
      ]),
    );
  });

  it("creates a product with only the required fields", async () => {
    const created = await createProduct(db, product({ sku: "  ", barcode: "", description: " " }));
    expect(created).toMatchObject({
      businessId,
      name: "Coca-Cola 500ml",
      sku: null,
      barcode: null,
      description: null,
      imageUri: null,
      costPrice: 0,
      sellingPrice: 6000,
      trackStock: true,
      isActive: true,
    });
    expect(created.createdAt).toBe(created.updatedAt);
  });

  it("enforces unique SKU and barcode per business, ignoring case", async () => {
    await createProduct(db, product({ sku: "COKE-500", barcode: "8901234567890" }));

    await expect(createProduct(db, product({ name: "Other", sku: "coke-500" }))).rejects.toThrow(/UNIQUE/);
    await expect(createProduct(db, product({ name: "Other", barcode: "8901234567890" }))).rejects.toThrow(/UNIQUE/);
    await expect(createProduct(db, product({ name: "No codes" }))).resolves.toBeDefined();
    await expect(createProduct(db, product({ name: "No codes 2" }))).resolves.toBeDefined();
    await expect(
      createProduct(db, product({ businessId: otherBusinessId, sku: "COKE-500", barcode: "8901234567890" })),
    ).resolves.toBeDefined();
  });

  it("keeps archived products in the uniqueness check", async () => {
    const coke = await createProduct(db, product({ sku: "COKE-500" }));
    await archiveProduct(db, businessId, coke.id);
    expect(await checkProductSkuExists(db, businessId, "coke-500")).toBe(true);
    expect(await checkProductSkuExists(db, businessId, "coke-500", coke.id)).toBe(false);
    expect(await checkProductBarcodeExists(db, businessId, "123")).toBe(false);
  });

  it("rejects references to missing units, categories and businesses", async () => {
    await expect(createProduct(db, product({ unitId: "unit_missing" }))).rejects.toThrow(/FOREIGN KEY/);
    await expect(createProduct(db, product({ categoryId: "missing" }))).rejects.toThrow(/FOREIGN KEY/);
    await expect(createProduct(db, product({ businessId: "missing" }))).rejects.toThrow(/FOREIGN KEY/);
  });

  it("does not allow deleting a unit used by a product", async () => {
    await createProduct(db, product());
    await expect(db.run("DELETE FROM units WHERE id = 'unit_piece'")).rejects.toThrow(/FOREIGN KEY/);
  });

  it("keeps products when their category is archived or deleted", async () => {
    const category = await createCategory(db, { businessId, name: "Drinks" });
    const coke = await createProduct(db, product({ categoryId: category.id }));

    await archiveCategory(db, category.id);
    expect(await getProductWithRelations(db, businessId, coke.id)).toMatchObject({
      categoryId: category.id,
      categoryName: "Drinks",
      categoryActive: false,
    });

    await deleteCategory(db, category.id);
    expect(await getProductWithRelations(db, businessId, coke.id)).toMatchObject({ categoryId: null, categoryName: null });
  });

  it("loads relations for one business only", async () => {
    const coke = await createProduct(db, product());
    expect(await getProductWithRelations(db, businessId, coke.id)).toMatchObject({ unitName: "Piece", unitSymbol: "pcs" });
    expect(await getProductWithRelations(db, otherBusinessId, coke.id)).toBeNull();
  });

  it("lists, filters, searches and paginates within a business", async () => {
    const drinks = await createCategory(db, { businessId, name: "Drinks" });
    await createProduct(db, product({ name: "Sprite", categoryId: drinks.id, sku: "SPR-1" }));
    await createProduct(db, product({ name: "apple", barcode: "4006381333931" }));
    const fanta = await createProduct(db, product({ name: "Fanta", categoryId: drinks.id }));
    await createProduct(db, product({ businessId: otherBusinessId, name: "Latte" }));
    await archiveProduct(db, businessId, fanta.id);

    const names = (items: { name: string }[]) => items.map((p) => p.name);

    expect(names(await getActiveProducts(db, businessId))).toEqual(["apple", "Sprite"]);
    expect(names(await getArchivedProducts(db, businessId))).toEqual(["Fanta"]);
    expect(names(await getProductsByBusiness(db, businessId))).toEqual(["apple", "Fanta", "Sprite"]);
    expect(names(await getActiveProducts(db, businessId, { categoryId: drinks.id }))).toEqual(["Sprite"]);
    expect(names(await searchProducts(db, businessId, "spr"))).toEqual(["Sprite"]);
    expect(names(await searchProducts(db, businessId, "spr-1"))).toEqual(["Sprite"]);
    expect(names(await searchProducts(db, businessId, "333931"))).toEqual(["apple"]);
    expect(names(await searchProducts(db, businessId, "%"))).toEqual([]);
    expect(names(await searchProducts(db, businessId, "latte"))).toEqual([]);
    expect(names(await getProductsByBusiness(db, businessId, { limit: 2 }))).toEqual(["apple", "Fanta"]);
    expect(names(await getProductsByBusiness(db, businessId, { limit: 2, offset: 2 }))).toEqual(["Sprite"]);

    expect(await getProductCounts(db, businessId)).toEqual({ active: 2, archived: 1, lowStock: 0 });
    expect(await getProductCounts(db, "missing")).toEqual({ active: 0, archived: 0, lowStock: 0 });
  });

  it("updates fields while preserving identity and creation time", async () => {
    const coke = await createProduct(db, product({ imageUri: "file:///coke.jpg" }));
    await new Promise((resolve) => setTimeout(resolve, 5));

    const updated = await updateProduct(db, businessId, coke.id, { name: " Coke ", sellingPrice: 6500, imageUri: null });

    expect(updated).toMatchObject({ id: coke.id, businessId, name: "Coke", sellingPrice: 6500, imageUri: null, createdAt: coke.createdAt });
    expect(updated.updatedAt > coke.updatedAt).toBe(true);
    await expect(updateProduct(db, otherBusinessId, coke.id, { name: "Stolen" })).rejects.toThrow(/not found/);
  });

  it("archives, restores and deletes only within the owning business", async () => {
    const coke = await createProduct(db, product());

    await expect(archiveProduct(db, otherBusinessId, coke.id)).rejects.toThrow(/not found/);
    expect((await archiveProduct(db, businessId, coke.id)).isActive).toBe(false);
    expect((await restoreProduct(db, businessId, coke.id)).isActive).toBe(true);

    await expect(deleteProduct(db, otherBusinessId, coke.id)).rejects.toThrow(/not found/);
    await deleteProduct(db, businessId, coke.id);
    expect(await getProductById(db, coke.id)).toBeNull();
  });

  it("counts references from any table that points at products", async () => {
    const coke = await createProduct(db, product());
    expect(await countProductReferences(db, coke.id)).toBe(0);

    await db.exec(`CREATE TABLE quote_items (id TEXT PRIMARY KEY, product_id TEXT REFERENCES products (id))`);
    await db.run("INSERT INTO quote_items (id, product_id) VALUES ('s1', ?), ('s2', ?)", [coke.id, coke.id]);

    expect(await countProductReferences(db, coke.id)).toBe(2);
  });
});
