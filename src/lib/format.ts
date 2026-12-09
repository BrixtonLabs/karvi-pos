const CURRENCY_SYMBOL = "Rs.";

export function formatCurrency(amount: number) {
  return `${CURRENCY_SYMBOL} ${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatToday(date = new Date()) {
  return date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

export function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
