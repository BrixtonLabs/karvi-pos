export const PRODUCT_NAME_MIN = 2;
export const PRODUCT_NAME_MAX = 100;
export const PRODUCT_DESCRIPTION_MAX = 500;
export const PRODUCT_SKU_MAX = 50;
export const PRODUCT_BARCODE_MAX = 100;

export type Product = {
  id: string;
  businessId: string;
  categoryId: string | null;
  unitId: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  description: string | null;
  costPrice: number;
  sellingPrice: number;
  imageUri: string | null;
  trackStock: boolean;
  stockQuantity: number;
  lowStockLevel: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductWithRelations = Product & {
  categoryName: string | null;
  categoryActive: boolean | null;
  unitName: string | null;
  unitSymbol: string | null;
};

export type NewProduct = {
  businessId: string;
  categoryId: string | null;
  unitId: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  description: string | null;
  costPrice: number;
  sellingPrice: number;
  imageUri: string | null;
  trackStock: boolean;
  stockQuantity?: number;
  lowStockLevel?: number | null;
};

export type ProductUpdate = Partial<Omit<NewProduct, "businessId" | "stockQuantity">>;

export type ProductStatus = "active" | "archived";

export type ProductListView = ProductStatus | "low";

export type ProductQuery = {
  status?: ProductStatus;
  categoryId?: string | null;
  lowStock?: boolean;
  inStock?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
};

export type ProductCounts = {
  active: number;
  archived: number;
  lowStock: number;
};

export function isLowStock(product: Pick<Product, "isActive" | "trackStock" | "stockQuantity" | "lowStockLevel">): boolean {
  return product.isActive && product.trackStock && product.lowStockLevel !== null && product.stockQuantity <= product.lowStockLevel;
}
