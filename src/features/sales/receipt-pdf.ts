import { Directory, File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { SaleWithItems } from "@/domain/sale";

import { RECEIPT_PAGE, receiptFileName, saleReceiptHtml, type ReceiptBusiness } from "./receipt-html";

const PDF = { mimeType: "application/pdf", UTI: "com.adobe.pdf" } as const;

export type ReceiptDownload = { status: "saved"; folder: string } | { status: "shared" } | { status: "cancelled" };

function isCancelled(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}

async function createReceiptPdf(sale: SaleWithItems, business: ReceiptBusiness): Promise<File> {
  const { uri } = await Print.printToFileAsync({ html: saleReceiptHtml(sale, business), width: RECEIPT_PAGE.width, height: RECEIPT_PAGE.height });
  const file = new File(uri);
  const named = new File(Paths.cache, receiptFileName(sale.saleNumber));
  if (named.exists) named.delete();
  await file.move(named);
  return file;
}

async function sharePdf(file: File, saleNumber: number) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this device.");
  await Sharing.shareAsync(file.uri, { ...PDF, dialogTitle: `Receipt for sale #${saleNumber}` });
}

export async function shareReceipt(sale: SaleWithItems, business: ReceiptBusiness): Promise<void> {
  await sharePdf(await createReceiptPdf(sale, business), sale.saleNumber);
}

export async function downloadReceipt(sale: SaleWithItems, business: ReceiptBusiness): Promise<ReceiptDownload> {
  const file = await createReceiptPdf(sale, business);
  if (Platform.OS !== "android") {
    await sharePdf(file, sale.saleNumber);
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
  await target.write(await file.bytes());
  return { status: "saved", folder: folder.name };
}
