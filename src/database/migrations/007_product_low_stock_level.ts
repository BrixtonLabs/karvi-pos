import type { Migration } from "./types";

export const productLowStockLevel: Migration = {
  version: 7,
  name: "product_low_stock_level",
  async up(tx) {
    await tx.exec("ALTER TABLE products ADD COLUMN low_stock_level INTEGER CHECK (low_stock_level IS NULL OR low_stock_level >= 0);");
  },
};
