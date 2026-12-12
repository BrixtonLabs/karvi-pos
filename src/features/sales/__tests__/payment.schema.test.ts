import { newPaymentLine, paidSoFar, paymentFormSchema } from "../schemas/payment.schema";

describe("payment form", () => {
  const schema = paymentFormSchema("NPR", 500000);

  it("pays the whole total one way", () => {
    expect(schema.parse({ split: false, lines: [newPaymentLine({ method: "wallet", wallet: "khalti", amount: "12" })] })).toEqual([
      { method: "wallet", wallet: "khalti", bankId: null, amount: null },
    ]);
  });

  it("splits a 5000 bill into 3000 by eSewa and 2000 in cash", () => {
    const lines = [newPaymentLine({ method: "wallet", amount: "3000" }), newPaymentLine({ amount: "2000" })];
    expect(paidSoFar(lines, "NPR")).toBe(500000);
    expect(schema.parse({ split: true, lines })).toEqual([
      { method: "wallet", wallet: "esewa", bankId: null, amount: 300000 },
      { method: "cash", wallet: null, bankId: null, amount: 200000 },
    ]);
  });

  it("explains what is wrong with a split", () => {
    const issues = (lines: ReturnType<typeof newPaymentLine>[]) =>
      (schema.safeParse({ split: true, lines }).error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]);

    expect(issues([newPaymentLine({ amount: "3000" }), newPaymentLine({ amount: "1000" })])).toEqual([
      ["lines", "The payments add up to Rs. 4,000, but the total is Rs. 5,000."],
    ]);
    expect(issues([newPaymentLine({ amount: "" }), newPaymentLine({ amount: "0" }), newPaymentLine({ amount: "abc" })])).toEqual([
      ["lines.0.amount", "Enter an amount"],
      ["lines.1.amount", "Enter an amount above zero"],
      ["lines.2.amount", "Enter a valid amount, like 500"],
    ]);
    expect(issues([newPaymentLine({ method: "bank_transfer", amount: "5000" })])).toEqual([["lines.0.bankId", "Choose the bank it was paid into"]]);
  });

  it("sells on udharo only with a customer, once per sale", () => {
    const withCustomer = paymentFormSchema("NPR", 500000, true);
    const credit = [newPaymentLine({ amount: "1000" }), newPaymentLine({ method: "credit", amount: "4000" })];
    expect(withCustomer.parse({ split: true, lines: credit })).toEqual([
      { method: "cash", wallet: null, bankId: null, amount: 100000 },
      { method: "credit", wallet: null, bankId: null, amount: 400000 },
    ]);

    const problems = (target: typeof schema, lines: ReturnType<typeof newPaymentLine>[]) =>
      (target.safeParse({ split: lines.length > 1, lines }).error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]);
    expect(problems(schema, [newPaymentLine({ method: "credit" })])).toEqual([["lines.0.method", "Choose a customer to sell on udharo"]]);
    expect(
      problems(withCustomer, [newPaymentLine({ method: "credit", amount: "1000" }), newPaymentLine({ method: "credit", amount: "4000" })]),
    ).toEqual([["lines.1.method", "Add udharo only once"]]);
  });
});
