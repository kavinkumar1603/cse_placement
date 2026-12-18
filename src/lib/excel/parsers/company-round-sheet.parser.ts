import { normalizeText } from "@/lib/excel/normalizers";
import type { RawSheetData } from "@/lib/excel/read-workbook";
import { resolveHeaderMap } from "@/lib/excel/sheet-config";
import type {
  ImportRowError,
  ParsedCompanyRoundSheet,
  RoundSheetDrive,
  RoundSheetOutcome,
  RoundSheetStudent,
} from "./types";

export const MAX_ROUND_SHEET_COMPANIES = 300;
export const MAX_DRIVE_TITLE_LENGTH = 150;
const MAX_ROUND = 20;

export interface RoundSheetCell {
  outcome: RoundSheetOutcome;
  round: number;
}

/**
 * Reads one cell of the "Company round Sheet".
 *   null      -> "Not Eligible" / blank (student not part of the drive)
 *   "invalid" -> text the portal does not understand
 */
export function parseRoundSheetCell(value: unknown): RoundSheetCell | null | "invalid" {
  const text = normalizeText(value).toLowerCase().replace(/\s+/g, " ").trim();
  if (!text || text === "-" || text === "na" || text === "n/a") return null;
  if (/^not\s*eligible$|^ne$|^ineligible$/.test(text)) return null;

  const eliminated = text.match(/^(?:eliminated|rejected|elim)\.?\s*(?:in\s*)?(?:r|round)?\s*-?\s*(\d{1,2})?$/);
  if (eliminated) {
    const round = eliminated[1] ? Number(eliminated[1]) : 1;
    return { outcome: "ELIMINATED", round: Math.min(Math.max(round, 1), MAX_ROUND) };
  }
  if (/^(?:placed|selected|finally selected|final selected|offered|offer)$/.test(text)) {
    return { outcome: "FINALLY_SELECTED", round: 0 };
  }
  if (/^(?:attended|shortlisted|in progress|applied|appeared|ongoing|on going)$/.test(text)) {
    return { outcome: "ATTENDED", round: 0 };
  }
  if (/^absent$/.test(text)) return { outcome: "ABSENT", round: 0 };
  if (/^(?:not attended|did not attend|not appeared|didn't attend)$/.test(text)) {
    return { outcome: "NOT_ATTENDED", round: 0 };
  }
  return "invalid";
}

/** Label shown in the portal / written to exports, matching the workbook wording. */
export function roundSheetLabel(outcome: RoundSheetOutcome, round: number): string {
  switch (outcome) {
    case "ELIMINATED":
      return `Eliminated R${Math.max(1, round)}`;
    case "FINALLY_SELECTED":
      return "Placed";
    case "ATTENDED":
      return "Attended";
    case "ABSENT":
      return "Absent";
    case "NOT_ATTENDED":
      return "Not Attended";
  }
}

/**
 * "Company round Sheet": one row per student, one column per company drive.
 * Fixed columns (S.no, STATUS, ROLL NO, NAME, DEPT, GENDER) are recognised by
 * name; every other titled column is treated as a company drive.
 */
export function parseCompanyRoundSheet(sheet: RawSheetData): {
  data: ParsedCompanyRoundSheet;
  errors: ImportRowError[];
  totalRows: number;
} {
  const headerMap = resolveHeaderMap("COMPANY_ROUND_SHEET", sheet.headerRowValues);
  const errors: ImportRowError[] = [];
  const fixedColumns = new Set(Object.values(headerMap));

  if (headerMap.rollNo === undefined) {
    errors.push({
      sheetName: sheet.originalName,
      sheetType: "COMPANY_ROUND_SHEET",
      rowNumber: 1,
      identifier: sheet.originalName,
      errorMessage: 'Could not find the "ROLL NO" column.',
      rawData: {},
    });
    return { data: { drives: [], students: [] }, errors, totalRows: sheet.dataRows.length };
  }

  // Company columns, with repeated headers made unique ("Danfoss", "Danfoss (2)").
  const columns: Array<{ index: number; title: string }> = [];
  const titleCounts = new Map<string, number>();
  sheet.headerRowValues.forEach((cell, index) => {
    if (fixedColumns.has(index)) return;
    const base = normalizeText(cell).replace(/\s+/g, " ").slice(0, MAX_DRIVE_TITLE_LENGTH - 5);
    if (!base) return;
    const key = base.toLowerCase();
    const count = (titleCounts.get(key) ?? 0) + 1;
    titleCounts.set(key, count);
    columns.push({ index, title: count === 1 ? base : `${base} (${count})` });
  });

  if (columns.length > MAX_ROUND_SHEET_COMPANIES) {
    errors.push({
      sheetName: sheet.originalName,
      sheetType: "COMPANY_ROUND_SHEET",
      rowNumber: 1,
      identifier: sheet.originalName,
      errorMessage: `Only the first ${MAX_ROUND_SHEET_COMPANIES} company columns were imported.`,
      rawData: {},
    });
    columns.length = MAX_ROUND_SHEET_COMPANIES;
  }

  const drives: RoundSheetDrive[] = columns.map((c) => ({ title: c.title, results: [] }));
  const students: RoundSheetStudent[] = [];
  const seenRolls = new Set<string>();

  for (const { excelRowNumber, cells } of sheet.dataRows) {
    const rollNo = normalizeText(cells[headerMap.rollNo]).toUpperCase();
    if (!rollNo) continue;
    if (!seenRolls.has(rollNo)) {
      seenRolls.add(rollNo);
      students.push({
        roll_no: rollNo,
        name: headerMap.name !== undefined ? normalizeText(cells[headerMap.name]) : "",
        rowNumber: excelRowNumber,
      });
    }

    const unknown: string[] = [];
    columns.forEach((col, i) => {
      const parsed = parseRoundSheetCell(cells[col.index]);
      if (parsed === null) return;
      if (parsed === "invalid") {
        unknown.push(`${col.title}: "${normalizeText(cells[col.index])}"`);
        return;
      }
      drives[i].results.push({ roll_no: rollNo, outcome: parsed.outcome, round: parsed.round });
    });

    if (unknown.length > 0) {
      errors.push({
        sheetName: sheet.originalName,
        sheetType: "COMPANY_ROUND_SHEET",
        rowNumber: excelRowNumber,
        identifier: rollNo,
        errorMessage: `Unrecognised result (skipped) — ${unknown.slice(0, 5).join("; ")}${
          unknown.length > 5 ? ` and ${unknown.length - 5} more` : ""
        }`.slice(0, 800) +
          ". Use Not Eligible, Eliminated R1…R20, Attended, Absent, Not Attended or Placed.",
        rawData: { roll_no: rollNo },
      });
    }
  }

  return {
    data: { drives, students },
    errors,
    totalRows: sheet.dataRows.length,
  };
}
