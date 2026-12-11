import { paymentLabel } from "@/domain/payment";
import type { SaleWithItems } from "@/domain/sale";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { discountLabel } from "@/lib/discount";
import { formatMoney } from "@/lib/money";
import { formatQuantity } from "@/lib/quantity";
import { taxRateLabel } from "@/lib/tax";

type ReceiptBusiness = {
  name: string;
  currency: string;
};

function quantityText(quantity: number, unitSymbol: string | null) {
  return unitSymbol ? `${formatQuantity(quantity)} ${unitSymbol}` : formatQuantity(quantity);
}

export function saleReceiptText(sale: SaleWithItems, business: ReceiptBusiness): string {
  const money = (amount: number) => formatMoney(amount, business.currency);
  const lines: string[] = [business.name, `Sale #${sale.saleNumber}`, formatDateTime(sale.createdAt), ""];

  for (const item of sale.items) {
    lines.push(item.productName);
    lines.push(`  ${quantityText(item.quantity, item.unitSymbol)} × ${money(item.unitPrice)} = ${money(item.lineTotal + item.discountAmount)}`);
    if (item.discount) lines.push(`  Discount (${discountLabel(item.discount, business.currency)}) −${money(item.discountAmount)}`);
  }

  lines.push("");
  if (sale.discount || sale.taxAmount > 0) {
    lines.push(`Subtotal: ${money(sale.subtotal)}`);
    if (sale.discount) lines.push(`Discount (${discountLabel(sale.discount, business.currency)}): −${money(sale.discountAmount)}`);
    if (sale.taxAmount > 0) lines.push(`Tax (${taxRateLabel(sale.taxRate)}): +${money(sale.taxAmount)}`);
  }
  lines.push(`Total: ${money(sale.total)}`);

  if (sale.payments.length === 1) {
    lines.push(`Paid by: ${paymentLabel(sale.payments[0])}`);
  } else {
    lines.push("Paid by:");
    for (const payment of sale.payments) lines.push(`  ${paymentLabel(payment)}: ${money(payment.amount)}`);
  }

  for (const saleReturn of sale.returns) {
    lines.push("", `Return #${saleReturn.returnNumber} · ${formatDateTime(saleReturn.createdAt)}`);
    for (const item of saleReturn.items) lines.push(`  ${item.productName} × ${quantityText(item.quantity, item.unitSymbol)}: −${money(item.amount)}`);
    lines.push(`  Refunded by ${paymentLabel({ method: saleReturn.refundMethod, wallet: saleReturn.wallet, bankName: saleReturn.bankName })}: ${money(saleReturn.refundAmount)}`);
  }
  if (sale.refunded > 0) lines.push("", `Net after returns: ${money(sale.total - sale.refunded)}`);

  lines.push("", "Thank you!");
  return lines.join("\n");
}
