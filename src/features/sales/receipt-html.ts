import { karviMarkSvg } from "@/components/brand/mark-svg";
import { formatPhone } from "@/domain/customer";
import { CREDIT_LABEL, PAYMENT_METHOD_LABELS, shortPaymentLabel, type SalePaymentMethod, type Wallet } from "@/domain/payment";
import type { SaleWithItems } from "@/domain/sale";
import { discountLabel } from "@/lib/discount";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { taxRateLabel } from "@/lib/tax";

export type ReceiptBusiness = {
  name: string;
  currency: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};

export const RECEIPT_WIDTH = 298;
const MIN_RECEIPT_HEIGHT = 420;

const BRAND = {
  primary: "#EA580C",
  primaryDark: "#C2410C",
  tint: "#FFF7ED",
  border: "#FED7AA",
  text: "#1C1917",
  muted: "#78716C",
  rule: "#E7E5E4",
  success: "#15803D",
} as const;

export function receiptFileName(saleNumber: number): string {
  return `Receipt-Sale-${saleNumber}.pdf`;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

function quantityText(quantity: number, unitSymbol: string | null) {
  return unitSymbol ? `${formatQuantity(quantity)} ${unitSymbol}` : formatQuantity(quantity);
}

function dateText(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { date: iso, time: "" };
  return {
    date: date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
    time: date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  };
}

function methodText(payment: { method: SalePaymentMethod; wallet: Wallet | null; bankName: string | null }) {
  if (payment.method === "credit") return CREDIT_LABEL;
  const name = shortPaymentLabel(payment);
  return payment.method === "cash" ? name : `${name} · ${PAYMENT_METHOD_LABELS[payment.method]}`;
}

function line(label: string, value: string, className = "") {
  return `<tr class="${className}"><td>${label}</td><td class="num">${escapeHtml(value)}</td></tr>`;
}

export function receiptSummary(sale: SaleWithItems) {
  const itemDiscounts = sale.items.reduce((sum, item) => sum + item.discountAmount, 0);
  const itemsTotal = sale.items.reduce((sum, item) => sum + item.lineTotal + item.discountAmount, 0);
  return {
    itemsTotal,
    itemDiscounts,
    saved: itemDiscounts + sale.discountAmount,
    taxable: sale.subtotal - sale.discountAmount,
  };
}

export function receiptPageHeight(sale: SaleWithItems): number {
  const itemLines = sale.items.reduce((sum, item) => sum + 2 + (item.discount ? 1 : 0) + (item.returnedQuantity > 0 ? 1 : 0), 0);
  const returnLines = sale.returns.reduce((sum, saleReturn) => sum + 3 + saleReturn.items.length + (saleReturn.note ? 1 : 0), 0);
  const estimate = 250 + itemLines * 14 + sale.payments.length * 16 + returnLines * 14 + (sale.returns.length > 0 ? 40 : 0) + 6 * 16;
  return Math.max(MIN_RECEIPT_HEIGHT, Math.ceil(estimate));
}

export function saleReceiptHtml(sale: SaleWithItems, business: ReceiptBusiness): string {
  const money = (amount: number) => formatMoney(amount, business.currency);
  const summary = receiptSummary(sale);
  const issued = dateText(sale.createdAt);
  const contact = [business.address, business.phone ? `Phone: ${business.phone}` : null, business.email].filter((entry): entry is string => Boolean(entry));
  const priced = summary.itemDiscounts > 0 || sale.discount !== null || sale.taxAmount > 0;

  const items = sale.items
    .map((item) => {
      const extra = [
        item.discount
          ? `<div class="note save">Discount${item.discount.type === "percent" ? ` ${escapeHtml(discountLabel(item.discount, business.currency))}` : ""} &minus; ${escapeHtml(money(item.discountAmount))}</div>`
          : "",
        item.returnedQuantity > 0
          ? `<div class="note warn">${item.returnedQuantity >= item.quantity ? "Returned" : `${escapeHtml(quantityText(item.returnedQuantity, item.unitSymbol))} returned`}</div>`
          : "",
      ].join("");
      return `<tr class="item">
        <td><div class="name">${escapeHtml(item.productName)}</div>${extra}</td>
        <td class="num">${escapeHtml(quantityText(item.quantity, item.unitSymbol))}</td>
        <td class="num">${escapeHtml(money(item.unitPrice))}</td>
        <td class="num strong">${escapeHtml(money(item.lineTotal))}</td>
      </tr>`;
    })
    .join("");

  const totals = [
    summary.itemDiscounts > 0 ? line("Items total", money(summary.itemsTotal)) : "",
    summary.itemDiscounts > 0 ? line("Item discounts", `− ${money(summary.itemDiscounts)}`, "save") : "",
    priced ? line("Subtotal", money(sale.subtotal)) : "",
    sale.discount
      ? line(sale.discount.type === "percent" ? `Discount (${escapeHtml(discountLabel(sale.discount, business.currency))})` : "Discount", `− ${money(sale.discountAmount)}`, "save")
      : "",
    sale.taxAmount > 0 ? line("Taxable amount", money(summary.taxable)) : "",
    sale.taxAmount > 0 ? line(`Tax (${escapeHtml(taxRateLabel(sale.taxRate))})`, `+ ${money(sale.taxAmount)}`) : "",
  ].join("");

  const payments = sale.payments.map((payment) => line(escapeHtml(methodText(payment)), money(payment.amount))).join("");

  const returns = sale.returns
    .map((saleReturn) => {
      const when = dateText(saleReturn.createdAt);
      const lines = saleReturn.items
        .map((item) => line(`${escapeHtml(item.productName)} &times; ${escapeHtml(quantityText(item.quantity, item.unitSymbol))}`, `− ${money(item.amount)}`))
        .join("");
      const by = methodText({ method: saleReturn.refundMethod, wallet: saleReturn.wallet, bankName: saleReturn.bankName });
      const note = saleReturn.note ? `<div class="note">Reason: ${escapeHtml(saleReturn.note)}</div>` : "";
      return `<div class="return">
        <div class="return-head"><span>Return #${saleReturn.returnNumber}</span><span>${escapeHtml(`${when.date}, ${when.time}`)}</span></div>
        <table>${lines}${saleReturn.creditAmount > 0 ? line("Taken off udharo", money(saleReturn.creditAmount), "strong") : ""}${saleReturn.refundAmount > saleReturn.creditAmount ? line(`Refunded by ${escapeHtml(by)}`, money(saleReturn.refundAmount - saleReturn.creditAmount), "strong") : ""}</table>${note}
      </div>`;
    })
    .join("");

  const returnsSection =
    sale.returns.length > 0
      ? `<section><h2>Returns</h2>${returns}<table>${line("Total refunded", `− ${money(sale.refunded)}`, "warn")}${line("Net paid", money(sale.total - sale.refunded), "net")}</table></section>`
      : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(`Receipt for sale #${sale.saleNumber}`)}</title>
<style>
  @page { margin: 14px; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; font-size: 8.5px; line-height: 1.35; color: ${BRAND.text}; }
  .brand { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; border-bottom: 2px solid ${BRAND.primary}; }
  .brand-text { flex: 1; min-width: 0; }
  .business { font-size: 13px; font-weight: 800; margin: 0; }
  .contact { color: ${BRAND.muted}; }
  .title { display: flex; justify-content: space-between; align-items: baseline; margin: 10px 0 6px; }
  .title h1 { margin: 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: ${BRAND.primary}; }
  .title span { font-weight: 700; }
  .meta { width: 100%; border-collapse: collapse; background: ${BRAND.tint}; border: 1px solid ${BRAND.border}; border-radius: 6px; margin-bottom: 8px; }
  .meta td { padding: 4px 6px; }
  .customer { margin: -2px 0 8px; padding: 0 6px; }
  .customer .label { color: ${BRAND.muted}; font-size: 7px; text-transform: uppercase; letter-spacing: 0.6px; margin-right: 4px; }
  .meta .label { color: ${BRAND.muted}; display: block; font-size: 7px; text-transform: uppercase; letter-spacing: 0.6px; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 3px 0; vertical-align: top; }
  th { font-size: 7px; text-transform: uppercase; letter-spacing: 0.6px; color: ${BRAND.muted}; text-align: left; border-bottom: 1px solid ${BRAND.rule}; }
  .num { text-align: right; white-space: nowrap; padding-left: 6px; }
  th.num { text-align: right; }
  .item td { border-bottom: 1px dashed ${BRAND.rule}; }
  .name { font-weight: 600; }
  .note { font-size: 7.5px; color: ${BRAND.muted}; }
  .save, .save td { color: ${BRAND.success}; }
  .warn, .warn td { color: ${BRAND.primaryDark}; }
  .strong, .strong td { font-weight: 700; }
  .totals { margin-top: 6px; }
  .grand { margin-top: 6px; padding: 6px 8px; background: ${BRAND.primary}; color: #fff; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; }
  .grand span:first-child { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; }
  .grand span:last-child { font-size: 14px; font-weight: 800; }
  .saved { margin-top: 4px; text-align: center; color: ${BRAND.success}; font-weight: 700; }
  section { margin-top: 10px; }
  h2 { font-size: 8px; text-transform: uppercase; letter-spacing: 1px; color: ${BRAND.muted}; margin: 0 0 3px; padding-bottom: 2px; border-bottom: 1px solid ${BRAND.rule}; }
  .return { margin-bottom: 6px; }
  .return-head { display: flex; justify-content: space-between; font-weight: 700; color: ${BRAND.primaryDark}; }
  .net td { font-weight: 800; font-size: 10px; border-top: 1px solid ${BRAND.text}; padding-top: 4px; }
  footer { margin-top: 14px; padding-top: 8px; border-top: 1px dashed ${BRAND.rule}; text-align: center; }
  .thanks { font-weight: 700; font-size: 9.5px; }
  .powered { margin-top: 6px; display: inline-flex; align-items: center; gap: 4px; color: ${BRAND.muted}; font-size: 7px; }
  .powered b { color: ${BRAND.primary}; }
</style>
</head>
<body>
  <div class="brand">
    ${karviMarkSvg(34, "logo")}
    <div class="brand-text">
      <p class="business">${escapeHtml(business.name)}</p>
      ${contact.map((entry) => `<div class="contact">${escapeHtml(entry)}</div>`).join("")}
    </div>
  </div>

  <div class="title"><h1>${sale.taxAmount > 0 ? "Tax invoice" : "Receipt"}</h1><span>Sale #${sale.saleNumber}</span></div>
  <table class="meta"><tr>
    <td><span class="label">Date</span>${escapeHtml(issued.date)}</td>
    <td><span class="label">Time</span>${escapeHtml(issued.time)}</td>
    <td class="num"><span class="label">Items</span>${sale.itemCount}</td>
  </tr></table>
  ${sale.customerName ? `<div class="customer"><span class="label">Customer</span><b>${escapeHtml(sale.customerName)}</b>${sale.customerPhone ? ` · ${escapeHtml(formatPhone(sale.customerPhone))}` : ""}</div>` : ""}

  <table>
    <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
    <tbody>${items}</tbody>
  </table>

  <table class="totals">${totals}</table>
  <div class="grand"><span>Total</span><span>${escapeHtml(money(sale.total))}</span></div>
  ${summary.saved > 0 ? `<div class="saved">You saved ${escapeHtml(money(summary.saved))}</div>` : ""}

  <section><h2>${sale.payments.length > 1 ? "Payments" : "Payment"}</h2><table>${payments}</table></section>
  ${returnsSection}

  <footer>
    <div class="thanks">Thank you for shopping with us!</div>
    <div class="powered">${karviMarkSvg(10, "powered")}<span>Powered by <b>Karvi</b></span></div>
  </footer>
</body>
</html>`;
}
