export const HISTORY_PERIODS = ["all", "today", "yesterday", "week", "month"] as const;

export type HistoryPeriod = (typeof HISTORY_PERIODS)[number];

export const HISTORY_PERIOD_LABELS: Record<HistoryPeriod, string> = {
  all: "All",
  today: "Today",
  yesterday: "Yesterday",
  week: "Last 7 days",
  month: "This month",
};

export function periodRange(period: HistoryPeriod, now = new Date()): { from?: string; to?: string } {
  const day = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  switch (period) {
    case "today":
      return { from: day(0).toISOString(), to: day(1).toISOString() };
    case "yesterday":
      return { from: day(-1).toISOString(), to: day(0).toISOString() };
    case "week":
      return { from: day(-6).toISOString(), to: day(1).toISOString() };
    case "month":
      return { from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), to: day(1).toISOString() };
    default:
      return {};
  }
}
