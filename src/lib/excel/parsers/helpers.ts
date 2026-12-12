import { normalizeText } from "@/lib/excel/normalizers";

export function getCell(
  cells: unknown[],
  headerMap: Record<string, number>,
  key: string
): unknown {
  const idx = headerMap[key];
  if (idx === undefined) return undefined;
  return cells[idx];
}

export function buildRawRecord(
  headerRowValues: unknown[],
  cells: unknown[]
): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  headerRowValues.forEach((header, idx) => {
    const key = normalizeText(header) || `col_${idx + 1}`;
    const value = cells[idx];
    if (value !== undefined && value !== null && value !== "") {
      record[key] = value instanceof Date ? value.toISOString().slice(0, 10) : value;
    }
  });
  return record;
}

export function normalizeEmail(value: unknown): string | null {
  const raw = normalizeText(value);
  if (!raw) return null;
  // Remove accidental whitespace inside email addresses (e.g. "name. s2023cse@sece.ac.in")
  return raw.replace(/\s+/g, "");
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
