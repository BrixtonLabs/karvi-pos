import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getBusinessById, getBusinessesByOwner } from "@/database/repositories/business.repository";
import { getOwnerById } from "@/database/repositories/owner.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

async function createV2Database() {
  const db = createTestDatabase();
  await db.exec("PRAGMA foreign_keys = ON;");
  await runMigrations(db, [initialSchema, categoryTemplates]);

  await db.exec(`
    INSERT INTO businesses (id, name, business_type, owner_name, phone, email, onboarding_completed, created_at, updated_at)
    VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 'Ram Sharma', '9800000000', 'ram@example.com', 1, '${T}', '${T}'),
           ('biz-2', 'Corner Cafe', 'restaurant_cafe', NULL, NULL, NULL, 1, '${T}', '${T}');
  `);
  return db;
}

describe("migration 003: owners", () => {
  let db: Awaited<ReturnType<typeof createV2Database>>;

  beforeEach(async () => {
    db = await createV2Database();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to schema version 3", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(3);
  });

  it("moves the owner name into an owner linked to each business", async () => {
    const business = await getBusinessById(db, "biz-1");
    expect(business?.ownerId).toEqual(expect.any(String));

    const owner = await getOwnerById(db, business!.ownerId!);
    expect(owner).toMatchObject({ name: "Ram Sharma", phone: "9800000000", email: "ram@example.com", createdAt: T });
    expect(business).toMatchObject({ phone: "9800000000", email: "ram@example.com" });
    expect((await getBusinessesByOwner(db, owner!.id)).map((b) => b.id)).toEqual(["biz-1"]);
  });

  it("gives businesses without owner details an empty owner", async () => {
    const business = await getBusinessById(db, "biz-2");
    const owner = await getOwnerById(db, business!.ownerId!);
    expect(owner).toMatchObject({ name: null, phone: null, email: null });
  });

  it("drops the old owner_name column", async () => {
    const columns = await db.getAll<{ name: string }>("PRAGMA table_info(businesses)");
    expect(columns.map((c) => c.name)).not.toContain("owner_name");
    expect(columns.map((c) => c.name)).toContain("owner_id");
  });
});
