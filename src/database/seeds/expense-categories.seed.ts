import { CATEGORY_COLORS } from "@/domain/category";

import type { SqlExecutor } from "../types/database.types";
import { nowIso } from "../utils";

type DefaultExpenseCategory = { id: string; name: string; icon: string; color: string };

export const DEFAULT_EXPENSE_CATEGORIES: readonly DefaultExpenseCategory[] = [
  { id: "expcat_rent", name: "Rent", icon: "house", color: CATEGORY_COLORS.violet },
  { id: "expcat_salaries", name: "Salaries", icon: "briefcase", color: CATEGORY_COLORS.blue },
  { id: "expcat_utilities", name: "Utilities", icon: "zap", color: CATEGORY_COLORS.amber },
  { id: "expcat_transport", name: "Transport", icon: "car", color: CATEGORY_COLORS.teal },
  { id: "expcat_other", name: "Other", icon: "tag", color: CATEGORY_COLORS.stone },
];

export async function seedExpenseCategories(tx: SqlExecutor): Promise<void> {
  const timestamp = nowIso();
  for (const category of DEFAULT_EXPENSE_CATEGORIES) {
    await tx.run(
      `INSERT OR IGNORE INTO expense_categories (id, business_id, name, icon, color, is_default, is_active, created_at, updated_at)
       VALUES (?, NULL, ?, ?, ?, 1, 1, ?, ?)`,
      [category.id, category.name, category.icon, category.color, timestamp, timestamp],
    );
  }
}
