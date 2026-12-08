import {
  normalizeCgpa,
  normalizeNonNegativeInt,
  normalizePercentage,
  normalizeText,
} from "@/lib/excel/normalizers";
import type { RawSheetData } from "@/lib/excel/read-workbook";
import { resolveHeaderMap } from "@/lib/excel/sheet-config";
import { buildRawRecord, getCell } from "./helpers";
import type {
  ImportRowError,
  ParsedCgpaImportRow,
  SheetParseResult,
} from "./types";

export function parseCgpaSheet(
  sheet: RawSheetData
): SheetParseResult<ParsedCgpaImportRow> {
  const headerMap = resolveHeaderMap("CGPA", sheet.headerRowValues);
  const validRows: ParsedCgpaImportRow[] = [];
  const errors: ImportRowError[] = [];

  for (const row of sheet.dataRows) {
    const { excelRowNumber, cells } = row;
    const rollNo = normalizeText(getCell(cells, headerMap, "rollNo"));
    const name = normalizeText(getCell(cells, headerMap, "name"));

    if (!rollNo && !name) continue;

    const rowErrors: string[] = [];
    if (!rollNo) rowErrors.push("Roll No is required");
    if (!name) rowErrors.push("Name is required");

    // 10% and 12% cells in CGPA sheet are fractions (multiply by 100)
    const tenth = normalizePercentage(getCell(cells, headerMap, "tenthPercent"), {
      isFraction: true,
    });
    if (!tenth.valid) rowErrors.push("Invalid 10% (must be 0–100)");

    const twelfth = normalizePercentage(getCell(cells, headerMap, "twelfthPercent"), {
      isFraction: true,
    });
    if (!twelfth.valid) rowErrors.push("Invalid 12% (must be 0–100)");

    const diploma = normalizePercentage(getCell(cells, headerMap, "diplomaPercent"), {
      isFraction: true,
    });
    if (!diploma.valid) rowErrors.push("Invalid Diploma % (must be 0–100)");

    const cgpa = normalizeCgpa(getCell(cells, headerMap, "cgpa"));
    if (!cgpa.valid) rowErrors.push("Invalid CGPA (must be 0–10)");

    const standingArrears = normalizeNonNegativeInt(
      getCell(cells, headerMap, "standingArrears")
    );
    if (!standingArrears.valid) rowErrors.push("Invalid No of Standing arrears");

    if (rowErrors.length > 0) {
      errors.push({
        sheetName: sheet.originalName,
        sheetType: "CGPA",
        rowNumber: excelRowNumber,
        identifier: rollNo || name || `Row ${excelRowNumber}`,
        errorMessage: rowErrors.join("; "),
        rawData: buildRawRecord(sheet.headerRowValues, cells),
      });
      continue;
    }

    validRows.push({
      rowNumber: excelRowNumber,
      roll_no: rollNo,
      name,
      gender: normalizeText(getCell(cells, headerMap, "gender")) || null,
      tenth_percent: tenth.value,
      twelfth_percent: twelfth.value,
      diploma_percent: diploma.value,
      cgpa: cgpa.value,
      arrear_status: normalizeText(getCell(cells, headerMap, "arrearStatus")) || null,
      standing_arrears: standingArrears.value,
    });
  }

  return {
    sheetName: sheet.originalName,
    sheetType: "CGPA",
    totalRows: sheet.dataRows.length,
    validRows,
    errors,
  };
}
