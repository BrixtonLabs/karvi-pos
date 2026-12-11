import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import type { Business } from "@/domain/business";
import type { SalePayment } from "@/domain/payment";
import { newProductDefaults } from "@/features/products/schemas/product.schema";
import { addProduct } from "@/features/products/services/product.service";
import { completeSale, dayRange, getSale, listSales, SaleError } from "@/features/sales/services/sale.service";

import { NEW_BALANCE_ADJUSTMENT } from "../schemas/balance-adjustment.schema";
import { adjustBalance, BalanceAdjustmentError, getBalances, listBalanceAdjustments, summarizePayments } from "../services/balance.service";
import { addBank, BankNameTakenError, BankNotFoundError, editBank, listBanks, setBankArchived } from "../services/bank.service";

describe("payments", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  async function sell(businessId: string, price: string, payment?: SalePayment) {
    const business = businessId === shop.id ? shop : cafe;
    const product = await addProduct(db, businessId, { ...newProductDefaults(business), name: `Item ${price}`, sellingPrice: price, trackStock: false });
    return (await completeSale(db, businessId, [{ productId: product.id, quantity: 1000 }], { payment })).sale;
  }

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  describe("banks", () => {
    it("adds, edits, archives and lists banks for each business", async () => {
      const nabil = await addBank(db, shop.id, { name: "  Nabil Bank ", accountNumber: " 0123 " });
      await addBank(db, shop.id, { name: "Global IME", accountNumber: "" });
      await addBank(db, cafe.id, { name: "Nabil Bank", accountNumber: "" });

      expect(nabil).toMatchObject({ businessId: shop.id, name: "Nabil Bank", accountNumber: "0123", isActive: true });
      expect((await listBanks(db, shop.id)).map((bank) => bank.name)).toEqual(["Global IME", "Nabil Bank"]);

      expect(await editBank(db, shop.id, nabil.id, { name: "Nabil Bank Savings", accountNumber: "" })).toMatchObject({
        name: "Nabil Bank Savings",
        accountNumber: null,
      });
      expect(await setBankArchived(db, shop.id, nabil.id, true)).toMatchObject({ isActive: false });
      expect(await setBankArchived(db, shop.id, nabil.id, false)).toMatchObject({ isActive: true });
    });

    it("refuses a name already used in the same business", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });
      const global = await addBank(db, shop.id, { name: "Global IME", accountNumber: "" });

      await expect(addBank(db, shop.id, { name: "NABIL BANK", accountNumber: "" })).rejects.toBeInstanceOf(BankNameTakenError);
      await expect(editBank(db, shop.id, global.id, { name: "nabil bank", accountNumber: "" })).rejects.toBeInstanceOf(BankNameTakenError);
      await expect(editBank(db, shop.id, nabil.id, { name: "NABIL BANK", accountNumber: "" })).resolves.toMatchObject({ name: "NABIL BANK" });
    });

    it("does not touch another business's bank", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });

      await expect(editBank(db, cafe.id, nabil.id, { name: "Mine", accountNumber: "" })).rejects.toBeInstanceOf(BankNotFoundError);
      await expect(setBankArchived(db, cafe.id, nabil.id, true)).rejects.toBeInstanceOf(BankNotFoundError);
    });
  });

  describe("sales", () => {
    it("records cash by default, and online and bank transfer when chosen", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });

      const cash = await sell(shop.id, "100");
      const online = await sell(shop.id, "200", { method: "online", bankId: null });
      const bank = await sell(shop.id, "300", { method: "bank_transfer", bankId: nabil.id });

      expect(cash).toMatchObject({ paymentMethod: "cash", bankId: null, bankName: null });
      expect(online).toMatchObject({ paymentMethod: "online", bankId: null });
      expect(bank).toMatchObject({ paymentMethod: "bank_transfer", bankId: nabil.id, bankName: "Nabil Bank" });
      expect(await getSale(db, shop.id, bank.id)).toEqual(bank);
      expect((await listSales(db, shop.id)).items[0]).toMatchObject({ paymentMethod: "bank_transfer", bankName: "Nabil Bank" });
    });

    it("ignores a bank given for cash or online sales", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });

      expect(await sell(shop.id, "100", { method: "online", bankId: nabil.id })).toMatchObject({ paymentMethod: "online", bankId: null });
    });

    it("needs an active bank of the same business for a bank transfer", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });
      const other = await addBank(db, cafe.id, { name: "Cafe Bank", accountNumber: "" });

      await expect(sell(shop.id, "100", { method: "bank_transfer", bankId: null })).rejects.toThrow(SaleError);
      await expect(sell(shop.id, "100", { method: "bank_transfer", bankId: other.id })).rejects.toThrow(/no longer exists/);
      await setBankArchived(db, shop.id, nabil.id, true);
      await expect(sell(shop.id, "100", { method: "bank_transfer", bankId: nabil.id })).rejects.toThrow(/archived/);
      await expect(sell(shop.id, "100", { method: "card" as never, bankId: null })).rejects.toThrow(/how this sale was paid/);
      expect((await listSales(db, shop.id)).items).toEqual([]);
    });
  });

  describe("balances", () => {
    it("adds up sales and adjustments by cash, online and each bank", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });
      const global = await addBank(db, shop.id, { name: "Global IME", accountNumber: "" });
      await sell(shop.id, "100");
      await sell(shop.id, "50.50");
      await sell(shop.id, "200", { method: "online", bankId: null });
      await sell(shop.id, "300", { method: "bank_transfer", bankId: nabil.id });
      await sell(cafe.id, "999");

      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { direction: "add", amount: "1000", note: "Opening balance" });
      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { direction: "remove", amount: "120", note: "" });
      await adjustBalance(db, shop.id, "NPR", { method: "online" }, { direction: "remove", amount: "50", note: "Moved to bank" });
      await adjustBalance(db, shop.id, "NPR", { method: "bank_transfer", bankId: global.id }, { direction: "add", amount: "50", note: "" });

      expect(await getBalances(db, shop.id)).toEqual({
        cash: 10000 + 5050 + 100000 - 12000,
        online: 20000 - 5000,
        banks: [
          { bank: expect.objectContaining({ id: global.id }), balance: 5000 },
          { bank: expect.objectContaining({ id: nabil.id }), balance: 30000 },
        ],
      });
      expect(await getBalances(db, cafe.id)).toEqual({ cash: 99900, online: 0, banks: [] });
    });

    it("shows archived banks only while they hold money", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });
      const old = await addBank(db, shop.id, { name: "Old Bank", accountNumber: "" });
      await sell(shop.id, "300", { method: "bank_transfer", bankId: nabil.id });
      await setBankArchived(db, shop.id, nabil.id, true);
      await setBankArchived(db, shop.id, old.id, true);

      expect((await getBalances(db, shop.id)).banks).toEqual([{ bank: expect.objectContaining({ id: nabil.id, isActive: false }), balance: 30000 }]);
    });

    it("totals today's sales by payment method", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });
      await sell(shop.id, "100");
      await sell(shop.id, "200", { method: "online", bankId: null });
      await sell(shop.id, "300", { method: "bank_transfer", bankId: nabil.id });
      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { direction: "add", amount: "1000", note: "" });

      const today = dayRange();
      const tomorrow = dayRange(new Date(Date.now() + 86_400_000));
      expect(await summarizePayments(db, shop.id, today)).toEqual({ cash: 10000, online: 20000, bank_transfer: 30000 });
      expect(await summarizePayments(db, shop.id, tomorrow)).toEqual({ cash: 0, online: 0, bank_transfer: 0 });
    });

    it("lists recent adjustments with their bank, newest first", async () => {
      const nabil = await addBank(db, shop.id, { name: "Nabil Bank", accountNumber: "" });
      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { direction: "add", amount: "10", note: " Opening " });
      await adjustBalance(db, shop.id, "NPR", { method: "bank_transfer", bankId: nabil.id }, { direction: "remove", amount: "5", note: "" });

      expect(await listBalanceAdjustments(db, shop.id)).toEqual([
        expect.objectContaining({ method: "bank_transfer", bankId: nabil.id, bankName: "Nabil Bank", amount: -500, note: null }),
        expect.objectContaining({ method: "cash", bankId: null, amount: 1000, note: "Opening" }),
      ]);
      expect(await listBalanceAdjustments(db, cafe.id)).toEqual([]);
    });

    it("rejects an empty, zero or invalid amount and another business's bank", async () => {
      const other = await addBank(db, cafe.id, { name: "Cafe Bank", accountNumber: "" });
      const cash = { method: "cash" } as const;

      await expect(adjustBalance(db, shop.id, "NPR", cash, NEW_BALANCE_ADJUSTMENT)).rejects.toMatchObject({ field: "amount" });
      await expect(adjustBalance(db, shop.id, "NPR", cash, { ...NEW_BALANCE_ADJUSTMENT, amount: "0" })).rejects.toBeInstanceOf(BalanceAdjustmentError);
      await expect(adjustBalance(db, shop.id, "NPR", cash, { ...NEW_BALANCE_ADJUSTMENT, amount: "1.234" })).rejects.toBeInstanceOf(BalanceAdjustmentError);
      await expect(
        adjustBalance(db, shop.id, "NPR", { method: "bank_transfer", bankId: other.id }, { ...NEW_BALANCE_ADJUSTMENT, amount: "10" }),
      ).rejects.toThrow(/no longer exists/);
      expect(await listBalanceAdjustments(db, shop.id)).toEqual([]);
    });
  });
});
