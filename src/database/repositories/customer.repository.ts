import type { Customer, CustomerChanges, CustomerCounts, CustomerQuery, CustomerWithStats, NewCustomer } from "@/domain/customer";

import type { CustomerRow, SqlExecutor, SqlValue } from "../types/database.types";
import { fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

import { CUSTOMER_BALANCE_SQL, getCreditSummary } from "./credit.repository";
import { escapeLike } from "./sale.repository";

export const DEFAULT_CUSTOMER_PAGE_SIZE = 30;
const MAX_CUSTOMER_PAGE_SIZE = 200;

const STATS = `
  (SELECT COUNT(*) FROM sales s WHERE s.customer_id = c.id) AS sale_count,
  (SELECT COALESCE(SUM(s.total), 0) FROM sales s WHERE s.customer_id = c.id)
    - (SELECT COALESCE(SUM(r.refund_amount), 0) FROM sale_returns r JOIN sales s ON s.id = r.sale_id WHERE s.customer_id = c.id) AS spent,
  (SELECT MAX(s.created_at) FROM sales s WHERE s.customer_id = c.id) AS last_sale_at,
  ${CUSTOMER_BALANCE_SQL} AS balance`;

function toCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    businessId: row.business_id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    note: row.note,
    isActive: fromSqlBoolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCustomerWithStats(row: CustomerRow): CustomerWithStats {
  return { ...toCustomer(row), saleCount: row.sale_count ?? 0, spent: row.spent ?? 0, lastSaleAt: row.last_sale_at ?? null, balance: row.balance ?? 0 };
}

export async function getCustomerById(db: SqlExecutor, businessId: string, id: string): Promise<CustomerWithStats | null> {
  const row = await db.getFirst<CustomerRow>(`SELECT c.*, ${STATS} FROM customers c WHERE c.id = ? AND c.business_id = ?`, [id, businessId]);
  return row ? toCustomerWithStats(row) : null;
}

export async function findCustomerByPhone(db: SqlExecutor, businessId: string, phone: string): Promise<Customer | null> {
  const row = await db.getFirst<CustomerRow>("SELECT * FROM customers WHERE business_id = ? AND phone = ?", [businessId, phone]);
  return row ? toCustomer(row) : null;
}

export async function getCustomersByBusiness(db: SqlExecutor, businessId: string, query: CustomerQuery = {}): Promise<CustomerWithStats[]> {
  const limit = Math.min(Math.max(query.limit ?? DEFAULT_CUSTOMER_PAGE_SIZE, 1), MAX_CUSTOMER_PAGE_SIZE);
  const offset = Math.max(query.offset ?? 0, 0);
  const view = query.view ?? "active";
  const where = ["c.business_id = ?"];
  const params: SqlValue[] = [businessId];
  if (view !== "owing") {
    where.push("c.is_active = ?");
    params.push(toSqlBoolean(view === "active"));
  }
  const term = query.search?.trim() ?? "";
  if (term) {
    const digits = term.replace(/\D/g, "");
    if (digits.length >= 3 && /^[\d\s+()-]+$/.test(term)) {
      where.push("c.phone LIKE ? ESCAPE '\\'");
      params.push(`%${escapeLike(digits)}%`);
    } else {
      where.push("(c.name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\')");
      params.push(`%${escapeLike(term)}%`, `%${escapeLike(term)}%`);
    }
  }
  const select = `SELECT c.*, ${STATS} FROM customers c WHERE ${where.join(" AND ")}`;
  const sql =
    view === "owing"
      ? `SELECT * FROM (${select}) WHERE balance > 0 ORDER BY balance DESC, name COLLATE NOCASE ASC LIMIT ? OFFSET ?`
      : `${select} ORDER BY c.name COLLATE NOCASE ASC, c.created_at ASC LIMIT ? OFFSET ?`;
  const rows = await db.getAll<CustomerRow>(sql, [...params, limit, offset]);
  return rows.map(toCustomerWithStats);
}

export async function getCustomerCounts(db: SqlExecutor, businessId: string): Promise<CustomerCounts> {
  const row = await db.getFirst<{ active: number | null; archived: number | null }>(
    "SELECT SUM(is_active = 1) AS active, SUM(is_active = 0) AS archived FROM customers WHERE business_id = ?",
    [businessId],
  );
  const owing = await getCreditSummary(db, businessId);
  return { active: row?.active ?? 0, owing: owing.customers, archived: row?.archived ?? 0 };
}

export async function createCustomer(db: SqlExecutor, input: NewCustomer): Promise<CustomerWithStats> {
  const id = newId();
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO customers (id, business_id, name, phone, address, note, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [id, input.businessId, input.name.trim(), input.phone, input.address, input.note, timestamp, timestamp],
  );
  const created = await getCustomerById(db, input.businessId, id);
  if (!created) throw new Error("Customer was not saved.");
  return created;
}

export async function updateCustomer(db: SqlExecutor, businessId: string, id: string, changes: CustomerChanges): Promise<CustomerWithStats | null> {
  await db.run("UPDATE customers SET name = ?, phone = ?, address = ?, note = ?, updated_at = ? WHERE id = ? AND business_id = ?", [
    changes.name.trim(),
    changes.phone,
    changes.address,
    changes.note,
    nowIso(),
    id,
    businessId,
  ]);
  return getCustomerById(db, businessId, id);
}

export async function setCustomerActive(db: SqlExecutor, businessId: string, id: string, active: boolean): Promise<CustomerWithStats | null> {
  await db.run("UPDATE customers SET is_active = ?, updated_at = ? WHERE id = ? AND business_id = ?", [toSqlBoolean(active), nowIso(), id, businessId]);
  return getCustomerById(db, businessId, id);
}
