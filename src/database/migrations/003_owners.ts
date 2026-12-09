import { newId, nowIso } from "../utils";

import type { Migration } from "./types";

type LegacyBusinessRow = {
  id: string;
  owner_name: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
};

export const owners: Migration = {
  version: 3,
  name: "owners",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE owners (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT,
        phone TEXT,
        email TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      ALTER TABLE businesses ADD COLUMN owner_id TEXT REFERENCES owners (id) ON DELETE SET NULL;
    `);

    const businesses = await tx.getAll<LegacyBusinessRow>(
      "SELECT id, owner_name, phone, email, created_at FROM businesses ORDER BY created_at ASC",
    );
    const timestamp = nowIso();
    for (const business of businesses) {
      const ownerId = newId();
      await tx.run(
        "INSERT INTO owners (id, name, phone, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        [ownerId, business.owner_name, business.phone, business.email, business.created_at, timestamp],
      );
      await tx.run("UPDATE businesses SET owner_id = ? WHERE id = ?", [ownerId, business.id]);
    }

    await tx.exec(`
      ALTER TABLE businesses DROP COLUMN owner_name;
      CREATE INDEX idx_businesses_owner ON businesses (owner_id);
    `);
  },
};
