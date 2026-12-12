import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import type { Business } from "@/domain/business";
import { newProductDefaults } from "@/features/products/schemas/product.schema";
import { addProduct } from "@/features/products/services/product.service";
import { returnItems } from "@/features/sales/services/sale-return.service";
import { completeSale, getSale, listSales, SaleError } from "@/features/sales/services/sale.service";

import { NEW_CUSTOMER, type CustomerFormInput } from "../schemas/customer.schema";
import {
  addCustomer,
  countCustomers,
  CustomerNotFoundError,
  CustomerPhoneTakenError,
  editCustomer,
  getCustomer,
  listCustomers,
  setCustomerArchived,
} from "../services/customer.service";

describe("customers", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  const input = (overrides: Partial<CustomerFormInput> = {}): CustomerFormInput => ({ ...NEW_CUSTOMER, name: "Ram Bahadur", phone: "9841000001", ...overrides });

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  async function sell(customerId: string | null, price = "100") {
    const product = await addProduct(db, shop.id, { ...newProductDefaults(shop), name: `Item ${price}`, sellingPrice: price, trackStock: false });
    return (await completeSale(db, shop.id, [{ productId: product.id, quantity: 1000 }], { customerId })).sale;
  }

  it("adds a customer with a cleaned-up phone number and optional details", async () => {
    const customer = await addCustomer(db, shop.id, input({ name: "  Sita Sharma ", phone: " 984-100-0002 ", address: " Baneshwor ", note: "" }));

    expect(customer).toMatchObject({ businessId: shop.id, name: "Sita Sharma", phone: "9841000002", address: "Baneshwor", note: null, isActive: true, saleCount: 0, spent: 0, lastSaleAt: null });
    expect(await getCustomer(db, shop.id, customer.id)).toEqual(customer);
  });

  it("checks the name and phone", async () => {
    await expect(addCustomer(db, shop.id, input({ name: " " }))).rejects.toThrow("Enter the customer's name");
    await expect(addCustomer(db, shop.id, input({ phone: "" }))).rejects.toThrow("Enter a phone number");
    await expect(addCustomer(db, shop.id, input({ phone: "12345" }))).rejects.toThrow("Enter a valid phone number");
    await expect(addCustomer(db, shop.id, input({ phone: "abcdefghij" }))).rejects.toThrow("Enter a valid phone number");
    await expect(addCustomer(db, shop.id, input({ phone: "+977 9841000003" }))).resolves.toMatchObject({ phone: "+9779841000003" });
  });

  it("refuses a phone number another customer already has, even when archived", async () => {
    const ram = await addCustomer(db, shop.id, input());
    await expect(addCustomer(db, shop.id, input({ name: "Someone", phone: "984 100 0001" }))).rejects.toThrow("Ram Bahadur already has the number 984-100-0001.");

    await setCustomerArchived(db, shop.id, ram.id, true);
    await expect(addCustomer(db, shop.id, input({ name: "Someone" }))).rejects.toThrow(CustomerPhoneTakenError);
    await expect(addCustomer(db, shop.id, input({ name: "Someone" }))).rejects.toThrow("is archived. Restore them");
    await expect(addCustomer(db, cafe.id, input())).resolves.toMatchObject({ businessId: cafe.id });
  });

  it("edits a customer", async () => {
    const ram = await addCustomer(db, shop.id, input());
    const sita = await addCustomer(db, shop.id, input({ name: "Sita", phone: "9841000002" }));

    const edited = await editCustomer(db, shop.id, ram.id, input({ name: "Ram B. Thapa", address: "Patan", note: "Pays monthly" }));
    expect(edited).toMatchObject({ name: "Ram B. Thapa", phone: "9841000001", address: "Patan", note: "Pays monthly" });
    await expect(editCustomer(db, shop.id, ram.id, input({ phone: sita.phone }))).rejects.toThrow(CustomerPhoneTakenError);
    await expect(editCustomer(db, cafe.id, ram.id, input())).rejects.toThrow(CustomerNotFoundError);
  });

  it("archives and restores customers and counts them", async () => {
    const ram = await addCustomer(db, shop.id, input());
    await addCustomer(db, shop.id, input({ name: "Sita", phone: "9841000002" }));

    expect(await setCustomerArchived(db, shop.id, ram.id, true)).toMatchObject({ isActive: false });
    expect(await countCustomers(db, shop.id)).toEqual({ active: 1, owing: 0, archived: 1 });
    expect((await listCustomers(db, shop.id)).items.map((customer) => customer.name)).toEqual(["Sita"]);
    expect((await listCustomers(db, shop.id, { view: "archived" })).items.map((customer) => customer.name)).toEqual(["Ram Bahadur"]);

    await setCustomerArchived(db, shop.id, ram.id, false);
    expect(await countCustomers(db, shop.id)).toEqual({ active: 2, owing: 0, archived: 0 });
    await expect(setCustomerArchived(db, cafe.id, ram.id, true)).rejects.toThrow(CustomerNotFoundError);
  });

  it("searches by name or phone, alphabetically, a page at a time", async () => {
    await addCustomer(db, shop.id, input({ name: "sita sharma", phone: "9841000002" }));
    await addCustomer(db, shop.id, input({ name: "Ram Bahadur", phone: "9801234567" }));
    await addCustomer(db, shop.id, input({ name: "Hari 100%", phone: "015551234" }));
    await addCustomer(db, cafe.id, input({ name: "Sita Cafe", phone: "9841999999" }));

    const names = async (search: string, extra = {}) => (await listCustomers(db, shop.id, { search, ...extra })).items.map((customer) => customer.name);
    expect(await names("")).toEqual(["Hari 100%", "Ram Bahadur", "sita sharma"]);
    expect(await names("SITA")).toEqual(["sita sharma"]);
    expect(await names("980-123")).toEqual(["Ram Bahadur"]);
    expect(await names("9841")).toEqual(["sita sharma"]);
    expect(await names("%")).toEqual(["Hari 100%"]);
    expect(await names("nobody")).toEqual([]);
    expect(await names("", { limit: 1, offset: 1 })).toEqual(["Ram Bahadur"]);
    expect((await listCustomers(db, shop.id, { limit: 2 })).hasMore).toBe(true);
  });

  it("links sales to a customer and shows their totals after returns", async () => {
    const ram = await addCustomer(db, shop.id, input());
    const first = await sell(ram.id, "100");
    await sell(ram.id, "250");
    await sell(null, "999");
    await returnItems(db, shop.id, first.id, { lines: [{ saleItemId: first.items[0].id, quantity: 1000 }], refund: { method: "cash", wallet: null, bankId: null } });

    expect(first).toMatchObject({ customerId: ram.id, customerName: "Ram Bahadur" });
    expect(await getCustomer(db, shop.id, ram.id)).toMatchObject({ saleCount: 2, spent: 25000 });
    expect((await listSales(db, shop.id, { customerId: ram.id })).items.map((sale) => sale.total)).toEqual([25000, 10000]);
    expect((await listSales(db, shop.id, { search: "ram" })).items).toHaveLength(2);
    expect((await listSales(db, shop.id, { search: "9841000001" })).items).toHaveLength(2);
    expect((await getSale(db, shop.id, first.id)).customerName).toBe("Ram Bahadur");
  });

  it("only sells to an active customer of the same business", async () => {
    const ram = await addCustomer(db, shop.id, input());
    const cafeCustomer = await addCustomer(db, cafe.id, input());

    await expect(sell(cafeCustomer.id)).rejects.toThrow("no longer exists");
    await setCustomerArchived(db, shop.id, ram.id, true);
    await expect(sell(ram.id)).rejects.toThrow(SaleError);
    await expect(sell(ram.id)).rejects.toThrow("Ram Bahadur is archived");
    expect((await sell(null)).customerId).toBeNull();
  });
});
