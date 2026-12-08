export const SECTIONS = ["A", "B", "C", "D"] as const;
export type Section = (typeof SECTIONS)[number];

export const PLACEMENT_STATUSES = [
  "placed",
  "non_placed",
  "interested",
  "not_interested",
] as const;
export type PlacementStatus = (typeof PLACEMENT_STATUSES)[number];

export interface StatusStyleMeta {
  label: string;
  badgeClassName: string;
  dotClassName: string;
  chartColor: string;
}

export const STATUS_META: Record<PlacementStatus, StatusStyleMeta> = {
  placed: {
    label: "Placed",
    badgeClassName:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    dotClassName: "bg-emerald-600",
    chartColor: "#16a34a",
  },
  non_placed: {
    label: "Non-Placed",
    badgeClassName:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    dotClassName: "bg-amber-500",
    chartColor: "#d97706",
  },
  interested: {
    label: "Interested",
    badgeClassName:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
    dotClassName: "bg-blue-600",
    chartColor: "#2563eb",
  },
  not_interested: {
    label: "Not Interested",
    badgeClassName:
      "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300",
    dotClassName: "bg-slate-500",
    chartColor: "#64748b",
  },
};

export const ARREAR_STATUSES = [
  "No Arrear",
  "Standing Arrear",
  "Cleared",
] as const;
export type ArrearStatus = (typeof ARREAR_STATUSES)[number];

export const DEFAULT_BATCH_YEAR = 2028;
