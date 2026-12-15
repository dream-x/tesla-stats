import { t } from "./i18n";

export type PeriodKey = "today" | "7d" | "month" | "prev-month" | "30d" | "year" | "custom";

export interface Period {
  key: PeriodKey;
  label: string;
  from: number;
  to: number;
}

export const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = (
  ["today", "7d", "month", "prev-month", "30d", "year"] as const
).map((key) => ({ key, label: t.periods[key] }));

/** Longest custom range; keeps the chart (one bucket per month) and the query bounded. */
const MAX_CUSTOM_YEARS = 20;

function parseDate(s: string | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  // Rejects overflowing dates such as 2026-02-31 and two-digit years that Date maps to 19xx.
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function toDateInput(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Resolves a period in server-local time. `to` is exclusive. */
export function resolvePeriod(
  params: { period?: string; from?: string; to?: string },
  now: Date = new Date(),
): Period {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  if (params.period === "custom") {
    const f = parseDate(params.from);
    const u = parseDate(params.to);
    const limit = f && new Date(f.getFullYear() + MAX_CUSTOM_YEARS, f.getMonth(), f.getDate());
    if (f && u && limit && f <= u && u < limit) {
      const end = new Date(u);
      end.setDate(end.getDate() + 1);
      return {
        key: "custom",
        label: `${f.toLocaleDateString(t.intlLocale)} — ${u.toLocaleDateString(t.intlLocale)}`,
        from: f.getTime(),
        to: end.getTime(),
      };
    }
  }

  const key = (PERIOD_OPTIONS.find((o) => o.key === params.period)?.key ?? "month") as PeriodKey;
  const label = PERIOD_OPTIONS.find((o) => o.key === key)!.label;
  let from: Date;
  let to = tomorrow;
  switch (key) {
    case "today":
      from = today;
      break;
    case "7d":
      from = new Date(today);
      from.setDate(today.getDate() - 6);
      break;
    case "30d":
      from = new Date(today);
      from.setDate(today.getDate() - 29);
      break;
    case "prev-month":
      from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      to = new Date(today.getFullYear(), today.getMonth(), 1);
      break;
    case "year":
      from = new Date(today.getFullYear(), 0, 1);
      break;
    case "month":
    default:
      from = new Date(today.getFullYear(), today.getMonth(), 1);
      break;
  }
  return { key, label, from: from.getTime(), to: to.getTime() };
}
