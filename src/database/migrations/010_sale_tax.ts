import type { Migration } from "./types";

export const saleTax: Migration = {
  version: 10,
  name: "sale_tax",
  async up(tx) {
    await tx.exec(`
      ALTER TABLE sales ADD COLUMN tax_rate INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 10000);
      ALTER TABLE sales ADD COLUMN tax_amount INTEGER NOT NULL DEFAULT 0 CHECK (tax_amount >= 0);
    `);
  },
};
