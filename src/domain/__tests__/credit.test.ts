import { splitRefund } from "../credit";

describe("splitRefund", () => {
  it("takes the refund off what is owed first", () => {
    expect(splitRefund(1000, 600, 800)).toEqual({ credit: 600, money: 400 });
    expect(splitRefund(300, 600, 800)).toEqual({ credit: 300, money: 0 });
  });

  it("never takes off more than the customer still owes", () => {
    expect(splitRefund(1000, 600, 200)).toEqual({ credit: 200, money: 800 });
    expect(splitRefund(1000, 600, 0)).toEqual({ credit: 0, money: 1000 });
    expect(splitRefund(1000, 0, 500)).toEqual({ credit: 0, money: 1000 });
  });
});
