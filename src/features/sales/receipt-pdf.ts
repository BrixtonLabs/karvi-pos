import { Directory, File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { SaleWithItems } from "@/domain/sale";

import { RECEIPT_WIDTH, receiptFileName, receiptPageHeight, saleReceiptHtml, type ReceiptBusiness } from "./receipt-html";

const PDF = { mimeType: "application/pdf", UTI: "com.adobe.pdf" } as const;

export type ReceiptDownload = { status: "saved"; folder: string } | { status: "shared" } | { status: "cancelled" };

type ReceiptPdf = { file: File; base64: string };

function isCancelled(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}

async function createReceiptPdf(sale: SaleWithItems, business: ReceiptBusiness): Promise<ReceiptPdf> {
  const { base64 } = await Print.printToFileAsync({
    html: saleReceiptHtml(sale, business),
    width: RECEIPT_WIDTH,
    height: receiptPageHeight(sale),
    base64: true,
  });
  if (!base64) throw new Error("The receipt PDF could not be created.");
  const file = new File(Paths.cache, receiptFileName(sale.saleNumber));
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: "base64" });
  return { file, base64 };
}

async function sharePdf(file: File, saleNumber: number) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this device.");
  await Sharing.shareAsync(file.uri, { ...PDF, dialogTitle: `Receipt for sale #${saleNumber}` });
}

export async function shareReceipt(sale: SaleWithItems, business: ReceiptBusiness): Promise<void> {
  const { file } = await createReceiptPdf(sale, business);
  await sharePdf(file, sale.saleNumber);
}

export async function downloadReceipt(sale: SaleWithItems, business: ReceiptBusiness): Promise<ReceiptDownload> {
  const pdf = await createReceiptPdf(sale, business);
  if (Platform.OS !== "android") {
    await sharePdf(pdf.file, sale.saleNumber);
    return { status: "shared" };
  }

  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCancelled(error)) return { status: "cancelled" };
    throw error;
  }
  const target = folder.createFile(receiptFileName(sale.saleNumber), PDF.mimeType);
  await target.write(pdf.base64, { encoding: "base64" });
  return { status: "saved", folder: folder.name };
}
