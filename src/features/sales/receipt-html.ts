import { paymentLabel } from "@/domain/payment";
import type { SaleWithItems } from "@/domain/sale";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { discountLabel } from "@/lib/discount";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { taxRateLabel } from "@/lib/tax";

export type ReceiptBusiness = {
  name: string;
  currency: string;
  phone?: string | null;
  address?: string | null;
};

export const RECEIPT_PAGE = { width: 298, height: 420 } as const;

export function receiptFileName(saleNumber: number): string {
  return `Receipt-Sale-${saleNumber}.pdf`;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

function quantityText(quantity: number, unitSymbol: string | null) {
  return unitSymbol ? `${formatQuantity(quantity)} ${unitSymbol}` : formatQuantity(quantity);
}

function row(label: string, value: string, className = "") {
  return `<tr class="${className}"><td>${escapeHtml(label)}</td><td class="amount">${escapeHtml(value)}</td></tr>`;
}

export function saleReceiptHtml(sale: SaleWithItems, business: ReceiptBusiness): string {
  const money = (amount: number) => formatMoney(amount, business.currency);
  const details = [business.address, business.phone ? `Phone ${business.phone}` : null].filter((line): line is string => Boolean(line));

  const items = sale.items
    .map((item) => {
      const discount = item.discount
        ? `<div class="muted">Discount (${escapeHtml(discountLabel(item.discount, business.currency))}) −${escapeHtml(money(item.discountAmount))}</div>`
        : "";
      const returned = item.returnedQuantity > 0 ? `<div class="muted">${escapeHtml(quantityText(item.returnedQuantity, item.unitSymbol))} returned</div>` : "";
      return `<tr>
        <td><div class="name">${escapeHtml(item.productName)}</div><div class="muted">${escapeHtml(quantityText(item.quantity, item.unitSymbol))} × ${escapeHtml(money(item.unitPrice))}</div>${discount}${returned}</td>
        <td class="amount">${escapeHtml(money(item.lineTotal))}</td>
      </tr>`;
    })
    .join("");

  const totals = [
    sale.discount || sale.taxAmount > 0 ? row("Subtotal", money(sale.subtotal)) : "",
    sale.discount ? row(`Discount (${discountLabel(sale.discount, business.currency)})`, `−${money(sale.discountAmount)}`) : "",
    sale.taxAmount > 0 ? row(`Tax (${taxRateLabel(sale.taxRate)})`, `+${money(sale.taxAmount)}`) : "",
    row("Total", money(sale.total), "total"),
  ].join("");

  const payments =
    sale.payments.length === 1
      ? row("Paid by", paymentLabel(sale.payments[0]))
      : sale.payments.map((payment) => row(`Paid by ${paymentLabel(payment)}`, money(payment.amount))).join("");

  const returns = sale.returns
    .map((saleReturn) => {
      const lines = saleReturn.items.map((item) => row(`${item.productName} × ${quantityText(item.quantity, item.unitSymbol)}`, `−${money(item.amount)}`)).join("");
      const by = paymentLabel({ method: saleReturn.refundMethod, wallet: saleReturn.wallet, bankName: saleReturn.bankName });
      return `<p class="heading">Return #${saleReturn.returnNumber} · ${escapeHtml(formatDateTime(saleReturn.createdAt))}</p>
        <table>${lines}${row(`Refunded by ${by}`, money(saleReturn.refundAmount), "total")}</table>`;
    })
    .join("");
  const net = sale.refunded > 0 ? `<table>${row("Net after returns", money(sale.total - sale.refunded), "total")}</table>` : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(`Sale #${sale.saleNumber}`)}</title>
<style>
  @page { margin: 16px; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; font-size: 9px; color: #1c1917; }
  header { text-align: center; margin-bottom: 8px; }
  h1 { font-size: 13px; margin: 0 0 2px; }
  .muted { color: #78716c; }
  .meta { display: flex; justify-content: space-between; margin: 8px 0; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 3px 0; vertical-align: top; }
  .amount { text-align: right; white-space: nowrap; padding-left: 8px; }
  .name { font-weight: 600; }
  .items td { border-bottom: 1px dashed #d6d3d1; }
  .total td { font-weight: 700; font-size: 11px; border-top: 1px solid #1c1917; padding-top: 4px; }
  .heading { font-weight: 700; margin: 10px 0 2px; }
  hr { border: none; border-top: 1px dashed #a8a29e; margin: 8px 0; }
  footer { text-align: center; margin-top: 12px; }
</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(business.name)}</h1>
    ${details.map((line) => `<div class="muted">${escapeHtml(line)}</div>`).join("")}
  </header>
  <div class="meta"><span>Sale #${sale.saleNumber}</span><span>${escapeHtml(formatDateTime(sale.createdAt))}</span></div>
  <table class="items">${items}</table>
  <table>${totals}</table>
  <hr />
  <table>${payments}</table>
  ${returns}
  ${net}
  <footer class="muted">Thank you!</footer>
</body>
</html>`;
}
