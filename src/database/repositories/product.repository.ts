import type {
  NewProduct,
  Product,
  ProductCounts,
  ProductQuery,
  ProductUpdate,
  ProductWithRelations,
} from "@/domain/product";

import type { ProductRow, ProductWithRelationsRow, SqlExecutor, SqlValue } from "../types/database.types";
import { emptyToNull, fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

export const DEFAULT_PRODUCT_PAGE_SIZE = 30;
const MAX_PRODUCT_PAGE_SIZE = 200;

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    businessId: row.business_id,
    categoryId: row.category_id,
    unitId: row.unit_id,
    name: row.name,
    sku: row.sku,
    barcode: row.barcode,
    description: row.description,
    costPrice: row.cost_price,
    sellingPrice: row.selling_price,
    imageUri: row.image_uri,
    trackStock: fromSqlBoolean(row.track_stock),
    stockQuantity: row.stock_quantity,
    lowStockLevel: row.low_stock_level,
    isActive: fromSqlBoolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toProductWithRelations(row: ProductWithRelationsRow): ProductWithRelations {
  return {
    ...toProduct(row),
    categoryName: row.category_name,
    categoryActive: row.category_active === null ? null : fromSqlBoolean(row.category_active),
    unitName: row.unit_name,
    unitSymbol: row.unit_symbol,
  };
}

const SELECT_WITH_RELATIONS = `
  SELECT p.*,
         c.name AS category_name,
         c.is_active AS category_active,
         u.name AS unit_name,
         u.symbol AS unit_symbol
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.unit_id`;

function lowStockCondition(prefix = ""): string {
  return `${prefix}is_active = 1 AND ${prefix}track_stock = 1 AND ${prefix}low_stock_level IS NOT NULL AND ${prefix}stock_quantity <= ${prefix}low_stock_level`;
}

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function createProduct(db: SqlExecutor, input: NewProduct): Promise<Product> {
  const id = newId();
  const timestamp = nowIso();

  await db.run(
    `INSERT INTO products (
       id, business_id, category_id, unit_id, name, sku, barcode, description,
       cost_price, selling_price, image_uri, track_stock, stock_quantity, low_stock_level, is_active, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [
      id,
      input.businessId,
      input.categoryId,
      input.unitId,
      input.name.trim(),
      emptyToNull(input.sku),
      emptyToNull(input.barcode),
      emptyToNull(input.description),
      input.costPrice,
      input.sellingPrice,
      emptyToNull(input.imageUri),
      toSqlBoolean(input.trackStock),
      input.stockQuantity ?? 0,
      input.lowStockLevel ?? null,
      timestamp,
      timestamp,
    ],
  );

  const created = await getProductById(db, id);
  if (!created) throw new Error("Product was not saved.");
  return created;
}

export async function getProductById(db: SqlExecutor, id: string): Promise<Product | null> {
  const row = await db.getFirst<ProductRow>("SELECT * FROM products WHERE id = ?", [id]);
  return row ? toProduct(row) : null;
}

export async function getProductWithRelations(
  db: SqlExecutor,
  businessId: string,
  id: string,
): Promise<ProductWithRelations | null> {
  const row = await db.getFirst<ProductWithRelationsRow>(`${SELECT_WITH_RELATIONS} WHERE p.id = ? AND p.business_id = ?`, [
    id,
    businessId,
  ]);
  return row ? toProductWithRelations(row) : null;
}

export async function getProductsByBusiness(
  db: SqlExecutor,
  businessId: string,
  query: ProductQuery = {},
): Promise<ProductWithRelations[]> {
  const where = ["p.business_id = ?"];
  const params: SqlValue[] = [businessId];

  if (query.status) {
    where.push("p.is_active = ?");
    params.push(query.status === "active" ? 1 : 0);
  }
  if (query.categoryId) {
    where.push("p.category_id = ?");
    params.push(query.categoryId);
  }
  if (query.inStock) {
    where.push("(p.track_stock = 0 OR p.stock_quantity > 0)");
  }
  if (query.lowStock) {
    where.push(lowStockCondition("p."));
  }
  const term = query.search?.trim();
  if (term) {
    const like = `%${escapeLike(term)}%`;
    where.push("(p.name LIKE ? ESCAPE '\\' OR p.sku LIKE ? ESCAPE '\\' OR p.barcode LIKE ? ESCAPE '\\')");
    params.push(like, like, like);
  }

  const limit = Math.min(Math.max(query.limit ?? DEFAULT_PRODUCT_PAGE_SIZE, 1), MAX_PRODUCT_PAGE_SIZE);
  const offset = Math.max(query.offset ?? 0, 0);
  params.push(limit, offset);

  const rows = await db.getAll<ProductWithRelationsRow>(
    `${SELECT_WITH_RELATIONS}
      WHERE ${where.join(" AND ")}
      ORDER BY p.name COLLATE NOCASE ASC, p.created_at ASC, p.rowid ASC
      LIMIT ? OFFSET ?`,
    params,
  );
  return rows.map(toProductWithRelations);
}

export function getActiveProducts(db: SqlExecutor, businessId: string, query: Omit<ProductQuery, "status"> = {}) {
  return getProductsByBusiness(db, businessId, { ...query, status: "active" });
}

export function getArchivedProducts(db: SqlExecutor, businessId: string, query: Omit<ProductQuery, "status"> = {}) {
  return getProductsByBusiness(db, businessId, { ...query, status: "archived" });
}

export function searchProducts(db: SqlExecutor, businessId: string, search: string, query: Omit<ProductQuery, "search"> = {}) {
  return getProductsByBusiness(db, businessId, { ...query, search });
}

export async function getProductCounts(db: SqlExecutor, businessId: string): Promise<ProductCounts> {
  const row = await db.getFirst<{ active: number | null; archived: number | null; low_stock: number | null }>(
    `SELECT SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active,
            SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS archived,
            SUM(CASE WHEN ${lowStockCondition()} THEN 1 ELSE 0 END) AS low_stock
       FROM products
      WHERE business_id = ?`,
    [businessId],
  );
  return { active: row?.active ?? 0, archived: row?.archived ?? 0, lowStock: row?.low_stock ?? 0 };
}

async function findByIdentifier(
  db: SqlExecutor,
  column: "sku" | "barcode",
  businessId: string,
  value: string | null | undefined,
  excludeId?: string,
): Promise<Product | null> {
  const normalized = emptyToNull(value);
  if (!normalized) return null;
  const row = await db.getFirst<ProductRow>(
    `SELECT * FROM products
      WHERE business_id = ? AND ${column} = ? COLLATE NOCASE ${excludeId ? "AND id <> ?" : ""}
      LIMIT 1`,
    excludeId ? [businessId, normalized, excludeId] : [businessId, normalized],
  );
  return row ? toProduct(row) : null;
}

export function findProductBySku(db: SqlExecutor, businessId: string, sku: string | null | undefined, excludeId?: string) {
  return findByIdentifier(db, "sku", businessId, sku, excludeId);
}

export function findProductByBarcode(db: SqlExecutor, businessId: string, barcode: string | null | undefined, excludeId?: string) {
  return findByIdentifier(db, "barcode", businessId, barcode, excludeId);
}

export async function checkProductSkuExists(db: SqlExecutor, businessId: string, sku: string, excludeId?: string) {
  return (await findProductBySku(db, businessId, sku, excludeId)) !== null;
}

export async function checkProductBarcodeExists(db: SqlExecutor, businessId: string, barcode: string, excludeId?: string) {
  return (await findProductByBarcode(db, businessId, barcode, excludeId)) !== null;
}

const COLUMN_BY_FIELD: Record<keyof ProductUpdate, string> = {
  categoryId: "category_id",
  unitId: "unit_id",
  name: "name",
  sku: "sku",
  barcode: "barcode",
  description: "description",
  costPrice: "cost_price",
  sellingPrice: "selling_price",
  imageUri: "image_uri",
  trackStock: "track_stock",
  lowStockLevel: "low_stock_level",
};

function toSqlValue(key: keyof ProductUpdate, value: ProductUpdate[keyof ProductUpdate]): SqlValue {
  if (typeof value === "boolean") return toSqlBoolean(value);
  if (typeof value === "string") return key === "name" ? value.trim() : emptyToNull(value);
  return value ?? null;
}

export async function updateProduct(db: SqlExecutor, businessId: string, id: string, changes: ProductUpdate): Promise<Product> {
  const assignments: string[] = [];
  const params: SqlValue[] = [];

  for (const key of Object.keys(changes) as (keyof ProductUpdate)[]) {
    const value = changes[key];
    if (value === undefined) continue;
    assignments.push(`${COLUMN_BY_FIELD[key]} = ?`);
    params.push(toSqlValue(key, value));
  }

  assignments.push("updated_at = ?");
  params.push(nowIso(), id, businessId);

  const result = await db.run(`UPDATE products SET ${assignments.join(", ")} WHERE id = ? AND business_id = ?`, params);
  if (result.changes === 0) throw new Error(`Product ${id} not found.`);

  const updated = await getProductById(db, id);
  if (!updated) throw new Error(`Product ${id} not found.`);
  return updated;
}

async function setActive(db: SqlExecutor, businessId: string, id: string, active: boolean): Promise<Product> {
  const result = await db.run("UPDATE products SET is_active = ?, updated_at = ? WHERE id = ? AND business_id = ?", [
    toSqlBoolean(active),
    nowIso(),
    id,
    businessId,
  ]);
  if (result.changes === 0) throw new Error(`Product ${id} not found.`);
  const product = await getProductById(db, id);
  if (!product) throw new Error(`Product ${id} not found.`);
  return product;
}

export function archiveProduct(db: SqlExecutor, businessId: string, id: string): Promise<Product> {
  return setActive(db, businessId, id, false);
}

export function restoreProduct(db: SqlExecutor, businessId: string, id: string): Promise<Product> {
  return setActive(db, businessId, id, true);
}

export async function setProductStockQuantity(db: SqlExecutor, businessId: string, id: string, stockQuantity: number): Promise<void> {
  const result = await db.run("UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ? AND business_id = ?", [
    stockQuantity,
    nowIso(),
    id,
    businessId,
  ]);
  if (result.changes === 0) throw new Error(`Product ${id} not found.`);
}

export async function countProductReferences(db: SqlExecutor, productId: string): Promise<number> {
  const references = await db.getAll<{ table_name: string; column_name: string }>(
    `SELECT m.name AS table_name, f."from" AS column_name
       FROM sqlite_master m
       JOIN pragma_foreign_key_list(m.name) f
      WHERE m.type = 'table' AND f."table" = 'products'`,
  );

  let total = 0;
  for (const { table_name, column_name } of references) {
    const row = await db.getFirst<{ n: number }>(
      `SELECT COUNT(*) AS n FROM "${table_name.replace(/"/g, '""')}" WHERE "${column_name.replace(/"/g, '""')}" = ?`,
      [productId],
    );
    total += row?.n ?? 0;
  }
  return total;
}

export async function deleteProduct(db: SqlExecutor, businessId: string, id: string): Promise<void> {
  const result = await db.run("DELETE FROM products WHERE id = ? AND business_id = ?", [id, businessId]);
  if (result.changes === 0) throw new Error(`Product ${id} not found.`);
}
