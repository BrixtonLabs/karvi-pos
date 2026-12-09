import { isBusinessType, type BusinessType } from "@/domain/business-type";
import type { CategoryTemplate } from "@/domain/category";

import type { CategoryTemplateRow, SqlExecutor } from "../types/database.types";

function toCategoryTemplate(row: CategoryTemplateRow): CategoryTemplate {
  return {
    id: row.id,
    businessType: isBusinessType(row.business_type) ? row.business_type : "other",
    name: row.name,
    description: row.description,
    icon: row.icon,
    color: row.color,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

export async function getCategoryTemplatesByBusinessType(db: SqlExecutor, businessType: BusinessType): Promise<CategoryTemplate[]> {
  const rows = await db.getAll<CategoryTemplateRow>(
    "SELECT * FROM category_templates WHERE business_type = ? ORDER BY sort_order ASC, id ASC",
    [businessType],
  );
  return rows.map(toCategoryTemplate);
}

export async function getAllCategoryTemplates(db: SqlExecutor): Promise<CategoryTemplate[]> {
  const rows = await db.getAll<CategoryTemplateRow>("SELECT * FROM category_templates ORDER BY business_type ASC, sort_order ASC");
  return rows.map(toCategoryTemplate);
}

export async function getCategoryTemplateById(db: SqlExecutor, id: string): Promise<CategoryTemplate | null> {
  const row = await db.getFirst<CategoryTemplateRow>("SELECT * FROM category_templates WHERE id = ?", [id]);
  return row ? toCategoryTemplate(row) : null;
}
