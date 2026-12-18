export const SECTIONS = ["A", "B", "C", "D"] as const;
export type Section = (typeof SECTIONS)[number];

export const PLACEMENT_STATUSES = [
  "placed",
  "non_placed",
  "interested",
  "not_interested",
  "japanese_training",
] as const;
export type PlacementStatus = (typeof PLACEMENT_STATUSES)[number];

export const SELECTABLE_PLACEMENT_STATUSES = [
  "placed",
  "non_placed",
  "japanese_training",
  "not_interested",
] as const;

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
  japanese_training: {
    label: "Japanese Training",
    badgeClassName:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    dotClassName: "bg-rose-500",
    chartColor: "#e11d48",
  },
};

export const ARREAR_STATUSES = [
  "No Arrear",
  "Standing Arrear",
  "Cleared",
] as const;
export type ArrearStatus = (typeof ARREAR_STATUSES)[number];

export const DEFAULT_BATCH_YEAR = 2028;

export const ROUND_RESULTS = [
  "PENDING",
  "SHORTLISTED",
  "CLEARED",
  "ELIMINATED",
  "ON_HOLD",
  "WITHDRAWN",
  "FINALLY_SELECTED",
] as const;
export type RoundResult = (typeof ROUND_RESULTS)[number];

export const ROUND_RESULT_META: Record<
  RoundResult,
  { label: string; badgeClassName: string }
> = {
  PENDING: {
    label: "Applied",
    badgeClassName: "border-slate-200 bg-slate-100 text-slate-700",
  },
  SHORTLISTED: {
    label: "Shortlisted",
    badgeClassName: "border-sky-200 bg-sky-50 text-sky-700",
  },
  CLEARED: {
    label: "Cleared",
    badgeClassName: "border-teal-200 bg-teal-50 text-teal-700",
  },
  ELIMINATED: {
    label: "Eliminated",
    badgeClassName: "border-rose-200 bg-rose-50 text-rose-700",
  },
  ON_HOLD: {
    label: "On Hold",
    badgeClassName: "border-amber-200 bg-amber-50 text-amber-700",
  },
  WITHDRAWN: {
    label: "Withdrawn",
    badgeClassName: "border-zinc-200 bg-zinc-100 text-zinc-600",
  },
  FINALLY_SELECTED: {
    label: "Finally Selected",
    badgeClassName: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

export const DRIVE_STATUSES = [
  "upcoming",
  "active",
  "completed",
  "cancelled",
] as const;
export type DriveStatus = (typeof DRIVE_STATUSES)[number];

export const DOMAIN_MATCH_MODES = ["ANY", "ALL"] as const;
export type DomainMatchMode = (typeof DOMAIN_MATCH_MODES)[number];
