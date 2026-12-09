import {
  DEFAULT_COUNTRY,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  type Business,
  type BusinessUpdate,
  type NewBusiness,
} from "@/domain/business";
import { isBusinessType } from "@/domain/business-type";

import type { BusinessRow, SqlExecutor, SqlValue } from "../types/database.types";
import { emptyToNull, fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

import { getMetadata, METADATA_KEYS, setMetadata } from "./app-metadata.repository";

function toBusiness(row: BusinessRow): Business {
  return {
    id: row.id,
    name: row.name,
    businessType: isBusinessType(row.business_type) ? row.business_type : "other",
    ownerId: row.owner_id,
    phone: row.phone,
    email: row.email,
    country: row.country,
    currency: row.currency,
    timezone: row.timezone,
    address: row.address,
    taxEnabled: fromSqlBoolean(row.tax_enabled),
    defaultTaxRate: row.default_tax_rate,
    stockTrackingEnabled: fromSqlBoolean(row.stock_tracking_enabled),
    lowStockAlertEnabled: fromSqlBoolean(row.low_stock_alert_enabled),
    onboardingCompleted: fromSqlBoolean(row.onboarding_completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createBusiness(db: SqlExecutor, input: NewBusiness): Promise<Business> {
  const id = newId();
  const timestamp = nowIso();
  const taxEnabled = input.taxEnabled ?? false;

  await db.run(
    `INSERT INTO businesses (
       id, name, business_type, owner_id, phone, email, country, currency, timezone, address,
       tax_enabled, default_tax_rate, stock_tracking_enabled, low_stock_alert_enabled,
       onboarding_completed, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name.trim(),
      input.businessType,
      input.ownerId ?? null,
      emptyToNull(input.phone),
      emptyToNull(input.email),
      input.country ?? DEFAULT_COUNTRY,
      input.currency ?? DEFAULT_CURRENCY,
      input.timezone ?? DEFAULT_TIMEZONE,
      emptyToNull(input.address),
      toSqlBoolean(taxEnabled),
      taxEnabled ? (input.defaultTaxRate ?? null) : null,
      toSqlBoolean(input.stockTrackingEnabled ?? true),
      toSqlBoolean(input.lowStockAlertEnabled ?? true),
      toSqlBoolean(input.onboardingCompleted ?? false),
      timestamp,
      timestamp,
    ],
  );

  const created = await getBusinessById(db, id);
  if (!created) throw new Error("Business was not saved.");
  return created;
}

export async function getBusinessById(db: SqlExecutor, id: string): Promise<Business | null> {
  const row = await db.getFirst<BusinessRow>("SELECT * FROM businesses WHERE id = ?", [id]);
  return row ? toBusiness(row) : null;
}

export async function getAllBusinesses(db: SqlExecutor): Promise<Business[]> {
  const rows = await db.getAll<BusinessRow>("SELECT * FROM businesses ORDER BY created_at ASC, rowid ASC");
  return rows.map(toBusiness);
}

export async function getBusinessesByOwner(db: SqlExecutor, ownerId: string): Promise<Business[]> {
  const rows = await db.getAll<BusinessRow>("SELECT * FROM businesses WHERE owner_id = ? ORDER BY created_at ASC, rowid ASC", [ownerId]);
  return rows.map(toBusiness);
}

export async function getActiveBusiness(db: SqlExecutor): Promise<Business | null> {
  const activeId = await getMetadata(db, METADATA_KEYS.activeBusinessId);
  return activeId ? getBusinessById(db, activeId) : null;
}

export async function setActiveBusiness(db: SqlExecutor, businessId: string): Promise<void> {
  await setMetadata(db, METADATA_KEYS.activeBusinessId, businessId);
}

const COLUMN_BY_FIELD: Record<keyof BusinessUpdate, string> = {
  name: "name",
  businessType: "business_type",
  ownerId: "owner_id",
  phone: "phone",
  email: "email",
  country: "country",
  currency: "currency",
  timezone: "timezone",
  address: "address",
  taxEnabled: "tax_enabled",
  defaultTaxRate: "default_tax_rate",
  stockTrackingEnabled: "stock_tracking_enabled",
  lowStockAlertEnabled: "low_stock_alert_enabled",
  onboardingCompleted: "onboarding_completed",
};

function toSqlValue(value: string | number | boolean | null): SqlValue {
  if (typeof value === "boolean") return toSqlBoolean(value);
  if (typeof value === "string") return emptyToNull(value);
  return value;
}

export async function updateBusiness(db: SqlExecutor, id: string, changes: BusinessUpdate): Promise<Business> {
  const assignments: string[] = [];
  const params: SqlValue[] = [];

  for (const key of Object.keys(changes) as (keyof BusinessUpdate)[]) {
    const value = changes[key];
    if (value === undefined) continue;
    assignments.push(`${COLUMN_BY_FIELD[key]} = ?`);
    params.push(toSqlValue(value));
  }

  assignments.push("updated_at = ?");
  params.push(nowIso(), id);

  const result = await db.run(`UPDATE businesses SET ${assignments.join(", ")} WHERE id = ?`, params);
  if (result.changes === 0) throw new Error(`Business ${id} not found.`);

  const updated = await getBusinessById(db, id);
  if (!updated) throw new Error(`Business ${id} not found.`);
  return updated;
}
