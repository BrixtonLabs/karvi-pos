import type { Migration } from "./types";

export const productStock: Migration = {
  version: 5,
  name: "product_stock",
  async up(tx) {
    await tx.exec("ALTER TABLE products ADD COLUMN stock_quantity INTEGER NOT NULL DEFAULT 0;");
  },
};
