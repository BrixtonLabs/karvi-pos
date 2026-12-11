import { getBusinessById } from "@/database/repositories/business.repository";
import { getCategoryById } from "@/database/repositories/category.repository";
import {
  archiveProduct,
  countProductReferences,
  createProduct,
  deleteProduct,
  findProductByBarcode,
  findProductBySku,
  getProductCounts,
  getProductsByBusiness,
  getProductWithRelations,
  restoreProduct,
  updateProduct,
} from "@/database/repositories/product.repository";
import { createStockMovement } from "@/database/repositories/stock-movement.repository";
import { getUnitById } from "@/database/repositories/unit.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import type { Business } from "@/domain/business";
import type { Product, ProductCounts, ProductQuery, ProductWithRelations } from "@/domain/product";

import { productFormSchema, type ProductFormInput, type ProductFormValues } from "../schemas/product.schema";

export type ProductField = "sku" | "barcode" | "categoryId" | "unitId" | "openingStock" | "lowStockLevel";

export class ProductValidationError extends Error {
  constructor(
    readonly field: ProductField,
    message: string,
  ) {
    super(message);
    this.name = "ProductValidationError";
  }
}

export class ProductNotFoundError extends Error {
  constructor() {
    super("This product no longer exists.");
    this.name = "ProductNotFoundError";
  }
}

export class ProductInUseError extends Error {
  constructor(readonly references: number) {
    super("This product is used in your sales or stock history, so it can't be deleted. Archive it instead.");
    this.name = "ProductInUseError";
  }
}

export class BusinessRequiredError extends Error {
  constructor() {
    super("No active business. Set up your business first.");
    this.name = "BusinessRequiredError";
  }
}

async function requireBusiness(db: SqlExecutor, businessId: string): Promise<Business> {
  const business = await getBusinessById(db, businessId);
  if (!business) throw new BusinessRequiredError();
  return business;
}

async function getOwnedProduct(db: SqlExecutor, businessId: string, id: string): Promise<ProductWithRelations> {
  const product = await getProductWithRelations(db, businessId, id);
  if (!product) throw new ProductNotFoundError();
  return product;
}

function productLabel(product: Product) {
  return product.isActive ? `"${product.name}"` : `the archived product "${product.name}"`;
}

async function assertIdentifiersAvailable(
  db: SqlExecutor,
  businessId: string,
  values: Pick<ProductFormValues, "sku" | "barcode">,
  excludeId?: string,
) {
  const skuOwner = await findProductBySku(db, businessId, values.sku, excludeId);
  if (skuOwner) throw new ProductValidationError("sku", `This SKU is already used by ${productLabel(skuOwner)}.`);

  const barcodeOwner = await findProductByBarcode(db, businessId, values.barcode, excludeId);
  if (barcodeOwner) throw new ProductValidationError("barcode", `This barcode is already used by ${productLabel(barcodeOwner)}.`);
}

async function assertCategoryAssignable(db: SqlExecutor, businessId: string, categoryId: string | null, current?: string | null) {
  if (!categoryId || categoryId === current) return;
  const category = await getCategoryById(db, categoryId);
  if (!category || category.businessId !== businessId) {
    throw new ProductValidationError("categoryId", "Choose a category from this business.");
  }
  if (!category.isActive) {
    throw new ProductValidationError("categoryId", `"${category.name}" is archived. Restore it or choose another category.`);
  }
}

async function assertUnitAssignable(db: SqlExecutor, unitId: string, current?: string | null) {
  if (unitId === current) return;
  const unit = await getUnitById(db, unitId);
  if (!unit) throw new ProductValidationError("unitId", "Choose a valid unit.");
  if (!unit.isActive) throw new ProductValidationError("unitId", `"${unit.name}" is no longer available. Choose another unit.`);
}

function translateConstraintError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  if (/products_business_sku_idx|products\.sku/.test(message)) {
    throw new ProductValidationError("sku", "This SKU is already used by another product.");
  }
  if (/products_business_barcode_idx|products\.barcode/.test(message)) {
    throw new ProductValidationError("barcode", "This barcode is already used by another product.");
  }
  throw error;
}

function toChanges(values: ProductFormValues) {
  return {
    categoryId: values.categoryId,
    unitId: values.unitId,
    name: values.name,
    sku: values.sku || null,
    barcode: values.barcode || null,
    description: values.description || null,
    costPrice: values.costPrice,
    sellingPrice: values.sellingPrice,
    imageUri: values.imageUri,
    trackStock: values.trackStock,
    lowStockLevel: values.lowStockLevel,
  };
}

export type ProductPage = {
  items: ProductWithRelations[];
  hasMore: boolean;
};

export async function listProducts(db: Database, businessId: string, query: ProductQuery): Promise<ProductPage> {
  const limit = query.limit ?? 30;
  const rows = await getProductsByBusiness(db, businessId, { ...query, limit: limit + 1 });
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export function countProducts(db: Database, businessId: string): Promise<ProductCounts> {
  return getProductCounts(db, businessId);
}

export function getProduct(db: Database, businessId: string, id: string): Promise<ProductWithRelations> {
  return getOwnedProduct(db, businessId, id);
}

export async function addProduct(db: Database, businessId: string, input: ProductFormInput): Promise<ProductWithRelations> {
  return db.transaction(async (tx) => {
    const business = await requireBusiness(tx, businessId);
    const values = productFormSchema(business.currency).parse(input);
    await assertCategoryAssignable(tx, businessId, values.categoryId);
    await assertUnitAssignable(tx, values.unitId);
    await assertIdentifiersAvailable(tx, businessId, values);
    const created = await createProduct(tx, {
      businessId,
      ...toChanges(values),
      stockQuantity: values.trackStock ? values.openingStock : 0,
    }).catch(translateConstraintError);
    if (created.stockQuantity > 0) {
      await createStockMovement(tx, {
        businessId,
        productId: created.id,
        reason: "opening",
        quantityChange: created.stockQuantity,
        quantityAfter: created.stockQuantity,
      });
    }
    return getOwnedProduct(tx, businessId, created.id);
  });
}

export async function editProduct(db: Database, businessId: string, id: string, input: ProductFormInput): Promise<ProductWithRelations> {
  return db.transaction(async (tx) => {
    const business = await requireBusiness(tx, businessId);
    const existing = await getOwnedProduct(tx, businessId, id);
    const values = productFormSchema(business.currency).parse(input);
    await assertCategoryAssignable(tx, businessId, values.categoryId, existing.categoryId);
    await assertUnitAssignable(tx, values.unitId, existing.unitId);
    await assertIdentifiersAvailable(tx, businessId, values, id);
    await updateProduct(tx, businessId, id, toChanges(values)).catch(translateConstraintError);
    return getOwnedProduct(tx, businessId, id);
  });
}

export async function setProductArchived(db: Database, businessId: string, id: string, archived: boolean): Promise<ProductWithRelations> {
  return db.transaction(async (tx) => {
    const product = await getOwnedProduct(tx, businessId, id);
    if (archived) {
      await archiveProduct(tx, businessId, id);
    } else {
      await assertIdentifiersAvailable(tx, businessId, { sku: product.sku ?? "", barcode: product.barcode ?? "" }, id);
      await restoreProduct(tx, businessId, id);
    }
    return getOwnedProduct(tx, businessId, id);
  });
}

export async function removeProduct(db: Database, businessId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await getOwnedProduct(tx, businessId, id);
    const references = await countProductReferences(tx, id);
    if (references > 0) throw new ProductInUseError(references);
    await deleteProduct(tx, businessId, id);
  });
}
