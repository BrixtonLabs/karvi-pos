import { z } from "zod";

import type { Business } from "@/domain/business";
import {
  PRODUCT_BARCODE_MAX,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_NAME_MAX,
  PRODUCT_NAME_MIN,
  PRODUCT_SKU_MAX,
  type Product,
} from "@/domain/product";
import { parseMoney, toMoneyInput } from "@/lib/money";
import { parseQuantity, toQuantityInput } from "@/lib/quantity";
import { optionalText } from "@/lib/validation";

export const DEFAULT_UNIT_ID = "unit_piece";

function moneyField(currency: string, label: string, required: boolean) {
  return z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value === "") {
        if (required) ctx.addIssue({ code: "custom", message: `Enter a ${label}` });
        return;
      }
      if (parseMoney(value, currency) === null) {
        ctx.addIssue({ code: "custom", message: `Enter a valid ${label}, like 120 or 120.50` });
      }
    })
    .transform((value) => (value === "" ? 0 : (parseMoney(value, currency) ?? 0)));
}

function quantityField() {
  return z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value !== "" && parseQuantity(value) === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid quantity, like 12 or 2.5" });
      }
    })
    .transform((value) => (value === "" ? 0 : (parseQuantity(value) ?? 0)));
}

function optionalQuantityField() {
  return z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value !== "" && parseQuantity(value) === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid quantity, like 5 or 2.5" });
      }
    })
    .transform((value) => (value === "" ? null : parseQuantity(value)));
}

export function productFormSchema(currency: string) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(PRODUCT_NAME_MIN, `Product name must be at least ${PRODUCT_NAME_MIN} characters`)
      .max(PRODUCT_NAME_MAX, `Product name must be ${PRODUCT_NAME_MAX} characters or fewer`),
    categoryId: z.string().min(1).nullable(),
    unitId: z.string({ error: "Choose a unit" }).min(1, "Choose a unit"),
    description: optionalText(PRODUCT_DESCRIPTION_MAX, "Description"),
    sku: optionalText(PRODUCT_SKU_MAX, "SKU"),
    barcode: optionalText(PRODUCT_BARCODE_MAX, "Barcode"),
    costPrice: moneyField(currency, "cost price", false),
    sellingPrice: moneyField(currency, "selling price", true),
    trackStock: z.boolean(),
    openingStock: quantityField(),
    lowStockLevel: optionalQuantityField(),
    imageUri: z.string().min(1).nullable(),
  });
}

export type ProductFormSchema = ReturnType<typeof productFormSchema>;
export type ProductFormInput = z.input<ProductFormSchema>;
export type ProductFormValues = z.output<ProductFormSchema>;

export function newProductDefaults(business: Pick<Business, "stockTrackingEnabled">, categoryId: string | null = null): ProductFormInput {
  return {
    name: "",
    categoryId,
    unitId: DEFAULT_UNIT_ID,
    description: "",
    sku: "",
    barcode: "",
    costPrice: "",
    sellingPrice: "",
    trackStock: business.stockTrackingEnabled,
    openingStock: "",
    lowStockLevel: "",
    imageUri: null,
  };
}

export function toProductFormInput(product: Product, currency: string): ProductFormInput {
  return {
    name: product.name,
    categoryId: product.categoryId,
    unitId: product.unitId ?? DEFAULT_UNIT_ID,
    description: product.description ?? "",
    sku: product.sku ?? "",
    barcode: product.barcode ?? "",
    costPrice: product.costPrice === 0 ? "" : toMoneyInput(product.costPrice, currency),
    sellingPrice: toMoneyInput(product.sellingPrice, currency),
    trackStock: product.trackStock,
    openingStock: "",
    lowStockLevel: product.lowStockLevel === null ? "" : toQuantityInput(product.lowStockLevel),
    imageUri: product.imageUri,
  };
}
