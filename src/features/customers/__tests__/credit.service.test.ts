import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import type { Business } from "@/domain/business";
import type { SalePaymentInput } from "@/domain/payment";
import { NEW_BANK } from "@/features/payments/schemas/bank.schema";
import { getBalances, summarizePayments } from "@/features/payments/services/balance.service";
import { addBank, setBankArchived } from "@/features/payments/services/bank.service";
import { newProductDefaults } from "@/features/products/schemas/product.schema";
import { addProduct } from "@/features/products/services/product.service";
import { returnItems } from "@/features/sales/services/sale-return.service";
import { completeSale, dayRange, getSale, SaleError } from "@/features/sales/services/sale.service";
import { dateKey, shiftDateKey } from "@/lib/date";

import { newCreditPayment, type CreditPaymentInput } from "../schemas/credit-payment.schema";
import { NEW_CUSTOMER } from "../schemas/customer.schema";
import { CreditPaymentError, listCreditHistory, recordCreditPayment, summarizeCredit } from "../services/credit.service";
import { addCustomer, countCustomers, CustomerNotFoundError, getCustomer, listCustomers, setCustomerArchived } from "../services/customer.service";

const CASH: SalePaymentInput = { method: "cash", wallet: null, bankId: null };
const CREDIT: SalePaymentInput = { method: "credit", wallet: null, bankId: null };

describe("customer credit", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;
  const now = new Date();
  const today = dateKey(now);

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  const customer = (name = "Ram", phone = "9841000001", businessId = shop.id) => addCustomer(db, businessId, { ...NEW_CUSTOMER, name, phone });

  async function sell(customerId: string | null, price: string, payments: SalePaymentInput[] = [CREDIT], businessId = shop.id) {
    const business = businessId === shop.id ? shop : cafe;
    const product = await addProduct(db, businessId, { ...newProductDefaults(business), name: `Item ${price}`, sellingPrice: price, trackStock: false });
    return (await completeSale(db, businessId, [{ productId: product.id, quantity: 1000 }], { customerId, payments })).sale;
  }

  const pay = (customerId: string, overrides: Partial<CreditPaymentInput> = {}, businessId = shop.id) =>
    recordCreditPayment(db, businessId, "NPR", customerId, { ...newCreditPayment(0, "NPR", today), ...overrides }, new Date());

  const balanceOf = async (id: string) => (await getCustomer(db, shop.id, id)).balance;

  it("sells fully or partly on udharo to a customer", async () => {
    const ram = await customer();
    const full = await sell(ram.id, "500");
    const part = await sell(ram.id, "1000", [
      { ...CASH, amount: 30000 },
      { ...CREDIT, amount: 70000 },
    ]);

    expect(full.payments).toMatchObject([{ method: "credit", amount: 50000 }]);
    expect(part.payments.map((payment) => payment.method)).toEqual(["cash", "credit"]);
    expect(await balanceOf(ram.id)).toBe(120000);
    expect((await getBalances(db, shop.id)).cash).toBe(30000);
    expect(await summarizePayments(db, shop.id, dayRange(new Date()))).toMatchObject({ cash: 30000, credit: 120000 });
    expect(await summarizeCredit(db, shop.id)).toEqual({ customers: 1, total: 120000 });
  });

  it("needs a customer and only one udharo line", async () => {
    const ram = await customer();
    await expect(sell(null, "500")).rejects.toThrow("Choose a customer to sell on udharo.");
    await expect(
      sell(ram.id, "500", [
        { ...CREDIT, amount: 20000 },
        { ...CREDIT, amount: 30000 },
      ]),
    ).rejects.toThrow(SaleError);
  });

  it("records repayments that lower the balance and add to the money received", async () => {
    const ram = await customer();
    const bank = await addBank(db, shop.id, "NPR", { ...NEW_BANK, bank: "Nabil Bank" });
    await sell(ram.id, "1000");

    const first = await pay(ram.id, { amount: "300", note: " First part " });
    expect(first).toMatchObject({ customerId: ram.id, amount: 30000, method: "cash", note: "First part" });
    expect(Date.parse(first.paidAt)).toBeGreaterThanOrEqual(now.getTime());
    await pay(ram.id, { amount: "200", method: "bank_transfer", bankId: bank.id, paidOn: shiftDateKey(today, -2) });
    await pay(ram.id, { amount: "100", method: "wallet", wallet: "khalti" });

    expect(await balanceOf(ram.id)).toBe(40000);
    const balances = await getBalances(db, shop.id);
    expect(balances.cash).toBe(30000);
    expect(balances.wallets.khalti).toBe(10000);
    expect(balances.banks[0].balance).toBe(20000);
  });

  it("checks repayments", async () => {
    const ram = await customer();
    const bank = await addBank(db, shop.id, "NPR", { ...NEW_BANK, bank: "Nabil Bank" });
    await expect(pay(ram.id, { amount: "100" })).rejects.toThrow("Ram doesn't owe anything.");
    await sell(ram.id, "500");

    await expect(pay(ram.id, { amount: "600" })).rejects.toThrow("They owe Rs. 500. Enter that or less.");
    await expect(pay(ram.id, { amount: "" })).rejects.toThrow("Enter an amount");
    await expect(pay(ram.id, { amount: "0" })).rejects.toThrow(CreditPaymentError);
    await expect(pay(ram.id, { amount: "100", paidOn: shiftDateKey(today, 1) })).rejects.toThrow("The date can't be in the future");
    await expect(pay(ram.id, { amount: "100", paidOn: shiftDateKey(today, -400) })).rejects.toThrow("within the last year");
    await expect(pay(ram.id, { amount: "100", method: "bank_transfer" })).rejects.toThrow("Choose the bank");
    await setBankArchived(db, shop.id, bank.id, true);
    await expect(pay(ram.id, { amount: "100", method: "bank_transfer", bankId: bank.id })).rejects.toThrow("is archived");
    await expect(pay(ram.id, { amount: "100" }, cafe.id)).rejects.toThrow(CustomerNotFoundError);

    await setCustomerArchived(db, shop.id, ram.id, true);
    await expect(pay(ram.id, { amount: "500" })).resolves.toMatchObject({ amount: 50000 });
    expect(await balanceOf(ram.id)).toBe(0);
  });

  it("takes returns of an udharo sale off the balance first, then gives money back", async () => {
    const ram = await customer();
    const sale = await sell(ram.id, "1000", [
      { ...CASH, amount: 40000 },
      { ...CREDIT, amount: 60000 },
    ]);
    await pay(ram.id, { amount: "200" });

    const { saleReturn } = await returnItems(db, shop.id, sale.id, {
      lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }],
      refund: { method: "wallet", wallet: "esewa", bankId: null },
    });
    expect(saleReturn).toMatchObject({ refundAmount: 100000, creditAmount: 40000, refundMethod: "wallet", wallet: "esewa" });
    expect(await balanceOf(ram.id)).toBe(0);
    expect((await getBalances(db, shop.id)).wallets.esewa).toBe(-60000);

    const product = await addProduct(db, shop.id, { ...newProductDefaults(shop), name: "Two", sellingPrice: "100", trackStock: false });
    const twoLines = await completeSale(db, shop.id, [{ productId: product.id, quantity: 2000 }], { customerId: ram.id, payments: [CREDIT] });
    expect(await balanceOf(ram.id)).toBe(20000);

    const partly = await returnItems(db, shop.id, twoLines.sale.id, {
      lines: [{ saleItemId: twoLines.sale.items[0].id, quantity: 1000 }],
      refund: { method: "wallet", wallet: "khalti", bankId: null },
    });
    expect(partly.saleReturn).toMatchObject({ refundAmount: 10000, creditAmount: 10000, refundMethod: "cash", wallet: null });
    expect(await balanceOf(ram.id)).toBe(10000);
    expect((await getBalances(db, shop.id)).wallets.khalti).toBe(0);
    expect((await getSale(db, shop.id, twoLines.sale.id)).returns[0].creditAmount).toBe(10000);
  });

  it("shows the credit history with the balance after each entry", async () => {
    const ram = await customer();
    const sale = await sell(ram.id, "500");
    await pay(ram.id, { amount: "100", note: "Paid at the door", paidOn: today });
    await returnItems(db, shop.id, sale.id, { lines: [{ saleItemId: sale.items[0].id, quantity: 1000 }], refund: { method: "cash", wallet: null, bankId: null } });

    const { items, hasMore } = await listCreditHistory(db, shop.id, ram.id);
    expect(hasMore).toBe(false);
    expect(items.map(({ kind, amount, balanceAfter }) => ({ kind, amount, balanceAfter }))).toEqual([
      { kind: "return", amount: -40000, balanceAfter: 0 },
      { kind: "payment", amount: -10000, balanceAfter: 40000 },
      { kind: "sale", amount: 50000, balanceAfter: 50000 },
    ]);
    expect(items[1]).toMatchObject({ method: "cash", note: "Paid at the door" });
    expect(items[2]).toMatchObject({ saleId: sale.id, number: sale.saleNumber });
    expect((await listCreditHistory(db, shop.id, ram.id, { limit: 1, offset: 1 })).items[0].kind).toBe("payment");
    expect((await listCreditHistory(db, cafe.id, ram.id)).items).toEqual([]);
  });

  it("lists customers who owe money, largest first, archived ones included", async () => {
    const ram = await customer("Ram", "9841000001");
    const sita = await customer("Sita", "9841000002");
    const hari = await customer("Hari", "9841000003");
    await customer("Gita", "9841000004");
    const other = await customer("Cafe Ram", "9841000001", cafe.id);
    await sell(ram.id, "200");
    await sell(sita.id, "900");
    await sell(hari.id, "400");
    await sell(other.id, "5000", [CREDIT], cafe.id);
    await setCustomerArchived(db, shop.id, hari.id, true);

    const owing = await listCustomers(db, shop.id, { view: "owing" });
    expect(owing.items.map((entry) => [entry.name, entry.balance])).toEqual([
      ["Sita", 90000],
      ["Hari", 40000],
      ["Ram", 20000],
    ]);
    expect((await listCustomers(db, shop.id, { view: "owing", search: "ra" })).items.map((entry) => entry.name)).toEqual(["Ram"]);
    expect(await countCustomers(db, shop.id)).toEqual({ active: 3, owing: 3, archived: 1 });
    expect(await summarizeCredit(db, shop.id)).toEqual({ customers: 3, total: 150000 });
  });
});
