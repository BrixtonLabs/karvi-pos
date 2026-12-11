export const QUANTITY_DECIMALS = 3;
export const MAX_QUANTITY = 999_999_999_999;

const SCALE = 10 ** QUANTITY_DECIMALS;
const PATTERN = new RegExp(`^(\\d*)(?:\\.(\\d{0,${QUANTITY_DECIMALS}}))?$`);

export function parseQuantity(input: string): number | null {
  const match = PATTERN.exec(input.trim());
  if (!match) return null;

  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return null;
  if (whole.replace(/^0+/, "").length > 9) return null;

  const quantity = Number(whole || "0") * SCALE + Number(fraction.padEnd(QUANTITY_DECIMALS, "0") || "0");
  if (!Number.isSafeInteger(quantity) || quantity > MAX_QUANTITY) return null;
  return quantity;
}

function split(quantity: number) {
  const absolute = Math.abs(Math.trunc(quantity));
  return {
    sign: quantity < 0 ? "-" : "",
    whole: Math.floor(absolute / SCALE),
    fraction: String(absolute % SCALE)
      .padStart(QUANTITY_DECIMALS, "0")
      .replace(/0+$/, ""),
  };
}

export function toQuantityInput(quantity: number): string {
  const { sign, whole, fraction } = split(quantity);
  return fraction ? `${sign}${whole}.${fraction}` : `${sign}${whole}`;
}

export function formatQuantity(quantity: number): string {
  const { sign, whole, fraction } = split(quantity);
  const grouped = whole.toLocaleString("en-IN");
  return fraction ? `${sign}${grouped}.${fraction}` : `${sign}${grouped}`;
}
