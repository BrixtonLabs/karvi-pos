import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness, updateBusiness } from "@/database/repositories/business.repository";
import { archiveCategory, createCategory } from "@/database/repositories/category.repository";
import { getProductById } from "@/database/repositories/product.repository";
import { archiveUnit } from "@/database/repositories/unit.repository";
import type { Business } from "@/domain/business";

import { newProductDefaults, productFormSchema, toProductFormInput, type ProductFormInput } from "../schemas/product.schema";
import {
  addProduct,
  BusinessRequiredError,
  countProducts,
  editProduct,
  getProduct,
  listProducts,
  ProductInUseError,
  ProductNotFoundError,
  ProductValidationError,
  removeProduct,
  setProductArchived,
} from "../services/product.service";

describe("product service", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  function input(overrides: Partial<ProductFormInput> = {}): ProductFormInput {
    return { ...newProductDefaults(shop), name: "Coca-Cola 500ml", sellingPrice: "60", ...overrides };
  }

  async function expectFieldError(promise: Promise<unknown>, field: string, message?: RegExp) {
    const error = await promise.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProductValidationError);
    expect((error as ProductValidationError).field).toBe(field);
    if (message) expect((error as Error).message).toMatch(message);
  }

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  describe("form schema", () => {
    const schema = productFormSchema("NPR");

    it("converts prices to minor units and defaults the cost price to zero", () => {
      expect(schema.parse(input({ sellingPrice: "100.50", costPrice: "" }))).toMatchObject({ sellingPrice: 10050, costPrice: 0 });
    });

    it.each([
      ["a missing name", { name: " " }, "name"],
      ["a one-letter name", { name: "A" }, "name"],
      ["a missing selling price", { sellingPrice: "" }, "sellingPrice"],
      ["a negative selling price", { sellingPrice: "-5" }, "sellingPrice"],
      ["too many decimals", { sellingPrice: "10.555" }, "sellingPrice"],
      ["an invalid cost price", { costPrice: "abc" }, "costPrice"],
      ["a long SKU", { sku: "x".repeat(51) }, "sku"],
      ["a long barcode", { barcode: "1".repeat(101) }, "barcode"],
      ["a long description", { description: "x".repeat(501) }, "description"],
      ["a missing unit", { unitId: "" }, "unitId"],
    ])("rejects %s", (_label, overrides, field) => {
      const result = schema.safeParse(input(overrides as Partial<ProductFormInput>));
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.path[0])).toEqual([field]);
    });

    it("never fails because there is no image", () => {
      expect(schema.safeParse(input({ imageUri: null })).success).toBe(true);
    });

    it("defaults track stock to the business setting", () => {
      expect(newProductDefaults({ stockTrackingEnabled: true }).trackStock).toBe(true);
      expect(newProductDefaults({ stockTrackingEnabled: false }).trackStock).toBe(false);
    });
  });

  describe("stock quantity", () => {
    it.each([
      ["12", 12000],
      ["2.5", 2500],
      ["0.125", 125],
      ["", 0],
    ])("stores an opening stock of %p as %p thousandths", async (openingStock, expected) => {
      const product = await addProduct(db, shop.id, input({ trackStock: true, openingStock }));

      expect(product.stockQuantity).toBe(expected);
      expect((await getProductById(db, product.id))?.stockQuantity).toBe(expected);
      expect((await listProducts(db, shop.id, {})).items[0].stockQuantity).toBe(expected);
    });

    it("ignores the opening stock when the product does not track stock", async () => {
      const product = await addProduct(db, shop.id, input({ trackStock: false, openingStock: "40" }));

      expect(product).toMatchObject({ trackStock: false, stockQuantity: 0 });
    });

    it.each(["-1", "1.2345", "ten", "1,000"])("rejects an opening stock of %p without writing", async (openingStock) => {
      await expect(addProduct(db, shop.id, input({ trackStock: true, openingStock }))).rejects.toThrow();
      expect(await countProducts(db, shop.id)).toEqual({ active: 0, archived: 0, lowStock: 0 });
    });

    it("keeps the stock quantity when a product is edited, archived or restored", async () => {
      const created = await addProduct(db, shop.id, input({ trackStock: true, openingStock: "8" }));

      const edited = await editProduct(db, shop.id, created.id, {
        ...toProductFormInput(created, "NPR"),
        name: "Coke",
        openingStock: "99",
      });
      expect(edited).toMatchObject({ name: "Coke", stockQuantity: 8000 });

      const untracked = await editProduct(db, shop.id, created.id, { ...toProductFormInput(edited, "NPR"), trackStock: false });
      expect(untracked).toMatchObject({ trackStock: false, stockQuantity: 8000 });

      await setProductArchived(db, shop.id, created.id, true);
      expect(await setProductArchived(db, shop.id, created.id, false)).toMatchObject({ stockQuantity: 8000 });
    });

    it("keeps each business's stock separate", async () => {
      await addProduct(db, shop.id, input({ trackStock: true, openingStock: "5" }));
      const other = await addProduct(db, cafe.id, input({ trackStock: true, openingStock: "70" }));

      expect((await listProducts(db, shop.id, {})).items.map((p) => p.stockQuantity)).toEqual([5000]);
      expect((await getProduct(db, cafe.id, other.id)).stockQuantity).toBe(70000);
    });
  });

  it("creates a product with all fields", async () => {
    const drinks = await createCategory(db, { businessId: shop.id, name: "Drinks" });
    const product = await addProduct(
      db,
      shop.id,
      input({
        categoryId: drinks.id,
        unitId: "unit_bottle",
        description: "Chilled",
        sku: " COKE-500 ",
        barcode: "8901234567890",
        costPrice: "45.25",
        sellingPrice: "60",
        trackStock: false,
        imageUri: "file:///photos/coke.jpg",
      }),
    );

    expect(product).toMatchObject({
      businessId: shop.id,
      name: "Coca-Cola 500ml",
      categoryName: "Drinks",
      unitSymbol: "bottle",
      sku: "COKE-500",
      costPrice: 4525,
      sellingPrice: 6000,
      trackStock: false,
      imageUri: "file:///photos/coke.jpg",
    });
  });

  it("creates a product with only the required fields", async () => {
    const product = await addProduct(db, shop.id, input());
    expect(product).toMatchObject({ categoryId: null, sku: null, barcode: null, description: null, imageUri: null, costPrice: 0 });
  });

  it("uses the business currency when parsing prices", async () => {
    await updateBusiness(db, shop.id, { currency: "USD" });
    expect((await addProduct(db, shop.id, input({ sellingPrice: "1.99" }))).sellingPrice).toBe(199);
  });

  it("refuses to save without an existing business", async () => {
    await expect(addProduct(db, "missing", input())).rejects.toBeInstanceOf(BusinessRequiredError);
  });

  it("prevents duplicate SKUs and barcodes, including archived products", async () => {
    const coke = await addProduct(db, shop.id, input({ sku: "COKE-500", barcode: "111" }));
    await setProductArchived(db, shop.id, coke.id, true);

    await expectFieldError(addProduct(db, shop.id, input({ name: "Pepsi", sku: "coke-500" })), "sku", /archived product "Coca-Cola 500ml"/);
    await expectFieldError(addProduct(db, shop.id, input({ name: "Pepsi", barcode: "111" })), "barcode");
    await expect(addProduct(db, cafe.id, input({ sku: "COKE-500", barcode: "111" }))).resolves.toBeDefined();
  });

  it("only allows active categories from the same business", async () => {
    const cafeCategory = await createCategory(db, { businessId: cafe.id, name: "Coffee" });
    const archived = await createCategory(db, { businessId: shop.id, name: "Old" });
    await archiveCategory(db, archived.id);

    await expectFieldError(addProduct(db, shop.id, input({ categoryId: cafeCategory.id })), "categoryId");
    await expectFieldError(addProduct(db, shop.id, input({ categoryId: archived.id })), "categoryId", /archived/);
    await expectFieldError(addProduct(db, shop.id, input({ categoryId: "missing" })), "categoryId");
  });

  it("only allows active units", async () => {
    await archiveUnit(db, "unit_carton");
    await expectFieldError(addProduct(db, shop.id, input({ unitId: "unit_carton" })), "unitId");
    await expectFieldError(addProduct(db, shop.id, input({ unitId: "unit_missing" })), "unitId");
  });

  describe("editing", () => {
    it("updates fields and keeps id, business and creation time", async () => {
      const drinks = await createCategory(db, { businessId: shop.id, name: "Drinks" });
      const created = await addProduct(db, shop.id, input({ imageUri: "file:///coke.jpg" }));
      await new Promise((resolve) => setTimeout(resolve, 5));

      const edited = await editProduct(db, shop.id, created.id, {
        ...toProductFormInput(created, "NPR"),
        name: "Coke",
        sellingPrice: "65.50",
        costPrice: "50",
        categoryId: drinks.id,
        unitId: "unit_bottle",
      });

      expect(edited).toMatchObject({
        id: created.id,
        businessId: shop.id,
        createdAt: created.createdAt,
        name: "Coke",
        sellingPrice: 6550,
        costPrice: 5000,
        categoryName: "Drinks",
        unitSymbol: "bottle",
        imageUri: "file:///coke.jpg",
      });
      expect(edited.updatedAt > created.updatedAt).toBe(true);
      expect((await countProducts(db, shop.id)).active).toBe(1);
    });

    it("can remove the image", async () => {
      const created = await addProduct(db, shop.id, input({ imageUri: "file:///coke.jpg" }));
      const edited = await editProduct(db, shop.id, created.id, { ...toProductFormInput(created, "NPR"), imageUri: null });
      expect(edited.imageUri).toBeNull();
    });

    it("keeps an archived category that was already assigned but refuses to switch to one", async () => {
      const drinks = await createCategory(db, { businessId: shop.id, name: "Drinks" });
      const old = await createCategory(db, { businessId: shop.id, name: "Old" });
      const created = await addProduct(db, shop.id, input({ categoryId: drinks.id }));
      await archiveCategory(db, drinks.id);
      await archiveCategory(db, old.id);

      const kept = await editProduct(db, shop.id, created.id, { ...toProductFormInput(created, "NPR"), name: "Coke" });
      expect(kept).toMatchObject({ categoryId: drinks.id, categoryActive: false });

      await expectFieldError(
        editProduct(db, shop.id, created.id, { ...toProductFormInput(created, "NPR"), categoryId: old.id }),
        "categoryId",
      );
    });

    it("allows keeping its own SKU but not another product's", async () => {
      const coke = await addProduct(db, shop.id, input({ sku: "COKE" }));
      await addProduct(db, shop.id, input({ name: "Pepsi", sku: "PEPSI" }));

      await expect(editProduct(db, shop.id, coke.id, { ...toProductFormInput(coke, "NPR"), name: "Coke" })).resolves.toBeDefined();
      await expectFieldError(editProduct(db, shop.id, coke.id, { ...toProductFormInput(coke, "NPR"), sku: "pepsi" }), "sku");
    });

    it("refuses to edit another business's product", async () => {
      const latte = await addProduct(db, cafe.id, input({ name: "Latte" }));
      await expect(editProduct(db, shop.id, latte.id, input())).rejects.toBeInstanceOf(ProductNotFoundError);
      expect((await getProductById(db, latte.id))?.name).toBe("Latte");
    });
  });

  describe("listing", () => {
    it("pages through products and isolates businesses", async () => {
      for (const name of ["Apple", "Banana", "Cherry"]) await addProduct(db, shop.id, input({ name }));
      await addProduct(db, cafe.id, input({ name: "Latte" }));

      const first = await listProducts(db, shop.id, { status: "active", limit: 2 });
      expect(first.items.map((p) => p.name)).toEqual(["Apple", "Banana"]);
      expect(first.hasMore).toBe(true);

      const second = await listProducts(db, shop.id, { status: "active", limit: 2, offset: 2 });
      expect(second.items.map((p) => p.name)).toEqual(["Cherry"]);
      expect(second.hasMore).toBe(false);

      expect((await listProducts(db, cafe.id, { status: "active" })).items.map((p) => p.name)).toEqual(["Latte"]);
      await expect(getProduct(db, shop.id, (await listProducts(db, cafe.id, {})).items[0].id)).rejects.toBeInstanceOf(
        ProductNotFoundError,
      );
    });
  });

  describe("archive, restore and delete", () => {
    it("archives and restores", async () => {
      const coke = await addProduct(db, shop.id, input());

      await setProductArchived(db, shop.id, coke.id, true);
      expect((await listProducts(db, shop.id, { status: "active" })).items).toHaveLength(0);
      expect(await countProducts(db, shop.id)).toEqual({ active: 0, archived: 1, lowStock: 0 });

      await setProductArchived(db, shop.id, coke.id, false);
      expect((await listProducts(db, shop.id, { status: "active" })).items.map((p) => p.id)).toEqual([coke.id]);
    });

    it("refuses to restore when another product now uses the same SKU", async () => {
      const coke = await addProduct(db, shop.id, input({ sku: "COKE" }));
      await setProductArchived(db, shop.id, coke.id, true);
      await db.exec("DROP INDEX products_business_sku_idx");
      await addProduct(db, shop.id, input({ name: "New Coke" })).then((p) => db.run("UPDATE products SET sku = 'COKE' WHERE id = ?", [p.id]));

      await expectFieldError(setProductArchived(db, shop.id, coke.id, false), "sku", /New Coke/);
      expect((await getProductById(db, coke.id))?.isActive).toBe(false);
    });

    it("deletes a product nothing refers to", async () => {
      const coke = await addProduct(db, shop.id, input());
      await removeProduct(db, shop.id, coke.id);
      expect(await getProductById(db, coke.id)).toBeNull();
    });

    it("refuses to delete a product with history or from another business", async () => {
      const coke = await addProduct(db, shop.id, input());
      await expect(removeProduct(db, cafe.id, coke.id)).rejects.toBeInstanceOf(ProductNotFoundError);

      await db.exec("CREATE TABLE quote_items (id TEXT PRIMARY KEY, product_id TEXT REFERENCES products (id))");
      await db.run("INSERT INTO quote_items (id, product_id) VALUES ('s1', ?)", [coke.id]);

      await expect(removeProduct(db, shop.id, coke.id)).rejects.toBeInstanceOf(ProductInUseError);
      expect(await getProductById(db, coke.id)).not.toBeNull();
    });
  });
});
