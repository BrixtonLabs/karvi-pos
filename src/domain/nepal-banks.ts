export const COMMERCIAL_BANKS = [
  "Agricultural Development Bank",
  "Citizens Bank International",
  "Everest Bank",
  "Global IME Bank",
  "Himalayan Bank",
  "Kumari Bank",
  "Laxmi Sunrise Bank",
  "Machhapuchchhre Bank",
  "Nabil Bank",
  "Nepal Bank",
  "Nepal Investment Mega Bank",
  "Nepal SBI Bank",
  "NIC Asia Bank",
  "NMB Bank",
  "Prabhu Bank",
  "Prime Commercial Bank",
  "Rastriya Banijya Bank",
  "Sanima Bank",
  "Siddhartha Bank",
  "Standard Chartered Bank Nepal",
] as const;

export const DEVELOPMENT_BANKS = [
  "Corporate Development Bank",
  "Excel Development Bank",
  "Garima Bikas Bank",
  "Green Development Bank",
  "Jyoti Bikas Bank",
  "Kamana Sewa Bikas Bank",
  "Karnali Development Bank",
  "Lumbini Bikas Bank",
  "Mahalaxmi Bikas Bank",
  "Miteri Development Bank",
  "Muktinath Bikas Bank",
  "Narayani Development Bank",
  "Salapa Bikas Bank",
  "Saptakoshi Development Bank",
  "Shangrila Development Bank",
  "Shine Resunga Development Bank",
  "Sindhu Bikas Bank",
] as const;

export const NEPAL_BANK_GROUPS = [
  { title: "Commercial banks", banks: COMMERCIAL_BANKS },
  { title: "Development banks", banks: DEVELOPMENT_BANKS },
] as const;

export function isListedBank(name: string): boolean {
  const key = name.trim().toLowerCase();
  return [...COMMERCIAL_BANKS, ...DEVELOPMENT_BANKS].some((bank) => bank.toLowerCase() === key);
}
