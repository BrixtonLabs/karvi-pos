import {
  archiveCategory,
  createCategory,
  findCategoryByName,
  getCategoriesByBusiness,
  getCategoryById,
  restoreCategory,
  updateCategory,
} from "@/database/repositories/category.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import type { Category } from "@/domain/category";

import { isCategoryIconName } from "../category-icon-names";
import { categoryFormSchema, type CategoryFormInput } from "../schemas/category.schema";

export class CategoryNameTakenError extends Error {
  constructor(readonly existing: Category) {
    super(
      existing.isActive
        ? `You already have a category named "${existing.name}".`
        : `"${existing.name}" is archived. Restore it instead of creating a new one.`,
    );
    this.name = "CategoryNameTakenError";
  }
}

export class CategoryNotFoundError extends Error {
  constructor() {
    super("This category no longer exists.");
    this.name = "CategoryNotFoundError";
  }
}

async function getOwnedCategory(db: SqlExecutor, businessId: string, id: string): Promise<Category> {
  const category = await getCategoryById(db, id);
  if (!category || category.businessId !== businessId) throw new CategoryNotFoundError();
  return category;
}

async function assertNameAvailable(db: SqlExecutor, businessId: string, name: string, excludeId?: string) {
  const existing = await findCategoryByName(db, businessId, name, excludeId);
  if (existing) throw new CategoryNameTakenError(existing);
}

export function listBusinessCategories(db: Database, businessId: string): Promise<Category[]> {
  return getCategoriesByBusiness(db, businessId, { includeArchived: true });
}

export async function createCustomCategory(db: Database, businessId: string, input: CategoryFormInput): Promise<Category> {
  const values = categoryFormSchema.parse(input);
  return db.transaction(async (tx) => {
    await assertNameAvailable(tx, businessId, values.name);
    return createCategory(tx, { businessId, ...values });
  });
}

export async function editCategory(db: Database, businessId: string, id: string, input: CategoryFormInput): Promise<Category> {
  const values = categoryFormSchema.parse(input);
  return db.transaction(async (tx) => {
    await getOwnedCategory(tx, businessId, id);
    await assertNameAvailable(tx, businessId, values.name, id);
    return updateCategory(tx, id, values);
  });
}

export async function setCategoryArchived(db: Database, businessId: string, id: string, archived: boolean): Promise<Category> {
  return db.transaction(async (tx) => {
    const category = await getOwnedCategory(tx, businessId, id);
    if (!archived) await assertNameAvailable(tx, businessId, category.name, id);
    return archived ? archiveCategory(tx, id) : restoreCategory(tx, id);
  });
}

export function toCategoryFormInput(category: Category, fallbackColor: string): CategoryFormInput {
  return {
    name: category.name,
    description: category.description ?? "",
    icon: isCategoryIconName(category.icon) ? category.icon : "tag",
    color: category.color ?? fallbackColor,
  };
}
