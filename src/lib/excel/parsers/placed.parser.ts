import {
  normalizeDate,
  normalizeMobile,
  normalizePackage,
  normalizeSection,
  normalizeText,
} from "@/lib/excel/normalizers";
import type { RawSheetData } from "@/lib/excel/read-workbook";
import { resolveHeaderMap } from "@/lib/excel/sheet-config";
import { buildRawRecord, getCell } from "./helpers";
import type {
  ImportRowError,
  ParsedPlacedImportRow,
  SheetParseResult,
} from "./types";

export function parsePlacedSheet(
  sheet: RawSheetData
): SheetParseResult<ParsedPlacedImportRow> {
  const headerMap = resolveHeaderMap("PLACED", sheet.headerRowValues);
  const validRows: ParsedPlacedImportRow[] = [];
  const errors: ImportRowError[] = [];

  for (const row of sheet.dataRows) {
    const { excelRowNumber, cells } = row;
    const registerNo = normalizeText(getCell(cells, headerMap, "registerNo"));
    const rollNo = normalizeText(getCell(cells, headerMap, "rollNo")) || null;
    const name = normalizeText(getCell(cells, headerMap, "name"));
    const rawSection = getCell(cells, headerMap, "section");
    const section = normalizeSection(rawSection);
    const companyName = normalizeText(getCell(cells, headerMap, "companyName"));

    if (!registerNo && !name && !rollNo && !companyName) continue;

    const rowErrors: string[] = [];
    if (!registerNo) rowErrors.push("Register No is required");
    if (!name) rowErrors.push("Student Name is required");
    if (!section) rowErrors.push(`Invalid Section "${normalizeText(rawSection)}"`);
    if (!companyName) rowErrors.push("Company Name is required");

    const mobile = normalizeMobile(getCell(cells, headerMap, "mobileNo"));
    if (!mobile.valid) rowErrors.push("Mobile Number must be 10 digits");

    const startDate = normalizeDate(getCell(cells, headerMap, "startDate"));
    if (!startDate.valid) rowErrors.push("Invalid Starting on date");

    const endDate = normalizeDate(getCell(cells, headerMap, "endDate"));
    if (!endDate.valid) rowErrors.push("Invalid Ending date");

    if (rowErrors.length > 0 || !section) {
      errors.push({
        sheetName: sheet.originalName,
        sheetType: "PLACED",
        rowNumber: excelRowNumber,
        identifier: registerNo || rollNo || name || `Row ${excelRowNumber}`,
        errorMessage: rowErrors.join("; "),
        rawData: buildRawRecord(sheet.headerRowValues, cells),
      });
      continue;
    }

    const pkg = normalizePackage(getCell(cells, headerMap, "packageText"));

    validRows.push({
      rowNumber: excelRowNumber,
      register_no: registerNo,
      roll_no: rollNo,
      name,
      category: normalizeText(getCell(cells, headerMap, "category")) || null,
      section,
      mobile_no: mobile.value,
      company_name: companyName,
      internship_duration:
        normalizeText(getCell(cells, headerMap, "internshipDuration")) || null,
      start_date: startDate.value,
      end_date: endDate.value,
      package_amount: pkg.amount,
      package_unit: pkg.unit,
      package_raw: pkg.raw,
    });
  }

  return {
    sheetName: sheet.originalName,
    sheetType: "PLACED",
    totalRows: sheet.dataRows.length,
    validRows,
    errors,
  };
}
