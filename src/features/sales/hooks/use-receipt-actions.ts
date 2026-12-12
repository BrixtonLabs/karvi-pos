import { useCallback, useRef, useState } from "react";
import { Alert, Platform } from "react-native";

import { getDatabase } from "@/database/db";
import type { SaleWithItems } from "@/domain/sale";

import type { ReceiptBusiness } from "../receipt-html";
import {
  createReceiptPdf,
  forgetReceiptFolder,
  getSavedReceiptFolder,
  pickReceiptFolder,
  ReceiptFolderAccessError,
  saveReceiptToFolder,
  shareReceiptPdf,
  SharingUnavailableError,
  type ReceiptPdf,
} from "../receipt-pdf";

type ReceiptAction = "share" | "download";

function ask(title: string, message: string, confirm: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: "Not now", style: "cancel", onPress: () => resolve(false) },
        { text: confirm, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

async function chooseFolder() {
  const db = await getDatabase();
  for (;;) {
    const folder = await pickReceiptFolder(db);
    if (folder) return folder;
    const retry = await ask(
      "Receipt not saved",
      "Karvi can only save receipts to a folder you allow. Choose a folder, such as Downloads, to give Karvi access.",
      "Choose folder",
    );
    if (!retry) return null;
  }
}

async function saveToFolder(pdf: ReceiptPdf) {
  const db = await getDatabase();
  let folder = await getSavedReceiptFolder(db);
  if (!folder) {
    const allowed = await ask(
      "Allow Karvi to save receipts",
      "Choose a folder on your phone, such as Downloads. Karvi will only save files to the folder you allow, and will use it for future receipts.",
      "Choose folder",
    );
    if (!allowed) return;
    folder = await chooseFolder();
    if (!folder) return;
  }

  for (;;) {
    try {
      await saveReceiptToFolder(db, pdf, folder);
      break;
    } catch (error) {
      if (!(error instanceof ReceiptFolderAccessError)) throw error;
      const again = await ask(
        "Can't save to this folder",
        `Karvi no longer has permission to save to "${error.folderName}", or the folder was removed. Choose a folder again to allow saving.`,
        "Choose folder",
      );
      if (!again) return;
      const next = await chooseFolder();
      if (!next) return;
      folder = next;
    }
  }

  const savedTo = folder.name || "the folder you chose";
  Alert.alert("Receipt saved", `${pdf.name} was saved to ${savedTo}.`, [
    { text: "Change folder", onPress: () => void forgetReceiptFolder(db) },
    { text: "OK", style: "default" },
  ]);
}

export function useReceiptActions(sale: SaleWithItems, business: ReceiptBusiness) {
  const [busy, setBusy] = useState<ReceiptAction | null>(null);
  const running = useRef(false);

  const run = useCallback(
    async (action: ReceiptAction) => {
      if (running.current) return;
      running.current = true;
      setBusy(action);
      try {
        const pdf = await createReceiptPdf(sale, business);
        if (action === "share" || Platform.OS !== "android") await shareReceiptPdf(pdf);
        else await saveToFolder(pdf);
      } catch (error) {
        console.error(`[receipts] Failed to ${action} the receipt`, error);
        if (error instanceof SharingUnavailableError) Alert.alert("Can't share on this device", error.message);
        else Alert.alert(action === "share" ? "Couldn't share the receipt" : "Couldn't save the receipt", "Please try again.");
      } finally {
        running.current = false;
        setBusy(null);
      }
    },
    [sale, business],
  );

  return {
    busy,
    share: useCallback(() => run("share"), [run]),
    download: useCallback(() => run("download"), [run]),
  };
}
