import { initializeDatabase } from "@/database/initialize";
import { LATEST_DATABASE_VERSION, runMigrations } from "@/database/migrations";
import { getMetadata, METADATA_KEYS, setMetadata } from "@/database/repositories/app-metadata.repository";
import { archiveUnit, createCustomUnit, getAllUnits, getUnitsByType, updateUnit } from "@/database/repositories/unit.repository";
import { LATEST_SEED_VERSION } from "@/database/seeds";
import { DEFAULT_UNITS } from "@/database/seeds/units.seed";

import { createTestDatabase } from "./helpers/test-database";

type TestDb = ReturnType<typeof createTestDatabase>;

async function tableNames(db: TestDb) {
  const rows = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
  return rows.map((row) => row.name);
}

async function countUnits(db: TestDb) {
  return (await db.getFirst<{ count: number }>("SELECT COUNT(*) AS count FROM units"))?.count;
}

describe("initializeDatabase", () => {
  let db: TestDb;

  beforeEach(() => {
    db = createTestDatabase();
  });

  afterEach(() => db.close());

  it("creates the schema and records the database and seed versions", async () => {
    const result = await initializeDatabase(db);

    expect(result).toEqual({ databaseVersion: LATEST_DATABASE_VERSION, seedVersion: LATEST_SEED_VERSION });
    expect(await tableNames(db)).toEqual(expect.arrayContaining(["app_metadata", "businesses", "categories", "units"]));
    expect(await getMetadata(db, METADATA_KEYS.databaseVersion)).toBe(String(LATEST_DATABASE_VERSION));
    expect(await getMetadata(db, METADATA_KEYS.seedVersion)).toBe(String(LATEST_SEED_VERSION));
  });

  it("enables foreign key enforcement", async () => {
    await initializeDatabase(db);
    const row = await db.getFirst<{ foreign_keys: number }>("PRAGMA foreign_keys");
    expect(row?.foreign_keys).toBe(1);
  });

  it("seeds all 15 default units with the expected types", async () => {
    await initializeDatabase(db);

    const units = await getAllUnits(db);
    expect(units).toHaveLength(15);
    expect(units.every((unit) => unit.isDefault && unit.isActive)).toBe(true);

    expect((await getUnitsByType(db, "count")).map((u) => u.symbol)).toEqual(["pcs", "doz", "set"]);
    expect((await getUnitsByType(db, "weight")).map((u) => u.symbol)).toEqual(["kg", "g", "mg"]);
    expect((await getUnitsByType(db, "volume")).map((u) => u.symbol)).toEqual(["L", "ml"]);
    expect((await getUnitsByType(db, "length")).map((u) => u.symbol)).toEqual(["m", "cm"]);
    expect((await getUnitsByType(db, "packaging")).map((u) => u.symbol)).toEqual(["box", "pack", "carton", "bottle", "packet"]);
  });

  it("is idempotent across repeated initialization", async () => {
    await initializeDatabase(db);
    await initializeDatabase(db);
    await initializeDatabase(db);

    expect(await countUnits(db)).toBe(DEFAULT_UNITS.length);
  });

  it("never duplicates or overwrites units when the seed runs again", async () => {
    await initializeDatabase(db);
    await updateUnit(db, "unit_piece", { name: "Pieces" });
    await archiveUnit(db, "unit_carton");
    const custom = await createCustomUnit(db, { name: "Sack", symbol: "sack", unitType: "packaging" });

    // Force the seed to run again, as if seed_version had been lost.
    await setMetadata(db, METADATA_KEYS.seedVersion, "0");
    await initializeDatabase(db);

    expect(await countUnits(db)).toBe(DEFAULT_UNITS.length + 1);
    const all = await getAllUnits(db, { includeArchived: true });
    expect(all.find((u) => u.id === "unit_piece")?.name).toBe("Pieces");
    expect(all.find((u) => u.id === "unit_carton")?.isActive).toBe(false);
    expect(all.find((u) => u.id === custom.id)).toMatchObject({ name: "Sack", isDefault: false });
  });

  it("does not re-run migrations, so existing data survives a restart", async () => {
    await initializeDatabase(db);
    await db.run(
      "INSERT INTO businesses (id, name, business_type, created_at, updated_at) VALUES ('b1', 'Kept', 'other', 'now', 'now')",
    );

    await initializeDatabase(db);

    expect(await db.getFirst<{ name: string }>("SELECT name FROM businesses WHERE id = 'b1'")).toEqual({ name: "Kept" });
  });

  it("rolls back a failed migration so the version is not advanced", async () => {
    await initializeDatabase(db);

    const broken = { version: LATEST_DATABASE_VERSION + 1, name: "broken", up: () => Promise.reject(new Error("boom")) };
    await expect(runMigrations(db, [broken])).rejects.toThrow("boom");

    expect(await getMetadata(db, METADATA_KEYS.databaseVersion)).toBe(String(LATEST_DATABASE_VERSION));
  });
});
