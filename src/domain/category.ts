import type { BusinessType } from "./business-type";

export type Category = {
  id: string;
  businessId: string;
  templateId: string | null;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NewCategory = {
  businessId: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
};

export type CategoryUpdate = Partial<Pick<Category, "name" | "description" | "icon" | "color" | "isActive">>;

export type CategoryTemplate = {
  id: string;
  businessType: BusinessType;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  createdAt: string;
};

export const CATEGORY_NAME_MAX = 50;
export const CATEGORY_DESCRIPTION_MAX = 200;

export const CATEGORY_COLORS = {
  orange: "#EA580C",
  amber: "#D97706",
  yellow: "#CA8A04",
  green: "#16A34A",
  teal: "#0D9488",
  sky: "#0284C7",
  blue: "#2563EB",
  violet: "#7C3AED",
  pink: "#DB2777",
  red: "#DC2626",
  brown: "#92400E",
  stone: "#78716C",
} as const;

export const CATEGORY_COLOR_OPTIONS: readonly string[] = Object.values(CATEGORY_COLORS);
