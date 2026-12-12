import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import type { Business } from "@/domain/business";
import type { SalePaymentInput } from "@/domain/payment";
import { newProductDefaults } from "@/features/products/schemas/product.schema";
import { addProduct } from "@/features/products/services/product.service";
import { completeSale, dayRange, getSale, listSales, SaleError } from "@/features/sales/services/sale.service";

import { NEW_BANK, OTHER_BANK, type BankFormInput } from "../schemas/bank.schema";
import { NEW_BALANCE_ADJUSTMENT } from "../schemas/balance-adjustment.schema";
import { adjustBalance, BalanceAdjustmentError, getBalances, listBalanceAdjustments, summarizePayments } from "../services/balance.service";
import { addBank, BankNameTakenError, BankNotFoundError, editBank, listBanks, setBankArchived } from "../services/bank.service";

const CASH: SalePaymentInput = { method: "cash", wallet: null, bankId: null };
const ESEWA: SalePaymentInput = { method: "wallet", wallet: "esewa", bankId: null };
const KHALTI: SalePaymentInput = { method: "wallet", wallet: "khalti", bankId: null };

function bankInput(bank: string, overrides: Partial<BankFormInput> = {}): BankFormInput {
  return { ...NEW_BANK, bank, ...overrides };
}

function transfer(bankId: string | null): SalePaymentInput {
  return { method: "bank_transfer", wallet: null, bankId };
}

describe("payments", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;

  async function sell(businessId: string, price: string, payment?: SalePaymentInput) {
    const business = businessId === shop.id ? shop : cafe;
    const product = await addProduct(db, businessId, { ...newProductDefaults(business), name: `Item ${price}`, sellingPrice: price, trackStock: false });
    return (await completeSale(db, businessId, [{ productId: product.id, quantity: 1000 }], { payments: payment ? [payment] : undefined })).sale;
  }

  const newBank = (businessId: string, bank: string, overrides: Partial<BankFormInput> = {}) => addBank(db, businessId, "NPR", bankInput(bank, overrides));

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  describe("banks", () => {
    it("adds banks from the list or by name, edits, archives and lists them per business", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank", { accountNumber: " 0123 " });
      const other = await newBank(shop.id, OTHER_BANK, { otherName: " Some Finance " });
      await newBank(cafe.id, "Nabil Bank");

      expect(nabil).toMatchObject({ businessId: shop.id, name: "Nabil Bank", accountNumber: "0123", isActive: true });
      expect(other).toMatchObject({ name: "Some Finance", accountNumber: null });
      expect((await listBanks(db, shop.id)).map((bank) => bank.name)).toEqual(["Nabil Bank", "Some Finance"]);

      expect(await editBank(db, shop.id, "NPR", nabil.id, bankInput("Global IME Bank"))).toMatchObject({ name: "Global IME Bank", accountNumber: null });
      expect(await setBankArchived(db, shop.id, nabil.id, true)).toMatchObject({ isActive: false });
      expect(await setBankArchived(db, shop.id, nabil.id, false)).toMatchObject({ isActive: true });
    });

    it("allows two accounts at one bank only with different account numbers", async () => {
      await newBank(shop.id, "Nabil Bank", { accountNumber: "111" });
      const second = await newBank(shop.id, "Nabil Bank", { accountNumber: "222" });
      await newBank(shop.id, "Nabil Bank");

      await expect(newBank(shop.id, "Nabil Bank", { accountNumber: "111" })).rejects.toBeInstanceOf(BankNameTakenError);
      await expect(newBank(shop.id, "Nabil Bank")).rejects.toBeInstanceOf(BankNameTakenError);
      await expect(editBank(db, shop.id, "NPR", second.id, bankInput("Nabil Bank", { accountNumber: "111" }))).rejects.toBeInstanceOf(BankNameTakenError);
    });

    it("needs a bank to be chosen, and a name for another bank", async () => {
      await expect(addBank(db, shop.id, "NPR", NEW_BANK)).rejects.toThrow();
      await expect(newBank(shop.id, OTHER_BANK)).rejects.toThrow();
    });

    it("saves and changes the opening balance of a bank", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank", { openingBalance: "5000" });
      expect((await getBalances(db, shop.id)).banks).toEqual([expect.objectContaining({ balance: 500000, opening: 500000 })]);

      await editBank(db, shop.id, "NPR", nabil.id, bankInput("Nabil Bank", { openingBalance: "2000" }));
      expect((await getBalances(db, shop.id)).banks).toEqual([expect.objectContaining({ balance: 200000, opening: 200000 })]);

      await editBank(db, shop.id, "NPR", nabil.id, bankInput("Nabil Bank"));
      expect((await getBalances(db, shop.id)).banks).toEqual([expect.objectContaining({ balance: 0, opening: 0 })]);
      await expect(newBank(shop.id, "NMB Bank", { openingBalance: "abc" })).rejects.toThrow();
    });

    it("does not touch another business's bank", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");

      await expect(editBank(db, cafe.id, "NPR", nabil.id, bankInput("NMB Bank"))).rejects.toBeInstanceOf(BankNotFoundError);
      await expect(setBankArchived(db, cafe.id, nabil.id, true)).rejects.toBeInstanceOf(BankNotFoundError);
    });
  });

  describe("sales", () => {
    it("records cash by default, eSewa, Khalti and bank transfers when chosen", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");

      const cash = await sell(shop.id, "100");
      const esewa = await sell(shop.id, "200", ESEWA);
      const khalti = await sell(shop.id, "250", KHALTI);
      const bank = await sell(shop.id, "300", transfer(nabil.id));

      expect(cash.payments).toEqual([expect.objectContaining({ method: "cash", wallet: null, bankId: null, bankName: null, amount: 10000 })]);
      expect(esewa.payments).toEqual([expect.objectContaining({ method: "wallet", wallet: "esewa", bankId: null, amount: 20000 })]);
      expect(khalti.payments).toEqual([expect.objectContaining({ method: "wallet", wallet: "khalti" })]);
      expect(bank.payments).toEqual([expect.objectContaining({ method: "bank_transfer", wallet: null, bankId: nabil.id, bankName: "Nabil Bank", amount: 30000 })]);
      expect(await getSale(db, shop.id, bank.id)).toEqual(bank);
      expect((await listSales(db, shop.id)).items[0].payments).toEqual([expect.objectContaining({ method: "bank_transfer", bankName: "Nabil Bank" })]);
    });

    it("ignores a wallet or bank given for another method", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");

      expect((await sell(shop.id, "100", { method: "cash", wallet: "esewa", bankId: nabil.id })).payments[0]).toMatchObject({ wallet: null, bankId: null });
      expect((await sell(shop.id, "100", { method: "wallet", wallet: "khalti", bankId: nabil.id })).payments[0]).toMatchObject({ wallet: "khalti", bankId: null });
    });

    it("needs a wallet, or an active bank of the same business", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");
      const other = await newBank(cafe.id, "NMB Bank");

      await expect(sell(shop.id, "100", { method: "wallet", wallet: null, bankId: null })).rejects.toThrow(/eSewa or Khalti/);
      await expect(sell(shop.id, "100", transfer(null))).rejects.toThrow(SaleError);
      await expect(sell(shop.id, "100", transfer(other.id))).rejects.toThrow(/no longer exists/);
      await setBankArchived(db, shop.id, nabil.id, true);
      await expect(sell(shop.id, "100", transfer(nabil.id))).rejects.toThrow(/archived/);
      await expect(sell(shop.id, "100", { ...CASH, method: "online" as never })).rejects.toThrow(/how this sale was paid/);
      expect((await listSales(db, shop.id)).items).toEqual([]);
    });
  });

  describe("split payments", () => {
    async function sellSplit(price: string, payments: SalePaymentInput[]) {
      const product = await addProduct(db, shop.id, { ...newProductDefaults(shop), name: `Split ${price}`, sellingPrice: price, trackStock: false });
      return (await completeSale(db, shop.id, [{ productId: product.id, quantity: 1000 }], { payments })).sale;
    }

    it("splits a bill between a wallet and cash", async () => {
      const sale = await sellSplit("5000", [
        { ...ESEWA, amount: 300000 },
        { ...CASH, amount: 200000 },
      ]);

      expect(sale.total).toBe(500000);
      expect(sale.payments).toEqual([
        expect.objectContaining({ method: "wallet", wallet: "esewa", amount: 300000, position: 0 }),
        expect.objectContaining({ method: "cash", amount: 200000, position: 1 }),
      ]);
      expect(await getBalances(db, shop.id)).toMatchObject({ cash: 200000, wallets: { esewa: 300000, khalti: 0 } });
      expect(await summarizePayments(db, shop.id, dayRange())).toEqual({ cash: 200000, wallets: { esewa: 300000, khalti: 0 }, bankTransfer: 0, credit: 0 });
    });

    it("splits across a bank and two wallets", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");
      const sale = await sellSplit("100", [
        { ...transfer(nabil.id), amount: 5000 },
        { ...ESEWA, amount: 3000 },
        { ...KHALTI, amount: 2000 },
      ]);

      expect(sale.payments.map((payment) => payment.amount)).toEqual([5000, 3000, 2000]);
      expect((await getBalances(db, shop.id)).banks[0]).toMatchObject({ balance: 5000 });
    });

    it("refuses payments that do not add up to the total", async () => {
      await expect(sellSplit("5000", [{ ...ESEWA, amount: 300000 }, { ...CASH, amount: 100000 }])).rejects.toThrow(/add up to Rs. 4,000/);
      await expect(sellSplit("5000", [{ ...ESEWA, amount: 300000 }, { ...CASH, amount: 300000 }])).rejects.toThrow(/add up to/);
      await expect(sellSplit("5000", [{ ...CASH, amount: 100000 }])).rejects.toThrow(/add up to/);
      expect((await listSales(db, shop.id)).items).toEqual([]);
    });

    it("needs an amount above zero for every part of a split, and at most four parts", async () => {
      await expect(sellSplit("50", [{ ...ESEWA, amount: 5000 }, { ...CASH, amount: 0 }])).rejects.toThrow(/not valid/);
      await expect(sellSplit("50", [{ ...ESEWA, amount: 5000 }, CASH])).rejects.toThrow(/how much was paid/);
      await expect(sellSplit("50", [CASH, CASH, CASH, CASH, CASH].map((line) => ({ ...line, amount: 1000 })))).rejects.toThrow(/at most 4/);
      await expect(sellSplit("50", [])).rejects.toThrow(/how this sale was paid/);
    });
  });

  describe("balances", () => {
    it("adds up openings, sales and adjustments by cash, each wallet and each bank", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");
      const global = await newBank(shop.id, "Global IME Bank", { openingBalance: "10" });
      await sell(shop.id, "100");
      await sell(shop.id, "50.50");
      await sell(shop.id, "200", ESEWA);
      await sell(shop.id, "70", KHALTI);
      await sell(shop.id, "300", transfer(nabil.id));
      await sell(cafe.id, "999");

      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { action: "opening", amount: "1000", note: "" });
      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { action: "remove", amount: "120", note: "" });
      await adjustBalance(db, shop.id, "NPR", { method: "wallet", wallet: "esewa" }, { action: "opening", amount: "40", note: "" });
      await adjustBalance(db, shop.id, "NPR", { method: "wallet", wallet: "esewa" }, { action: "remove", amount: "50", note: "Moved to bank" });
      await adjustBalance(db, shop.id, "NPR", { method: "bank_transfer", bankId: global.id }, { action: "add", amount: "50", note: "" });

      expect(await getBalances(db, shop.id)).toEqual({
        cash: 10000 + 5050 + 100000 - 12000,
        wallets: { esewa: 20000 + 4000 - 5000, khalti: 7000 },
        banks: [
          { bank: expect.objectContaining({ id: global.id }), balance: 1000 + 5000, opening: 1000 },
          { bank: expect.objectContaining({ id: nabil.id }), balance: 30000, opening: 0 },
        ],
        openings: { cash: 100000, wallets: { esewa: 4000, khalti: 0 } },
      });
      expect(await getBalances(db, cafe.id)).toMatchObject({ cash: 99900, wallets: { esewa: 0, khalti: 0 }, banks: [] });
    });

    it("replaces the opening balance when it is set again, and clears it with zero", async () => {
      const cash = { method: "cash" } as const;
      await adjustBalance(db, shop.id, "NPR", cash, { action: "opening", amount: "1000", note: "" });
      await adjustBalance(db, shop.id, "NPR", cash, { action: "opening", amount: "300", note: "" });
      expect(await getBalances(db, shop.id)).toMatchObject({ cash: 30000, openings: { cash: 30000 } });

      await expect(adjustBalance(db, shop.id, "NPR", cash, { action: "opening", amount: "0", note: "" })).resolves.toBeNull();
      expect(await getBalances(db, shop.id)).toMatchObject({ cash: 0, openings: { cash: 0 } });
      expect(await listBalanceAdjustments(db, shop.id)).toEqual([]);
    });

    it("shows archived banks only while they hold money", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank");
      const old = await newBank(shop.id, "NMB Bank");
      await sell(shop.id, "300", transfer(nabil.id));
      await setBankArchived(db, shop.id, nabil.id, true);
      await setBankArchived(db, shop.id, old.id, true);

      expect((await getBalances(db, shop.id)).banks).toEqual([
        { bank: expect.objectContaining({ id: nabil.id, isActive: false }), balance: 30000, opening: 0 },
      ]);
    });

    it("totals today's sales by cash, each wallet and bank transfer", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank", { openingBalance: "100" });
      await sell(shop.id, "100");
      await sell(shop.id, "200", ESEWA);
      await sell(shop.id, "250", KHALTI);
      await sell(shop.id, "300", transfer(nabil.id));
      await adjustBalance(db, shop.id, "NPR", { method: "cash" }, { action: "add", amount: "1000", note: "" });

      const today = dayRange();
      const tomorrow = dayRange(new Date(Date.now() + 86_400_000));
      expect(await summarizePayments(db, shop.id, today)).toEqual({ cash: 10000, wallets: { esewa: 20000, khalti: 25000 }, bankTransfer: 30000, credit: 0 });
      expect(await summarizePayments(db, shop.id, tomorrow)).toEqual({ cash: 0, wallets: { esewa: 0, khalti: 0 }, bankTransfer: 0, credit: 0 });
    });

    it("lists recent adjustments and openings with their wallet or bank, newest first", async () => {
      const nabil = await newBank(shop.id, "Nabil Bank", { openingBalance: "20" });
      await adjustBalance(db, shop.id, "NPR", { method: "wallet", wallet: "khalti" }, { action: "add", amount: "10", note: " Top up " });
      await adjustBalance(db, shop.id, "NPR", { method: "bank_transfer", bankId: nabil.id }, { action: "remove", amount: "5", note: "" });

      expect(await listBalanceAdjustments(db, shop.id)).toEqual([
        expect.objectContaining({ kind: "adjustment", method: "bank_transfer", bankName: "Nabil Bank", amount: -500, note: null }),
        expect.objectContaining({ kind: "adjustment", method: "wallet", wallet: "khalti", amount: 1000, note: "Top up" }),
        expect.objectContaining({ kind: "opening", method: "bank_transfer", bankId: nabil.id, amount: 2000 }),
      ]);
      expect(await listBalanceAdjustments(db, cafe.id)).toEqual([]);
    });

    it("rejects an empty, zero or invalid amount and another business's bank", async () => {
      const other = await newBank(cafe.id, "Nabil Bank");
      const cash = { method: "cash" } as const;

      await expect(adjustBalance(db, shop.id, "NPR", cash, NEW_BALANCE_ADJUSTMENT)).rejects.toMatchObject({ field: "amount" });
      await expect(adjustBalance(db, shop.id, "NPR", cash, { ...NEW_BALANCE_ADJUSTMENT, amount: "0" })).rejects.toBeInstanceOf(BalanceAdjustmentError);
      await expect(adjustBalance(db, shop.id, "NPR", cash, { ...NEW_BALANCE_ADJUSTMENT, amount: "1.234" })).rejects.toBeInstanceOf(BalanceAdjustmentError);
      await expect(adjustBalance(db, shop.id, "NPR", cash, { action: "opening", amount: "", note: "" })).rejects.toBeInstanceOf(BalanceAdjustmentError);
      await expect(
        adjustBalance(db, shop.id, "NPR", { method: "bank_transfer", bankId: other.id }, { ...NEW_BALANCE_ADJUSTMENT, amount: "10" }),
      ).rejects.toThrow(/no longer exists/);
      expect(await listBalanceAdjustments(db, shop.id)).toEqual([]);
    });
  });
});
