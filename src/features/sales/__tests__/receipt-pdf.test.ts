import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { getMetadata, METADATA_KEYS, setMetadata } from "@/database/repositories/app-metadata.repository";

import {
  forgetReceiptFolder,
  getSavedReceiptFolder,
  pickReceiptFolder,
  ReceiptFolderAccessError,
  saveReceiptToFolder,
  shareReceiptPdf,
  SharingUnavailableError,
  type ReceiptPdf,
} from "../receipt-pdf";

const mockFolders = new Map<string, { exists: boolean; failWrite?: boolean }>();
const mockWritten: { folder: string; name: string; content: string }[] = [];
const mockPick = jest.fn();

jest.mock("expo-file-system", () => {
  class Directory {
    uri: string;
    name: string;
    constructor(uri: string) {
      this.uri = uri;
      this.name = uri.split("/").pop() ?? "";
    }
    get exists() {
      return mockFolders.get(this.uri)?.exists ?? false;
    }
    createFile(name: string) {
      const uri = this.uri;
      return {
        write: async (content: string) => {
          if (mockFolders.get(uri)?.failWrite) throw new Error("Missing 'WRITE' permission for accessing the file.");
          mockWritten.push({ folder: uri, name, content });
        },
      };
    }
    static pickDirectoryAsync = () => mockPick();
  }
  return { Directory, File: class {}, Paths: { cache: "cache" } };
});
jest.mock("expo-print", () => ({ printToFileAsync: jest.fn() }));
const mockIsAvailable = jest.fn(async () => true);
const mockShareAsync = jest.fn(async () => undefined);
jest.mock("expo-sharing", () => ({ isAvailableAsync: () => mockIsAvailable(), shareAsync: (...args: unknown[]) => mockShareAsync(...(args as [])) }));

const pdf = { file: { uri: "file:///cache/Receipt-Sale-7.pdf" }, base64: "JVBERi0=", name: "Receipt-Sale-7.pdf", saleNumber: 7 } as unknown as ReceiptPdf;

describe("receipt files", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    mockFolders.clear();
    mockWritten.length = 0;
    mockPick.mockReset();
  });

  afterEach(() => db.close());

  const savedUri = () => getMetadata(db, METADATA_KEYS.receiptFolderUri);

  it("remembers the folder the user allows", async () => {
    mockFolders.set("content://tree/Downloads", { exists: true });
    mockPick.mockResolvedValue({ uri: "content://tree/Downloads", name: "Downloads" });

    expect(await getSavedReceiptFolder(db)).toBeNull();
    expect(await pickReceiptFolder(db)).toMatchObject({ name: "Downloads" });
    expect(await savedUri()).toBe("content://tree/Downloads");
    expect((await getSavedReceiptFolder(db))?.uri).toBe("content://tree/Downloads");
  });

  it("treats a closed picker as no permission and remembers nothing", async () => {
    mockPick.mockRejectedValue(new Error("The file picker was cancelled by the user"));
    expect(await pickReceiptFolder(db)).toBeNull();
    expect(await savedUri()).toBeNull();

    mockPick.mockRejectedValue(new Error("Something else"));
    await expect(pickReceiptFolder(db)).rejects.toThrow("Something else");
  });

  it("forgets a folder that no longer exists", async () => {
    await setMetadata(db, METADATA_KEYS.receiptFolderUri, "content://tree/Gone");
    expect(await getSavedReceiptFolder(db)).toBeNull();
    expect(await savedUri()).toBeNull();
  });

  it("writes the PDF into the allowed folder", async () => {
    mockFolders.set("content://tree/Downloads", { exists: true });
    await setMetadata(db, METADATA_KEYS.receiptFolderUri, "content://tree/Downloads");
    const folder = await getSavedReceiptFolder(db);

    await saveReceiptToFolder(db, pdf, folder!);

    expect(mockWritten).toEqual([{ folder: "content://tree/Downloads", name: "Receipt-Sale-7.pdf", content: "JVBERi0=" }]);
  });

  it("asks again when access to the folder was taken away", async () => {
    mockFolders.set("content://tree/Downloads", { exists: true, failWrite: true });
    await setMetadata(db, METADATA_KEYS.receiptFolderUri, "content://tree/Downloads");
    const folder = await getSavedReceiptFolder(db);

    await expect(saveReceiptToFolder(db, pdf, folder!)).rejects.toThrow(ReceiptFolderAccessError);
    expect(await savedUri()).toBeNull();
  });

  it("can forget the folder on request", async () => {
    await setMetadata(db, METADATA_KEYS.receiptFolderUri, "content://tree/Downloads");
    await forgetReceiptFolder(db);
    expect(await savedUri()).toBeNull();
  });

  it("shares the PDF, or says when sharing is not available", async () => {
    await shareReceiptPdf(pdf);
    expect(mockShareAsync).toHaveBeenCalledWith("file:///cache/Receipt-Sale-7.pdf", expect.objectContaining({ mimeType: "application/pdf" }));

    mockIsAvailable.mockResolvedValueOnce(false);
    await expect(shareReceiptPdf(pdf)).rejects.toThrow(SharingUnavailableError);
  });
});
