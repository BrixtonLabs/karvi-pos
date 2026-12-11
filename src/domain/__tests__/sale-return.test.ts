import { planRefund, returnStateOf } from "../sale-return";

const sale = {
  subtotal: 30000,
  total: 30000,
  items: [
    { id: "a", quantity: 2000, lineTotal: 20000 },
    { id: "b", quantity: 1000, lineTotal: 10000 },
  ],
};

describe("planRefund", () => {
  it("refunds the share of each returned line", () => {
    const plan = planRefund(sale, [{ saleItemId: "a", quantity: 1000 }], new Map(), 0);
    expect(plan.total).toBe(10000);
    expect(plan.amounts.get("a")).toBe(10000);
  });

  it("spreads a sale discount and tax over the lines", () => {
    const plan = planRefund({ ...sale, total: 27000 }, [{ saleItemId: "b", quantity: 1000 }], new Map(), 0);
    expect(plan.total).toBe(9000);
  });

  it("refunds exactly what is left when everything has now been returned", () => {
    const odd = { subtotal: 3000, total: 2000, items: [{ id: "a", quantity: 3000, lineTotal: 3000 }] };
    const returned = new Map([["a", 2000]]);
    expect(planRefund(odd, [{ saleItemId: "a", quantity: 1000 }], returned, 1334).total).toBe(666);
  });

  it("never refunds more than is left", () => {
    expect(planRefund(sale, [{ saleItemId: "a", quantity: 1000 }], new Map(), 25000).total).toBe(5000);
    expect(planRefund(sale, [{ saleItemId: "a", quantity: 1000 }], new Map(), 30000).total).toBe(0);
  });

  it("ignores unknown lines and empty quantities", () => {
    expect(
      planRefund(
        sale,
        [
          { saleItemId: "x", quantity: 1000 },
          { saleItemId: "a", quantity: 0 },
        ],
        new Map(),
        0,
      ).total,
    ).toBe(0);
  });

  it("handles free sales", () => {
    const free = { subtotal: 0, total: 0, items: [{ id: "a", quantity: 1000, lineTotal: 0 }] };
    expect(planRefund(free, [{ saleItemId: "a", quantity: 1000 }], new Map(), 0).total).toBe(0);
  });
});

describe("returnStateOf", () => {
  it("tells whether a sale was returned", () => {
    expect(returnStateOf(3000, 0)).toBe("none");
    expect(returnStateOf(3000, 1000)).toBe("partial");
    expect(returnStateOf(3000, 3000)).toBe("full");
  });
});
