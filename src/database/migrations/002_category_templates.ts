import { seedCategoryTemplates } from "../seeds/category-templates.seed";

import type { Migration } from "./types";

const LEGACY_BUSINESS_TYPES: Record<string, string> = {
  grocery: "grocery_general_store",
  clothing: "clothing_fashion",
  electronics: "electronics",
  pharmacy: "pharmacy",
  restaurant: "restaurant_cafe",
  beauty: "beauty_salon",
  hardware: "hardware",
  other: "other",
};

function legacyKeyToTemplateId(templateKey: string): string | null {
  const [legacyType, slug, ...rest] = templateKey.split(".");
  const businessType = LEGACY_BUSINESS_TYPES[legacyType];
  if (!businessType || !slug || rest.length > 0) return null;
  return `tpl_${businessType}_${slug}`;
}

export const categoryTemplates: Migration = {
  version: 2,
  name: "category_templates",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE category_templates (
        id TEXT PRIMARY KEY NOT NULL,
        business_type TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        icon TEXT,
        color TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX idx_category_templates_type ON category_templates (business_type, sort_order);
    `);

    await seedCategoryTemplates(tx);

    for (const [legacy, current] of Object.entries(LEGACY_BUSINESS_TYPES)) {
      if (legacy === current) continue;
      await tx.run("UPDATE businesses SET business_type = ? WHERE business_type = ?", [current, legacy]);
    }

    await tx.exec(`
      CREATE TABLE categories_v2 (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
        template_id TEXT REFERENCES category_templates (id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        description TEXT,
        icon TEXT,
        color TEXT,
        is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO categories_v2 (id, business_id, template_id, name, description, icon, color, is_default, is_active, created_at, updated_at)
      SELECT id, business_id, NULL, name, description, icon, color, is_default, is_active, created_at, updated_at
      FROM categories;
    `);

    const linked = await tx.getAll<{ id: string; template_key: string }>(
      "SELECT id, template_key FROM categories WHERE template_key IS NOT NULL",
    );
    for (const row of linked) {
      const templateId = legacyKeyToTemplateId(row.template_key);
      if (!templateId) continue;
      const template = await tx.getFirst<{ id: string }>("SELECT id FROM category_templates WHERE id = ?", [templateId]);
      if (!template) continue;
      await tx.run("UPDATE categories_v2 SET template_id = ? WHERE id = ?", [template.id, row.id]);
    }

    await tx.exec(`
      DROP TABLE categories;
      ALTER TABLE categories_v2 RENAME TO categories;

      CREATE INDEX idx_categories_business_active ON categories (business_id, is_active);
      CREATE INDEX idx_categories_template ON categories (template_id);

      CREATE UNIQUE INDEX idx_categories_business_template
        ON categories (business_id, template_id)
        WHERE template_id IS NOT NULL;
    `);
  },
};
