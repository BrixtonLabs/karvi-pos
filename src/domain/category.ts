export type Category = {
  id: string;
  businessId: string;
  /** Stable id of the template this category was copied from, or null for user-created ones. */
  templateKey: string | null;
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
  /** Stable identifier, e.g. "grocery.beverages". Never change a shipped key. */
  key: string;
  name: string;
  /** lucide icon name (kebab-case). */
  icon: string;
};
