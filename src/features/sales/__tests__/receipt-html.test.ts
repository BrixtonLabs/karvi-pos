import type { SaleWithItems } from "@/domain/sale";

import { escapeHtml, receiptFileName, saleReceiptHtml } from "../receipt-html";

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
    { id: "i-1", saleId: "s-1", productId: "p", productName: "Coca-Cola <500ml>", unitSymbol: null, quantity: 2000, unitPrice: 6000, costPrice: 4500, discount: null, discountAmount: 0, lineTotal: 12000, position: 0, returnedQuantity: 1000 },
    { id: "i-2", saleId: "s-1", productId: "r", productName: "Rice", unitSymbol: "kg", quantity: 1500, unitPrice: 6000, costPrice: 0, discount: null, discountAmount: 0, lineTotal: 9000, position: 1, returnedQuantity: 0 },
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
      items: [{ id: "ri-1", returnId: "r-1", saleItemId: "i-1", productId: "p", productName: "Coca-Cola <500ml>", unitSymbol: null, quantity: 1000, amount: 6780, position: 0 }],
    },
  ],
};

describe("receipt", () => {
  const html = saleReceiptHtml(sale, { name: "Sharma & Sons", currency: "NPR", phone: "9800000000", address: "Baneshwor, Kathmandu" });

  it("shows the business, items, totals, payments and returns", () => {
    expect(html).toContain("<h1>Sharma &amp; Sons</h1>");
    expect(html).toContain("Baneshwor, Kathmandu");
    expect(html).toContain("Phone 9800000000");
    expect(html).toContain("Sale #7");
    expect(html).toContain("1.5 kg × Rs. 60");
    expect(html).toContain("1 returned");
    expect(html).toContain("Discount (Rs. 10)");
    expect(html).toContain("Tax (13%)");
    expect(html).toContain("Rs. 226");
    expect(html).toContain("Paid by eSewa");
    expect(html).toContain("Return #1");
    expect(html).toContain("Refunded by Cash");
    expect(html).toContain("Net after returns");
    expect(html).toContain("Rs. 158.20");
  });

  it("escapes what the owner typed", () => {
    expect(html).toContain("Coca-Cola &lt;500ml&gt;");
    expect(html).not.toContain("<500ml>");
    expect(escapeHtml(`"Tom's" <b>&`)).toBe("&quot;Tom&#39;s&quot; &lt;b&gt;&amp;");
  });

  it("leaves out empty sections for a simple sale", () => {
    const simple = saleReceiptHtml(
      { ...sale, discount: null, discountAmount: 0, taxAmount: 0, payments: [sale.payments[1]], returns: [], refunded: 0, items: [{ ...sale.items[1] }] },
      { name: "Shop", currency: "NPR" },
    );
    expect(simple).toContain("Paid by");
    expect(simple).toContain("Cash");
    expect(simple).not.toContain("Subtotal");
    expect(simple).not.toContain("Return #");
    expect(simple).not.toContain("Phone");
  });

  it("names the file after the sale", () => {
    expect(receiptFileName(7)).toBe("Receipt-Sale-7.pdf");
  });
});
