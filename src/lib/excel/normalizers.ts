import { SECTIONS, type Section } from "@/constants";

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

export function normalizeSection(value: unknown): Section | null {
  const text = normalizeText(value).toUpperCase();
  if (!text) return null;

  if ((SECTIONS as readonly string[]).includes(text)) {
    return text as Section;
  }

  const match = text.match(/(?:CSE[\s-]*)?([A-D])$/);
  if (match && match[1]) {
    return match[1] as Section;
  }

  return null;
}

export function normalizeMobile(value: unknown): { value: string | null; valid: boolean } {
  const raw = normalizeText(value);
  if (!raw) return { value: null, valid: true };

  // Reject values with letters (e.g. an email pasted into a mobile column)
  if (/[a-zA-Z]/.test(raw)) {
    return { value: null, valid: false };
  }

  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (/^[0-9]{10}$/.test(digits)) {
    return { value: digits, valid: true };
  }

  // International phone numbers (e.g. (+977)9863467391)
  if ((raw.startsWith("+") || raw.startsWith("(+")) && /^[0-9]{10,15}$/.test(digits)) {
    return { value: `+${digits}`, valid: true };
  }

  return { value: null, valid: false };
}

/**
 * True only for dates that exist on the calendar (rejects e.g. 31 Feb or
 * 30 Feb), so invalid dates never reach Postgres and abort a whole import.
 */
function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeDate(value: unknown): { value: string | null; valid: boolean } {
  if (value === null || value === undefined || value === "") {
    return { value: null, valid: true };
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return { value: `${year}-${month}-${day}`, valid: true };
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    // Excel serial date (epoch 1899-12-30)
    const utcDays = Math.floor(value - 25569);
    const utcMs = utcDays * 86400 * 1000;
    const date = new Date(utcMs);
    if (!Number.isNaN(date.getTime())) {
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, "0");
      const day = String(date.getUTCDate()).padStart(2, "0");
      return { value: `${year}-${month}-${day}`, valid: true };
    }
    return { value: null, valid: false };
  }

  const text = normalizeText(value);
  if (!text) return { value: null, valid: true };

  // dd/mm/yyyy, dd-mm-yyyy, or dd.mm.yyyy
  const dmy = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const day = Number.parseInt(dmy[1], 10);
    const month = Number.parseInt(dmy[2], 10);
    let year = Number.parseInt(dmy[3], 10);
    if (year < 100) year += 2000;
    if (isRealCalendarDate(year, month, day)) {
      return {
        value: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        valid: true,
      };
    }
    return { value: null, valid: false };
  }

  // yyyy-mm-dd
  const ymd = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const year = Number.parseInt(ymd[1], 10);
    const month = Number.parseInt(ymd[2], 10);
    const day = Number.parseInt(ymd[3], 10);
    if (isRealCalendarDate(year, month, day)) {
      return {
        value: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        valid: true,
      };
    }
  }

  return { value: null, valid: false };
}

export function normalizePercentage(
  value: unknown,
  options: { isFraction?: boolean } = {}
): { value: number | null; valid: boolean } {
  const text = normalizeText(value);
  const lower = text.toLowerCase();
  if (!text || text === "-" || lower === "na" || lower === "n/a" || lower === "pass") {
    return { value: null, valid: true };
  }

  const cleaned = text.replace(/[%℅]/g, "").trim();
  const num = Number(cleaned);
  if (Number.isNaN(num)) {
    return { value: null, valid: false };
  }

  const scaled = options.isFraction && num > 0 && num <= 1 ? num * 100 : num;
  if (scaled < 0 || scaled > 100) {
    return { value: null, valid: false };
  }

  return { value: Number(scaled.toFixed(2)), valid: true };
}

export function normalizeCgpa(value: unknown): { value: number | null; valid: boolean } {
  const text = normalizeText(value);
  if (!text || text === "-" || text.toLowerCase() === "na") {
    return { value: null, valid: true };
  }

  const num = Number(text);
  if (Number.isNaN(num) || num < 0 || num > 10) {
    return { value: null, valid: false };
  }

  return { value: Number(num.toFixed(2)), valid: true };
}

export function normalizeNonNegativeInt(value: unknown): { value: number; valid: boolean } {
  const text = normalizeText(value);
  if (!text || text === "-" || text.toLowerCase() === "nil" || text.toLowerCase() === "none") {
    return { value: 0, valid: true };
  }

  const num = Number(text);
  if (!Number.isInteger(num) || num < 0) {
    return { value: 0, valid: false };
  }

  return { value: num, valid: true };
}

export function normalizePackage(value: unknown): {
  amount: number | null;
  unit: string;
  raw: string | null;
} {
  const raw = normalizeText(value);
  if (!raw) {
    return { amount: null, unit: "LPA", raw: null };
  }

  const cleaned = raw.replace(/,/g, "");

  // 1. Prefer explicit annual CTC / LPA / Lakhs value (handles e.g. "89K per Month(INTERNSHIP) / 44L CTC", "40K per Month/15 LPA", "7.5k per month(intern) / 4 CTC")
  const ctcMatch = cleaned.match(
    /(\d+(?:\.\d+)?)\s*(?:lpa|lac|lakh|l\b(?:\s*ctc)?|ctc\b)/i
  );
  if (ctcMatch) {
    return { amount: Number(ctcMatch[1]), unit: "LPA", raw };
  }

  // 2. Handle "K" (thousands / monthly stipend, e.g. "15k per Month", "89K") as INR, never LPA
  const kMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const numInr = Number((Number(kMatch[1]) * 1000).toFixed(2));
    return { amount: numInr, unit: "INR", raw };
  }

  const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) {
    return { amount: null, unit: "LPA", raw };
  }

  const num = Number(numMatch[1]);
  if (num >= 10000) {
    return { amount: num, unit: "INR", raw };
  }

  return { amount: num, unit: "LPA", raw };
}
