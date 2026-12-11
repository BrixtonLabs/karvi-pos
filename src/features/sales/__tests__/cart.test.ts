import type { ProductWithRelations } from "@/domain/product";
import { MAX_QUANTITY } from "@/lib/quantity";
import { useCartStore } from "@/stores/cart-store";

import { cartTotals, exceedsStock, stockLimit } from "../cart-totals";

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
  beforeEach(() => useCartStore.setState({ businessId: null, lines: [] }));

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
      { product: product(), quantity: 2000 },
      { product: product({ id: "p-2", sellingPrice: 9550 }), quantity: 1500 },
    ];

    expect(cartTotals(lines)).toEqual({ lineCount: 2, total: 26325, valid: true });
    expect(cartTotals([])).toEqual({ lineCount: 0, total: 0, valid: true });
  });

  it("flags a cart with an amount that is too large", () => {
    const lines = [{ product: product({ sellingPrice: 99_999_999_999_900 }), quantity: 5000 }];
    expect(cartTotals(lines).valid).toBe(false);
  });

  it("knows when a line asks for more than is in stock", () => {
    expect(exceedsStock({ product: product(), quantity: 3000 }, true)).toBe(false);
    expect(exceedsStock({ product: product(), quantity: 3001 }, true)).toBe(true);
    expect(exceedsStock({ product: product(), quantity: 9000 }, false)).toBe(false);
    expect(exceedsStock({ product: product({ trackStock: false }), quantity: 9000 }, true)).toBe(false);
  });

  it("limits a tracked product to its stock", () => {
    expect(stockLimit(product(), true)).toBe(3000);
    expect(stockLimit(product({ stockQuantity: -500 }), true)).toBe(0);
    expect(stockLimit(product(), false)).toBeUndefined();
    expect(stockLimit(product({ trackStock: false }), true)).toBeUndefined();
  });
});
