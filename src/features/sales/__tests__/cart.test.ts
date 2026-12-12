import type { ProductWithRelations } from "@/domain/product";
import { MAX_QUANTITY } from "@/lib/quantity";
import { useCartStore } from "@/stores/cart-store";

import { cartLineAmounts, cartTotals, exceedsStock, stockLimit } from "../cart-totals";

function product(overrides: Partial<ProductWithRelations> = {}): ProductWithRelations {
  return {
    id: "p-1",
    businessId: "biz-1",
    categoryId: null,
    unitId: null,
    name: "Coca-Cola 500ml",
    description: null,
    sku: null,
    barcode: null,
    costPrice: 4500,
    sellingPrice: 6000,
    trackStock: true,
    stockQuantity: 3000,
    lowStockLevel: null,
    imageUri: null,
    isActive: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    categoryName: null,
    categoryActive: null,
    unitName: null,
    unitSymbol: null,
    ...overrides,
  } as ProductWithRelations;
}

const cart = () => useCartStore.getState();
const quantities = () => cart().lines.map((line) => [line.product.id, line.quantity]);

describe("cart store", () => {
  beforeEach(() => useCartStore.setState({ businessId: null, lines: [], discount: null }));

  it("adds a product once and counts up when it is added again", () => {
    cart().add(product());
    cart().add(product({ id: "p-2", name: "Rice" }));
    cart().add(product());

    expect(quantities()).toEqual([
      ["p-1", 2000],
      ["p-2", 1000],
    ]);
  });

  it("stops adding at the stock limit", () => {
    cart().add(product(), 2500);
    cart().add(product(), 2500);
    cart().add(product(), 2500);
    cart().add(product(), 2500);
    expect(quantities()).toEqual([["p-1", 2500]]);

    cart().add(product({ id: "p-2" }), 500);
    cart().add(product({ id: "p-3" }), 0);
    expect(quantities()).toEqual([
      ["p-1", 2500],
      ["p-2", 500],
    ]);
  });

  it("sets decimal quantities and removes a line at zero", () => {
    cart().add(product());
    cart().setQuantity("p-1", 1500);
    expect(quantities()).toEqual([["p-1", 1500]]);

    cart().setQuantity("p-1", 0);
    expect(cart().lines).toEqual([]);
  });

  it("caps quantities at the supported maximum", () => {
    cart().add(product());
    cart().setQuantity("p-1", MAX_QUANTITY + 5000);
    expect(quantities()).toEqual([["p-1", MAX_QUANTITY]]);
  });

  it("removes one line and clears all", () => {
    cart().add(product());
    cart().add(product({ id: "p-2" }));
    cart().remove("p-1");
    expect(quantities()).toEqual([["p-2", 1000]]);

    cart().clear();
    expect(cart().lines).toEqual([]);
  });

  it("keeps discounts on lines and on the sale, and drops them with the cart", () => {
    cart().add(product());
    cart().add(product({ id: "p-2" }));
    cart().setLineDiscount("p-1", { type: "percent", value: 1000 });
    cart().setDiscount({ type: "amount", value: 500 });
    cart().add(product());
    cart().setQuantity("p-1", 3000);
    cart().sync([product({ sellingPrice: 7000 }), product({ id: "p-2" })]);

    expect(cart().lines[0]).toMatchObject({ quantity: 3000, discount: { type: "percent", value: 1000 } });
    expect(cart().lines[1].discount).toBeNull();
    expect(cart().discount).toEqual({ type: "amount", value: 500 });

    cart().setLineDiscount("p-1", null);
    expect(cart().lines[0].discount).toBeNull();

    cart().remove("p-1");
    expect(cart().discount).toEqual({ type: "amount", value: 500 });
    cart().remove("p-2");
    expect(cart().discount).toBeNull();

    cart().add(product());
    cart().setDiscount({ type: "amount", value: 500 });
    cart().clear();
    expect(cart().discount).toBeNull();
  });

  it("empties the cart when the business changes", () => {
    cart().bindBusiness("biz-1");
    cart().add(product());
    cart().bindBusiness("biz-1");
    expect(cart().lines).toHaveLength(1);

    cart().bindBusiness("biz-2");
    expect(cart().lines).toEqual([]);
  });

  it("refreshes prices and stock, and drops archived or deleted products", () => {
    cart().add(product());
    cart().add(product({ id: "p-2" }));
    cart().add(product({ id: "p-3" }));
    cart().setQuantity("p-1", 2500);

    cart().sync([product({ sellingPrice: 7500, stockQuantity: 1000 }), product({ id: "p-2", isActive: false })]);

    expect(quantities()).toEqual([["p-1", 2500]]);
    expect(cart().lines[0].product).toMatchObject({ sellingPrice: 7500, stockQuantity: 1000 });
  });
});

describe("cart totals", () => {
  it("adds up the lines", () => {
    const lines = [
      { product: product(), quantity: 2000, discount: null },
      { product: product({ id: "p-2", sellingPrice: 9550 }), quantity: 1500, discount: null },
    ];

    expect(cartTotals(lines)).toEqual({ lineCount: 2, subtotal: 26325, lineDiscounts: 0, discount: 0, taxRate: 0, tax: 0, total: 26325, valid: true });
    expect(cartTotals([])).toEqual({ lineCount: 0, subtotal: 0, lineDiscounts: 0, discount: 0, taxRate: 0, tax: 0, total: 0, valid: true });
  });

  it("flags a cart with an amount that is too large", () => {
    const lines = [{ product: product({ sellingPrice: 99_999_999_999_900 }), quantity: 5000, discount: null }];
    expect(cartTotals(lines).valid).toBe(false);
  });

  it("takes line discounts off before the sale discount", () => {
    const lines = [
      { product: product(), quantity: 2000, discount: { type: "amount" as const, value: 2000 } },
      { product: product({ id: "p-2", sellingPrice: 10000 }), quantity: 1000, discount: { type: "percent" as const, value: 1000 } },
    ];

    expect(cartLineAmounts(lines[0])).toEqual({ gross: 12000, discount: 2000, total: 10000 });
    expect(cartLineAmounts(lines[1])).toEqual({ gross: 10000, discount: 1000, total: 9000 });
    expect(cartTotals(lines, { type: "percent", value: 1000 })).toEqual({
      lineCount: 2,
      subtotal: 19000,
      lineDiscounts: 3000,
      discount: 1900,
      taxRate: 0,
      tax: 0,
      total: 17100,
      valid: true,
    });
  });

  it("adds tax on what is left after discounts", () => {
    const lines = [{ product: product(), quantity: 2000, discount: { type: "amount" as const, value: 1000 } }];

    expect(cartTotals(lines, null, 1300)).toMatchObject({ subtotal: 11000, discount: 0, taxRate: 1300, tax: 1430, total: 12430, valid: true });
    expect(cartTotals(lines, { type: "percent", value: 1000 }, 1300)).toMatchObject({ discount: 1100, tax: 1287, total: 11187 });
    expect(cartTotals(lines, { type: "percent", value: 10000 }, 1300)).toMatchObject({ taxRate: 0, tax: 0, total: 0, valid: true });
    expect(cartTotals([], null, 1300)).toMatchObject({ taxRate: 0, tax: 0, total: 0 });
  });

  it("flags a discount that is larger than what it applies to", () => {
    const line = { product: product(), quantity: 1000, discount: { type: "amount" as const, value: 6001 } };
    expect(cartLineAmounts(line)).toEqual({ gross: 6000, discount: null, total: null });
    expect(cartTotals([line]).valid).toBe(false);

    const plain = [{ product: product(), quantity: 1000, discount: null }];
    expect(cartTotals(plain, { type: "amount", value: 6001 })).toMatchObject({ discount: null, total: 6000, valid: false });
    expect(cartTotals(plain, { type: "amount", value: 6000 })).toMatchObject({ discount: 6000, total: 0, valid: true });
  });

  it("knows when a line asks for more than is in stock", () => {
    expect(exceedsStock({ product: product(), quantity: 3000, discount: null }, true)).toBe(false);
    expect(exceedsStock({ product: product(), quantity: 3001, discount: null }, true)).toBe(true);
    expect(exceedsStock({ product: product(), quantity: 9000, discount: null }, false)).toBe(false);
    expect(exceedsStock({ product: product({ trackStock: false }), quantity: 9000, discount: null }, true)).toBe(false);
  });

  it("limits a tracked product to its stock", () => {
    expect(stockLimit(product(), true)).toBe(3000);
    expect(stockLimit(product({ stockQuantity: -500 }), true)).toBe(0);
    expect(stockLimit(product(), false)).toBeUndefined();
    expect(stockLimit(product({ trackStock: false }), true)).toBeUndefined();
  });
});
