export const CUSTOMER_NAME_MAX = 80;
export const CUSTOMER_PHONE_MAX = 20;
export const CUSTOMER_ADDRESS_MAX = 160;
export const CUSTOMER_NOTE_MAX = 300;

export const CUSTOMER_VIEWS = ["active", "owing", "archived"] as const;

export type CustomerView = (typeof CUSTOMER_VIEWS)[number];

export type Customer = {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  address: string | null;
  note: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CustomerWithStats = Customer & {
  saleCount: number;
  spent: number;
  lastSaleAt: string | null;
  balance: number;
};

export type NewCustomer = {
  businessId: string;
  name: string;
  phone: string;
  address: string | null;
  note: string | null;
};

export type CustomerChanges = Omit<NewCustomer, "businessId">;

export type CustomerQuery = {
  search?: string;
  view?: CustomerView;
  limit?: number;
  offset?: number;
};

export type CustomerCounts = Record<CustomerView, number>;

export function normalizePhone(input: string): string {
  const trimmed = input.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/\D/g, "");
}

export function isValidPhone(phone: string): boolean {
  return /^\+?\d{7,15}$/.test(phone);
}

export function formatPhone(phone: string): string {
  if (/^9[78]\d{8}$/.test(phone)) return `${phone.slice(0, 3)}-${phone.slice(3, 6)}-${phone.slice(6)}`;
  return phone;
}

export function customerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts.slice(0, 1);
  return letters.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}
