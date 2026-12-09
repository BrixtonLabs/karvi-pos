import type { BusinessType } from "./business-type";

export const DEFAULT_COUNTRY = "NP";
export const DEFAULT_CURRENCY = "NPR";
export const DEFAULT_TIMEZONE = "Asia/Kathmandu";

export type Business = {
  id: string;
  name: string;
  businessType: BusinessType;
  ownerName: string | null;
  phone: string | null;
  email: string | null;
  country: string;
  currency: string;
  timezone: string;
  address: string | null;
  taxEnabled: boolean;
  defaultTaxRate: number | null;
  stockTrackingEnabled: boolean;
  lowStockAlertEnabled: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NewBusiness = {
  name: string;
  businessType: BusinessType;
  ownerName?: string | null;
  phone?: string | null;
  email?: string | null;
  country?: string;
  currency?: string;
  timezone?: string;
  address?: string | null;
  taxEnabled?: boolean;
  defaultTaxRate?: number | null;
  stockTrackingEnabled?: boolean;
  lowStockAlertEnabled?: boolean;
  onboardingCompleted?: boolean;
};

export type BusinessUpdate = Partial<Omit<Business, "id" | "createdAt" | "updatedAt">>;
