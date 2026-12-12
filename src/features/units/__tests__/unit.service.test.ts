import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import { createProduct } from "@/database/repositories/product.repository";
import { getUnitById } from "@/database/repositories/unit.repository";
import { DEFAULT_UNITS } from "@/database/seeds/units.seed";

import { NEW_UNIT_DEFAULTS, type UnitFormInput } from "../schemas/unit.schema";
import {
  BuiltInUnitError,
  createUnit,
  editUnit,
  listUnits,
  removeUnit,
  setUnitArchived,
  UnitInUseError,
  UnitNameTakenError,
  UnitNotFoundError,
} from "../services/unit.service";

const form = (overrides: Partial<UnitFormInput> = {}): UnitFormInput => ({ ...NEW_UNIT_DEFAULTS, name: "Strip", symbol: "strip", ...overrides });

describe("unit service", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  async function addProductUsing(unitId: string, name = "Paracetamol") {
    const business = await createBusiness(db, { name: `Shop ${name}`, businessType: "other" });
    return createProduct(db, {
      businessId: business.id,
      categoryId: null,
      unitId,
      name,
      sku: null,
      barcode: null,
      description: null,
      costPrice: 0,
      sellingPrice: 1000,
      imageUri: null,
      trackStock: true,
    });
  }

  it("lists built-in, custom and archived units with how many products use them", async () => {
    const strip = await createUnit(db, form());
    const tray = await createUnit(db, form({ name: "Tray", symbol: "tray" }));
    await setUnitArchived(db, tray.id, true);
    await addProductUsing(strip.id, "Paracetamol");
    await addProductUsing(strip.id, "Ibuprofen");
    await addProductUsing("unit_piece", "Soap");

    const units = await listUnits(db);
    const byId = new Map(units.map((unit) => [unit.id, unit]));

    expect(units).toHaveLength(DEFAULT_UNITS.length + 2);
    expect(byId.get(strip.id)).toMatchObject({ isDefault: false, isActive: true, productCount: 2 });
    expect(byId.get(tray.id)).toMatchObject({ isActive: false, productCount: 0 });
    expect(byId.get("unit_piece")).toMatchObject({ isDefault: true, productCount: 1 });
    expect(byId.get("unit_kilogram")).toMatchObject({ productCount: 0 });
  });

  it("creates custom units trimmed, active and not built-in", async () => {
    const created = await createUnit(db, form({ name: "  Bundle ", symbol: " bdl ", unitType: "count" }));

    expect(created).toMatchObject({ name: "Bundle", symbol: "bdl", unitType: "count", isDefault: false, isActive: true });
  });

  it("rejects duplicate names case-insensitively, including built-in names", async () => {
    await createUnit(db, form());

    await expect(createUnit(db, form({ name: " STRIP " }))).rejects.toBeInstanceOf(UnitNameTakenError);
    await expect(createUnit(db, form({ name: "kilogram" }))).rejects.toBeInstanceOf(UnitNameTakenError);
  });

  it("points to restore when the duplicate is archived", async () => {
    const strip = await createUnit(db, form());
    await setUnitArchived(db, strip.id, true);

    await expect(createUnit(db, form({ name: "strip" }))).rejects.toThrow(/archived/);
  });

  it("edits a custom unit and keeps its own name available to it", async () => {
    const strip = await createUnit(db, form());
    await createUnit(db, form({ name: "Tray", symbol: "tray" }));

    await expect(editUnit(db, strip.id, form({ name: "STRIP", symbol: "stp", unitType: "count" }))).resolves.toMatchObject({
      name: "STRIP",
      symbol: "stp",
      unitType: "count",
      isDefault: false,
    });
    await expect(editUnit(db, strip.id, form({ name: "tray" }))).rejects.toBeInstanceOf(UnitNameTakenError);
    await expect(editUnit(db, strip.id, form({ name: "Box" }))).rejects.toBeInstanceOf(UnitNameTakenError);
  });

  it("protects built-in units from editing, archiving and deleting", async () => {
    await expect(editUnit(db, "unit_piece", form({ name: "Item" }))).rejects.toBeInstanceOf(BuiltInUnitError);
    await expect(setUnitArchived(db, "unit_piece", true)).rejects.toBeInstanceOf(BuiltInUnitError);
    await expect(removeUnit(db, "unit_piece")).rejects.toBeInstanceOf(BuiltInUnitError);

    expect(await getUnitById(db, "unit_piece")).toMatchObject({ name: "Piece", symbol: "pcs", isActive: true });
  });

  it("archives and restores custom units, even when products use them", async () => {
    const strip = await createUnit(db, form());
    await addProductUsing(strip.id);

    expect(await setUnitArchived(db, strip.id, true)).toMatchObject({ isActive: false });
    expect(await setUnitArchived(db, strip.id, false)).toMatchObject({ isActive: true, isDefault: false });
  });

  it("deletes a custom unit no product uses", async () => {
    const strip = await createUnit(db, form());

    await removeUnit(db, strip.id);

    expect(await getUnitById(db, strip.id)).toBeNull();
    await expect(createUnit(db, form())).resolves.toMatchObject({ name: "Strip" });
  });

  it("refuses to delete a unit that products use, including archived units", async () => {
    const strip = await createUnit(db, form());
    await addProductUsing(strip.id);
    await setUnitArchived(db, strip.id, true);

    await expect(removeUnit(db, strip.id)).rejects.toBeInstanceOf(UnitInUseError);
    await expect(removeUnit(db, strip.id)).rejects.toThrow(/1 product,/);
    expect(await getUnitById(db, strip.id)).not.toBeNull();
  });

  it("reports missing units", async () => {
    await expect(editUnit(db, "unit_missing", form())).rejects.toBeInstanceOf(UnitNotFoundError);
    await expect(setUnitArchived(db, "unit_missing", true)).rejects.toBeInstanceOf(UnitNotFoundError);
    await expect(removeUnit(db, "unit_missing")).rejects.toBeInstanceOf(UnitNotFoundError);
  });

  it.each([
    ["an empty name", { name: "   " }],
    ["a name over 30 characters", { name: "x".repeat(31) }],
    ["an empty symbol", { symbol: " " }],
    ["a symbol over 10 characters", { symbol: "x".repeat(11) }],
    ["an unknown unit type", { unitType: "area" as UnitFormInput["unitType"] }],
  ])("rejects %s without writing", async (_label, overrides) => {
    await expect(createUnit(db, form(overrides))).rejects.toThrow();
    expect(await listUnits(db)).toHaveLength(DEFAULT_UNITS.length);
  });
});
