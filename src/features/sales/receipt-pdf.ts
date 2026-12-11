import { Directory, File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { deleteMetadata, getMetadata, METADATA_KEYS, setMetadata } from "@/database/repositories/app-metadata.repository";
import type { SqlExecutor } from "@/database/types/database.types";
import type { SaleWithItems } from "@/domain/sale";

import { RECEIPT_WIDTH, receiptFileName, receiptPageHeight, saleReceiptHtml, type ReceiptBusiness } from "./receipt-html";

const PDF = { mimeType: "application/pdf", UTI: "com.adobe.pdf" } as const;

export type ReceiptPdf = { file: File; base64: string; name: string; saleNumber: number };

export class ReceiptFolderAccessError extends Error {
  constructor(readonly folderName: string) {
    super(`Karvi can no longer save files to "${folderName}".`);
    this.name = "ReceiptFolderAccessError";
  }
}

export class SharingUnavailableError extends Error {
  constructor() {
    super("Sharing is not available on this device.");
    this.name = "SharingUnavailableError";
  }
}

function isCancelled(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}

export async function createReceiptPdf(sale: SaleWithItems, business: ReceiptBusiness): Promise<ReceiptPdf> {
  const { base64 } = await Print.printToFileAsync({
    html: saleReceiptHtml(sale, business),
    width: RECEIPT_WIDTH,
    height: receiptPageHeight(sale),
    base64: true,
  });
  if (!base64) throw new Error("The receipt PDF could not be created.");
  const name = receiptFileName(sale.saleNumber);
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: "base64" });
  return { file, base64, name, saleNumber: sale.saleNumber };
}

export async function shareReceiptPdf(pdf: ReceiptPdf): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailableError();
  await Sharing.shareAsync(pdf.file.uri, { ...PDF, dialogTitle: `Receipt for sale #${pdf.saleNumber}` });
}

export async function getSavedReceiptFolder(db: SqlExecutor): Promise<Directory | null> {
  const uri = await getMetadata(db, METADATA_KEYS.receiptFolderUri);
  if (!uri) return null;
  try {
    const folder = new Directory(uri);
    if (folder.exists) return folder;
  } catch (error) {
    console.warn("[receipts] The saved receipt folder can't be opened", error);
  }
  await deleteMetadata(db, METADATA_KEYS.receiptFolderUri);
  return null;
}

export function forgetReceiptFolder(db: SqlExecutor): Promise<void> {
  return deleteMetadata(db, METADATA_KEYS.receiptFolderUri);
}

export async function pickReceiptFolder(db: SqlExecutor): Promise<Directory | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCancelled(error)) return null;
    throw error;
  }
  await setMetadata(db, METADATA_KEYS.receiptFolderUri, folder.uri);
  return folder;
}

export async function saveReceiptToFolder(db: SqlExecutor, pdf: ReceiptPdf, folder: Directory): Promise<void> {
  try {
    const target = folder.createFile(pdf.name, PDF.mimeType);
    await target.write(pdf.base64, { encoding: "base64" });
  } catch (error) {
    console.warn("[receipts] Couldn't write to the receipt folder", error);
    await forgetReceiptFolder(db);
    throw new ReceiptFolderAccessError(folder.name || "the folder you chose");
  }
}
