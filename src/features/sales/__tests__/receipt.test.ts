import type { SaleWithItems } from "@/domain/sale";

import { saleReceiptText } from "../receipt";

const sale: SaleWithItems = {
  id: "s-1",
  businessId: "biz-1",
  saleNumber: 7,
  itemCount: 2,
  subtotal: 21000,
  discount: { type: "amount", value: 1000 },
  discountAmount: 1000,
  taxRate: 1300,
  taxAmount: 2600,
  total: 22600,
  payments: [
    { id: "p-1", saleId: "s-1", method: "wallet", wallet: "esewa", bankId: null, bankName: null, amount: 12600, position: 0 },
    { id: "p-2", saleId: "s-1", method: "cash", wallet: null, bankId: null, bankName: null, amount: 10000, position: 1 },
  ],
  refunded: 6780,
  returnState: "partial",
  createdAt: "2026-12-11T05:00:00.000Z",
  items: [
    { id: "i-1", saleId: "s-1", productId: "p", productName: "Coca-Cola 500ml", unitSymbol: null, quantity: 2000, unitPrice: 6000, costPrice: 4500, discount: null, discountAmount: 0, lineTotal: 12000, position: 0, returnedQuantity: 1000 },
    { id: "i-2", saleId: "s-1", productName: "Rice", productId: "r", unitSymbol: "kg", quantity: 1500, unitPrice: 6000, costPrice: 0, discount: { type: "percent", value: 0 }, discountAmount: 0, lineTotal: 9000, position: 1, returnedQuantity: 0 },
  ],
  returns: [
    {
      id: "r-1",
      businessId: "biz-1",
      saleId: "s-1",
      returnNumber: 1,
      itemCount: 1,
      refundAmount: 6780,
      refundMethod: "cash",
      wallet: null,
      bankId: null,
      bankName: null,
      note: null,
      createdAt: "2026-12-11T06:00:00.000Z",
      items: [{ id: "ri-1", returnId: "r-1", saleItemId: "i-1", productId: "p", productName: "Coca-Cola 500ml", unitSymbol: null, quantity: 1000, amount: 6780, position: 0 }],
    },
  ],
};

describe("saleReceiptText", () => {
  it("lists the items, totals, payments and returns", () => {
    const text = saleReceiptText(sale, { name: "Sharma Store", currency: "NPR" });

    expect(text).toContain("Sharma Store\nSale #7");
    expect(text).toContain("Coca-Cola 500ml\n  2 × Rs. 60 = Rs. 120");
    expect(text).toContain("  1.5 kg × Rs. 60 = Rs. 90");
    expect(text).toContain("Subtotal: Rs. 210");
    expect(text).toContain("Discount (Rs. 10): −Rs. 10");
    expect(text).toContain("Tax (13%): +Rs. 26");
    expect(text).toContain("Total: Rs. 226");
    expect(text).toContain("Paid by:\n  eSewa: Rs. 126\n  Cash: Rs. 100");
    expect(text).toContain("Return #1");
    expect(text).toContain("  Coca-Cola 500ml × 1: −Rs. 67.80");
    expect(text).toContain("  Refunded by Cash: Rs. 67.80");
    expect(text).toContain("Net after returns: Rs. 158.20");
    expect(text.endsWith("Thank you!")).toBe(true);
  });

  it("names a single payment on one line", () => {
    const simple = { ...sale, discount: null, taxAmount: 0, payments: [sale.payments[1]], returns: [], refunded: 0 };
    const text = saleReceiptText(simple, { name: "Sharma Store", currency: "NPR" });
    expect(text).toContain("Paid by: Cash");
    expect(text).not.toContain("Subtotal");
    expect(text).not.toContain("Net after returns");
  });
});
