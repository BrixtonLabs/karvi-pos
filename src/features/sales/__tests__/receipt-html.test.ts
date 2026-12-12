import type { SaleWithItems } from "@/domain/sale";

import { escapeHtml, receiptFileName, receiptPageHeight, receiptSummary, saleReceiptHtml } from "../receipt-html";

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
  customerId: null,
  customerName: null,
  customerPhone: null,
  refunded: 6780,
  returnState: "partial",
  createdAt: "2026-12-11T05:00:00.000Z",
  items: [
    { id: "i-1", saleId: "s-1", productId: "p", productName: "Coca-Cola <500ml>", unitSymbol: null, quantity: 2000, unitPrice: 6000, costPrice: 4500, discount: null, discountAmount: 0, lineTotal: 12000, position: 0, returnedQuantity: 1000 },
    { id: "i-2", saleId: "s-1", productId: "r", productName: "Rice", unitSymbol: "kg", quantity: 1500, unitPrice: 6000, costPrice: 0, discount: { type: "percent", value: 1000 }, discountAmount: 900, lineTotal: 8100, position: 1, returnedQuantity: 0 },
  ],
  returns: [
    {
      id: "r-1",
      businessId: "biz-1",
      saleId: "s-1",
      returnNumber: 1,
      itemCount: 1,
      refundAmount: 6780,
      creditAmount: 0,
      refundMethod: "cash",
      wallet: null,
      bankId: null,
      bankName: null,
      note: "Damaged",
      createdAt: "2026-12-11T06:00:00.000Z",
      items: [{ id: "ri-1", returnId: "r-1", saleItemId: "i-1", productId: "p", productName: "Coca-Cola <500ml>", unitSymbol: null, quantity: 1000, amount: 6780, position: 0 }],
    },
  ],
};

describe("receipt", () => {
  const business = { name: "Sharma & Sons", currency: "NPR", phone: "9800000000", email: "shop@example.com", address: "Baneshwor, Kathmandu" };
  const html = saleReceiptHtml(sale, business);

  it("shows the Karvi brand and the business", () => {
    expect(html).toContain('aria-label="Karvi"');
    expect(html).toContain("Powered by <b>Karvi</b>");
    expect(html).toContain("Sharma &amp; Sons");
    expect(html).toContain("Baneshwor, Kathmandu");
    expect(html).toContain("Phone: 9800000000");
    expect(html).toContain("shop@example.com");
  });

  it("lists every item with quantity, rate and amount", () => {
    expect(html).toContain("<th>Item</th><th class=\"num\">Qty</th><th class=\"num\">Rate</th><th class=\"num\">Amount</th>");
    expect(html).toContain("1.5 kg");
    expect(html).toContain("1 returned");
    expect(html).toContain("Discount 10% &minus; Rs. 9");
  });

  it("shows discounts, tax and what the customer saved", () => {
    expect(html).toContain("Tax invoice");
    expect(html).toContain("Items total");
    expect(html).toContain("Item discounts");
    expect(html).toContain("Subtotal");
    expect(html).toContain("<td>Discount</td>");
    expect(html).toContain("Taxable amount");
    expect(html).toContain("Tax (13%)");
    expect(html).toContain("Rs. 226");
    expect(html).toContain("You saved Rs. 19");
  });

  it("shows each payment and every return", () => {
    expect(html).toContain("<h2>Payments</h2>");
    expect(html).toContain("eSewa · Wallet");
    expect(html).toContain("Return #1");
    expect(html).toContain("Refunded by Cash");
    expect(html).toContain("Reason: Damaged");
    expect(html).toContain("Total refunded");
    expect(html).toContain("Net paid");
    expect(html).toContain("Rs. 158.20");
  });

  it("escapes what the owner typed", () => {
    expect(html).toContain("Coca-Cola &lt;500ml&gt;");
    expect(html).not.toContain("<500ml>");
    expect(escapeHtml(`"Tom's" <b>&`)).toBe("&quot;Tom&#39;s&quot; &lt;b&gt;&amp;");
  });

  it("shows udharo and returns taken off it", () => {
    const credit = saleReceiptHtml(
      {
        ...sale,
        payments: [sale.payments[1], { ...sale.payments[1], id: "p-3", method: "credit", amount: 12600, position: 1 }],
        returns: [{ ...sale.returns[0], creditAmount: 2000 }],
      },
      business,
    );
    expect(credit).toContain("Udharo (credit)");
    expect(credit).toContain("Taken off udharo");
    expect(credit).toContain("Refunded by Cash");
  });

  it("names the customer when the sale has one", () => {
    const withCustomer = saleReceiptHtml({ ...sale, customerId: "c-1", customerName: "Sita <Sharma>", customerPhone: "9841000002" }, business);
    expect(withCustomer).toContain("Customer</span><b>Sita &lt;Sharma&gt;</b> · 984-100-0002");
    expect(html).not.toContain('class="customer"');
  });

  it("leaves out what a simple sale does not have", () => {
    const simple = saleReceiptHtml(
      { ...sale, discount: null, discountAmount: 0, taxAmount: 0, taxRate: 0, payments: [sale.payments[1]], returns: [], refunded: 0, items: [{ ...sale.items[1], discount: null, discountAmount: 0 }] },
      { name: "Shop", currency: "NPR" },
    );
    expect(simple).toContain("<h1>Receipt</h1>");
    expect(simple).toContain("<h2>Payment</h2>");
    for (const missing of ["Subtotal", "Discount", "Tax", "You saved", "Returns", "Net paid", "Phone"]) expect(simple).not.toContain(missing);
  });

  it("works out the summary and grows the page for long receipts", () => {
    expect(receiptSummary(sale)).toEqual({ itemsTotal: 21000, itemDiscounts: 900, saved: 1900, taxable: 20000 });
    const long = { ...sale, items: Array.from({ length: 40 }, (_, index) => ({ ...sale.items[1], id: `i-${index}` })) };
    expect(receiptPageHeight(sale)).toBeGreaterThanOrEqual(420);
    expect(receiptPageHeight(long)).toBeGreaterThan(receiptPageHeight(sale));
  });

  it("names the file after the sale", () => {
    expect(receiptFileName(7)).toBe("Receipt-Sale-7.pdf");
  });
});
