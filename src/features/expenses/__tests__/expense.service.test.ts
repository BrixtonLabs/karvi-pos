import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import type { Business } from "@/domain/business";
import { periodRange } from "@/domain/expense";
import { NEW_BANK } from "@/features/payments/schemas/bank.schema";
import { getBalances } from "@/features/payments/services/balance.service";
import { addBank, setBankArchived } from "@/features/payments/services/bank.service";
import { dateKey, shiftDateKey } from "@/lib/date";

import { NEW_EXPENSE_CATEGORY } from "../schemas/expense-category.schema";
import { newExpenseForm, type ExpenseFormInput } from "../schemas/expense.schema";
import {
  addExpense,
  addExpenseCategory,
  editExpense,
  editExpenseCategory,
  ExpenseCategoryError,
  ExpenseError,
  ExpenseNotFoundError,
  getExpense,
  listExpenseCategories,
  listExpenses,
  removeExpense,
  removeExpenseCategory,
  setExpenseCategoryArchived,
  summarizeExpenses,
} from "../services/expense.service";

describe("expenses", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let shop: Business;
  let cafe: Business;
  const now = new Date(2026, 11, 12, 10, 0);
  const today = dateKey(now);

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    shop = await createBusiness(db, { name: "Sharma Store", businessType: "grocery_general_store" });
    cafe = await createBusiness(db, { name: "Corner Cafe", businessType: "restaurant_cafe" });
  });

  afterEach(() => db.close());

  const spend = (overrides: Partial<ExpenseFormInput> = {}, businessId = shop.id) =>
    addExpense(db, businessId, "NPR", { ...newExpenseForm(today, "expcat_rent"), amount: "15000", ...overrides }, now);

  it("comes with built-in categories and lets owners add their own", async () => {
    const custom = await addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: " Tea for staff " });
    await addExpenseCategory(db, cafe.id, { ...NEW_EXPENSE_CATEGORY, name: "Gas cylinders" });

    expect(custom).toMatchObject({ businessId: shop.id, name: "Tea for staff", isDefault: false, isActive: true });
    expect((await listExpenseCategories(db, shop.id)).map((category) => category.name)).toEqual([
      "Other",
      "Rent",
      "Salaries",
      "Transport",
      "Utilities",
      "Tea for staff",
    ]);
  });

  it("keeps category names unique and built-in categories fixed", async () => {
    await expect(addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: "rent" })).rejects.toThrow('There is already a category called "Rent".');
    const tea = await addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: "Tea" });
    await expect(addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: "TEA" })).rejects.toThrow(ExpenseCategoryError);
    await expect(addExpenseCategory(db, cafe.id, { ...NEW_EXPENSE_CATEGORY, name: "Tea" })).resolves.toMatchObject({ businessId: cafe.id });
    await expect(addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: " " })).rejects.toThrow("Enter a category name");

    await expect(editExpenseCategory(db, shop.id, "expcat_rent", { ...NEW_EXPENSE_CATEGORY, name: "Shop rent" })).rejects.toThrow("is built in");
    await expect(editExpenseCategory(db, cafe.id, tea.id, { ...NEW_EXPENSE_CATEGORY, name: "Chai" })).rejects.toThrow("no longer exists");
    expect(await editExpenseCategory(db, shop.id, tea.id, { name: "Chai", icon: "coffee", color: "#16A34A" })).toMatchObject({ name: "Chai", icon: "coffee" });
  });

  it("archives categories, and deletes only unused ones", async () => {
    const tea = await addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: "Tea" });
    const used = await spend({ categoryId: tea.id });

    await expect(removeExpenseCategory(db, shop.id, tea.id)).rejects.toThrow('"Tea" is used by 1 expense. Archive it instead.');
    expect(await setExpenseCategoryArchived(db, shop.id, tea.id, true)).toMatchObject({ isActive: false });
    await expect(spend({ categoryId: tea.id })).rejects.toThrow('"Tea" is archived');
    await expect(editExpense(db, shop.id, "NPR", used.id, { ...newExpenseForm(today, tea.id), amount: "200" }, now)).resolves.toMatchObject({ amount: 20000 });
    await expect(addExpenseCategory(db, shop.id, { ...NEW_EXPENSE_CATEGORY, name: "Tea" })).rejects.toThrow("is archived. Restore it instead.");

    await removeExpense(db, shop.id, used.id);
    await removeExpenseCategory(db, shop.id, tea.id);
    expect((await listExpenseCategories(db, shop.id)).some((category) => category.id === tea.id)).toBe(false);
    await expect(removeExpenseCategory(db, shop.id, "expcat_other")).rejects.toThrow("is built in");
  });

  it("records an expense with its category, payment, date and note", async () => {
    const expense = await spend({ note: " December rent ", spentOn: shiftDateKey(today, -3) });

    expect(expense).toMatchObject({ businessId: shop.id, categoryId: "expcat_rent", categoryName: "Rent", amount: 1500000, method: "cash", note: "December rent" });
    expect(dateKey(new Date(expense.spentAt))).toBe(shiftDateKey(today, -3));
    expect(await spend({ spentOn: today })).toMatchObject({ spentAt: now.toISOString() });
  });

  it("checks expenses", async () => {
    const bank = await addBank(db, shop.id, "NPR", { ...NEW_BANK, bank: "Nabil Bank" });
    await expect(spend({ amount: "" })).rejects.toThrow("Enter an amount");
    await expect(spend({ amount: "0" })).rejects.toThrow(ExpenseError);
    await expect(spend({ categoryId: "" })).rejects.toThrow("Choose a category");
    await expect(spend({ categoryId: "missing" })).rejects.toThrow("no longer exists");
    await expect(spend({ spentOn: shiftDateKey(today, 1) })).rejects.toThrow("The date can't be in the future");
    await expect(spend({ spentOn: shiftDateKey(today, -366) })).rejects.toThrow("within the last year");
    await expect(spend({ method: "bank_transfer" })).rejects.toThrow("Choose the bank it was paid from");
    await setBankArchived(db, shop.id, bank.id, true);
    await expect(spend({ method: "bank_transfer", bankId: bank.id })).rejects.toThrow("is archived");
    const cafeTea = await addExpenseCategory(db, cafe.id, { ...NEW_EXPENSE_CATEGORY, name: "Tea" });
    await expect(spend({ categoryId: cafeTea.id })).rejects.toThrow("no longer exists");
  });

  it("edits and deletes expenses, keeping the time when the day does not change", async () => {
    const bank = await addBank(db, shop.id, "NPR", { ...NEW_BANK, bank: "Nabil Bank" });
    const expense = await spend();
    const later = new Date(now.getTime() + 3_600_000);

    const edited = await editExpense(
      db,
      shop.id,
      "NPR",
      expense.id,
      { ...newExpenseForm(today, "expcat_utilities"), amount: "2500", method: "bank_transfer", bankId: bank.id, note: "Electricity" },
      later,
    );
    expect(edited).toMatchObject({ categoryName: "Utilities", amount: 250000, bankName: "Nabil Bank", note: "Electricity", spentAt: expense.spentAt });
    await expect(editExpense(db, cafe.id, "NPR", expense.id, newExpenseForm(today, "expcat_rent"), now)).rejects.toThrow(ExpenseNotFoundError);

    await expect(removeExpense(db, cafe.id, expense.id)).rejects.toThrow(ExpenseNotFoundError);
    await removeExpense(db, shop.id, expense.id);
    await expect(getExpense(db, shop.id, expense.id)).rejects.toThrow(ExpenseNotFoundError);
  });

  it("takes expenses out of the balance they were paid from", async () => {
    const bank = await addBank(db, shop.id, "NPR", { ...NEW_BANK, bank: "Nabil Bank" });
    await spend({ amount: "300" });
    await spend({ amount: "200", method: "wallet", wallet: "esewa" });
    await spend({ amount: "1000", method: "bank_transfer", bankId: bank.id });

    const balances = await getBalances(db, shop.id);
    expect(balances.cash).toBe(-30000);
    expect(balances.wallets.esewa).toBe(-20000);
    expect(balances.banks[0].balance).toBe(-100000);
  });

  it("lists and totals expenses by period and category", async () => {
    await spend({ amount: "15000", spentOn: today });
    await spend({ amount: "500", categoryId: "expcat_transport", spentOn: shiftDateKey(today, -1) });
    await spend({ amount: "300", categoryId: "expcat_transport", spentOn: shiftDateKey(today, -20) });
    await spend({ amount: "9999" }, cafe.id);

    const month = periodRange("month", now) ?? undefined;
    const page = await listExpenses(db, shop.id, { ...month });
    expect(page.items.map((expense) => expense.amount)).toEqual([1500000, 50000]);
    expect((await listExpenses(db, shop.id)).items).toHaveLength(3);
    expect((await listExpenses(db, shop.id, { categoryId: "expcat_transport" })).items.map((expense) => expense.amount)).toEqual([50000, 30000]);
    expect((await listExpenses(db, shop.id, { limit: 1 })).hasMore).toBe(true);

    expect(await summarizeExpenses(db, shop.id)).toEqual({
      total: 1580000,
      count: 3,
      byCategory: [
        expect.objectContaining({ categoryId: "expcat_rent", name: "Rent", total: 1500000, count: 1 }),
        expect.objectContaining({ categoryId: "expcat_transport", name: "Transport", total: 80000, count: 2 }),
      ],
    });
    expect((await summarizeExpenses(db, shop.id, { ...periodRange("today", now) })).total).toBe(1500000);
  });
});
