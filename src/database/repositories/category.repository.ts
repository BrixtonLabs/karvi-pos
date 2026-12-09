import type { BusinessType } from "@/domain/business-type";
import type { Category, CategoryUpdate, NewCategory } from "@/domain/category";

import { getCategoryTemplates } from "../seeds/categories.seed";
import type { CategoryRow, SqlExecutor, SqlValue } from "../types/database.types";
import { emptyToNull, fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    businessId: row.business_id,
    templateKey: row.template_key,
    name: row.name,
    description: row.description,
    icon: row.icon,
    color: row.color,
    isDefault: fromSqlBoolean(row.is_default),
    isActive: fromSqlBoolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCategoryById(db: SqlExecutor, id: string): Promise<Category | null> {
  const row = await db.getFirst<CategoryRow>("SELECT * FROM categories WHERE id = ?", [id]);
  return row ? toCategory(row) : null;
}

export async function createCategory(db: SqlExecutor, input: NewCategory): Promise<Category> {
  const id = newId();
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO categories (id, business_id, template_key, name, description, icon, color, is_default, is_active, created_at, updated_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?, 0, 1, ?, ?)`,
    [id, input.businessId, input.name.trim(), emptyToNull(input.description), input.icon ?? null, input.color ?? null, timestamp, timestamp],
  );
  const created = await getCategoryById(db, id);
  if (!created) throw new Error("Category was not saved.");
  return created;
}

export async function getCategoriesByBusiness(
  db: SqlExecutor,
  businessId: string,
  options: { includeArchived?: boolean } = {},
): Promise<Category[]> {
  const rows = await db.getAll<CategoryRow>(
    `SELECT * FROM categories
     WHERE business_id = ? ${options.includeArchived ? "" : "AND is_active = 1"}
     ORDER BY created_at ASC, rowid ASC`,
    [businessId],
  );
  return rows.map(toCategory);
}

export async function updateCategory(db: SqlExecutor, id: string, changes: CategoryUpdate): Promise<Category> {
  const assignments: string[] = [];
  const params: SqlValue[] = [];

  if (changes.name !== undefined) {
    assignments.push("name = ?");
    params.push(changes.name.trim());
  }
  if (changes.description !== undefined) {
    assignments.push("description = ?");
    params.push(emptyToNull(changes.description));
  }
  if (changes.icon !== undefined) {
    assignments.push("icon = ?");
    params.push(changes.icon);
  }
  if (changes.color !== undefined) {
    assignments.push("color = ?");
    params.push(changes.color);
  }
  if (changes.isActive !== undefined) {
    assignments.push("is_active = ?");
    params.push(toSqlBoolean(changes.isActive));
  }

  assignments.push("updated_at = ?");
  params.push(nowIso(), id);

  const result = await db.run(`UPDATE categories SET ${assignments.join(", ")} WHERE id = ?`, params);
  if (result.changes === 0) throw new Error(`Category ${id} not found.`);

  const updated = await getCategoryById(db, id);
  if (!updated) throw new Error(`Category ${id} not found.`);
  return updated;
}

/** Soft-deletes a category. Prefer this over `deleteCategory` once products can reference it. */
export async function archiveCategory(db: SqlExecutor, id: string): Promise<Category> {
  return updateCategory(db, id, { isActive: false });
}

/**
 * Permanently deletes a category. When products are added, this must refuse categories
 * that products still reference (the foreign key will enforce it); archive those instead.
 */
export async function deleteCategory(db: SqlExecutor, id: string): Promise<void> {
  await db.run("DELETE FROM categories WHERE id = ?", [id]);
}

/**
 * Copies the business type's category templates into a business with fresh UUIDs.
 * Idempotent: a template already copied into the business (even if since renamed or
 * archived) is skipped, so user customizations are never overwritten or duplicated.
 *
 * @returns the number of categories inserted.
 */
export async function seedBusinessCategories(db: SqlExecutor, businessId: string, businessType: BusinessType): Promise<number> {
  const timestamp = nowIso();
  let inserted = 0;

  for (const template of getCategoryTemplates(businessType)) {
    const result = await db.run(
      `INSERT OR IGNORE INTO categories (id, business_id, template_key, name, description, icon, color, is_default, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, NULL, 1, 1, ?, ?)`,
      [newId(), businessId, template.key, template.name, template.icon, timestamp, timestamp],
    );
    inserted += result.changes;
  }

  return inserted;
}
