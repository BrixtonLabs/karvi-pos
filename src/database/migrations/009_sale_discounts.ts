import type { Migration } from "./types";

export const saleDiscounts: Migration = {
  version: 9,
  name: "sale_discounts",
  async up(tx) {
    await tx.exec(`
      ALTER TABLE sale_items ADD COLUMN discount_type TEXT CHECK (discount_type IS NULL OR discount_type IN ('amount', 'percent'));
      ALTER TABLE sale_items ADD COLUMN discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0);
      ALTER TABLE sale_items ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0);

      ALTER TABLE sales ADD COLUMN discount_type TEXT CHECK (discount_type IS NULL OR discount_type IN ('amount', 'percent'));
      ALTER TABLE sales ADD COLUMN discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0);
      ALTER TABLE sales ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0);
    `);
  },
};
