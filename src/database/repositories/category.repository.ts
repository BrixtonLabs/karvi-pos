import type { BusinessType } from "@/domain/business-type";
import type { Category, CategoryUpdate, NewCategory } from "@/domain/category";

import type { CategoryRow, SqlExecutor, SqlValue } from "../types/database.types";
import { emptyToNull, fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

import { getCategoryTemplatesByBusinessType } from "./category-template.repository";

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    businessId: row.business_id,
    templateId: row.template_id,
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
    `INSERT INTO categories (id, business_id, template_id, name, description, icon, color, is_default, is_active, created_at, updated_at)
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
    `SELECT c.* FROM categories c
     LEFT JOIN category_templates t ON t.id = c.template_id
     WHERE c.business_id = ? ${options.includeArchived ? "" : "AND c.is_active = 1"}
     ORDER BY c.is_default DESC, t.sort_order ASC, c.created_at ASC, c.rowid ASC`,
    [businessId],
  );
  return rows.map(toCategory);
}

export async function findCategoryByName(
  db: SqlExecutor,
  businessId: string,
  name: string,
  excludeId?: string,
): Promise<Category | null> {
  const row = await db.getFirst<CategoryRow>(
    `SELECT * FROM categories
     WHERE business_id = ? AND name = ? COLLATE NOCASE ${excludeId ? "AND id != ?" : ""}
     LIMIT 1`,
    excludeId ? [businessId, name.trim(), excludeId] : [businessId, name.trim()],
  );
  return row ? toCategory(row) : null;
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

export async function archiveCategory(db: SqlExecutor, id: string): Promise<Category> {
  return updateCategory(db, id, { isActive: false });
}

export async function restoreCategory(db: SqlExecutor, id: string): Promise<Category> {
  return updateCategory(db, id, { isActive: true });
}

export async function deleteCategory(db: SqlExecutor, id: string): Promise<void> {
  await db.run("DELETE FROM categories WHERE id = ?", [id]);
}

export async function seedBusinessCategories(db: SqlExecutor, businessId: string, businessType: BusinessType): Promise<number> {
  const templates = await getCategoryTemplatesByBusinessType(db, businessType);
  const timestamp = nowIso();
  let inserted = 0;

  for (const template of templates) {
    const result = await db.run(
      `INSERT OR IGNORE INTO categories (id, business_id, template_id, name, description, icon, color, is_default, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
      [newId(), businessId, template.id, template.name, template.description, template.icon, template.color, timestamp, timestamp],
    );
    inserted += result.changes;
  }

  return inserted;
}
