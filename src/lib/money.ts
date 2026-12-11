type CurrencyConfig = { symbol: string; decimals: number };

const CURRENCIES: Record<string, CurrencyConfig> = {
  NPR: { symbol: "Rs.", decimals: 2 },
  INR: { symbol: "₹", decimals: 2 },
  USD: { symbol: "$", decimals: 2 },
};

const FALLBACK: CurrencyConfig = { symbol: "", decimals: 2 };

export const MAX_MINOR_AMOUNT = 999_999_999_999;

export function currencyConfig(currency: string): CurrencyConfig {
  return CURRENCIES[currency] ?? { ...FALLBACK, symbol: currency };
}

export function parseMoney(input: string, currency: string): number | null {
  const { decimals } = currencyConfig(currency);
  const value = input.trim();
  const pattern = decimals > 0 ? new RegExp(`^(\\d*)(?:\\.(\\d{0,${decimals}}))?$`) : /^(\d+)$/;
  const match = pattern.exec(value);
  if (!match) return null;

  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return null;
  if (whole.replace(/^0+/, "").length > 13) return null;

  const minor = Number(whole || "0") * 10 ** decimals + Number(fraction.padEnd(decimals, "0") || "0");
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR_AMOUNT) return null;
  return minor;
}

function splitMinor(minor: number, decimals: number) {
  const factor = 10 ** decimals;
  const absolute = Math.abs(Math.trunc(minor));
  return {
    sign: minor < 0 ? "-" : "",
    whole: Math.floor(absolute / factor),
    fraction: String(absolute % factor).padStart(decimals, "0"),
  };
}

export function toMoneyInput(minor: number, currency: string): string {
  const { decimals } = currencyConfig(currency);
  const { sign, whole, fraction } = splitMinor(minor, decimals);
  if (decimals === 0 || /^0+$/.test(fraction)) return `${sign}${whole}`;
  return `${sign}${whole}.${fraction}`;
}

export function formatMoney(minor: number, currency: string): string {
  const { symbol, decimals } = currencyConfig(currency);
  const { sign, whole, fraction } = splitMinor(minor, decimals);
  const grouped = whole.toLocaleString("en-IN");
  const amount = decimals === 0 || /^0+$/.test(fraction) ? grouped : `${grouped}.${fraction}`;
  return `${sign}${symbol ? `${symbol} ` : ""}${amount}`;
}

const QUANTITY_SCALE = 1000;

export function lineTotal(unitPrice: number, quantity: number): number | null {
  if (!Number.isSafeInteger(unitPrice) || !Number.isSafeInteger(quantity) || unitPrice < 0 || quantity < 0) return null;
  const scale = BigInt(QUANTITY_SCALE);
  const total = (BigInt(unitPrice) * BigInt(quantity) + scale / BigInt(2)) / scale;
  if (total > BigInt(MAX_MINOR_AMOUNT)) return null;
  return Number(total);
}
