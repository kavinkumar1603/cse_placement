import {
  normalizeCgpa,
  normalizeDate,
  normalizeMobile,
  normalizeNonNegativeInt,
  normalizePercentage,
  normalizeSection,
  normalizeText,
} from "@/lib/excel/normalizers";
import type { RawSheetData } from "@/lib/excel/read-workbook";
import { resolveHeaderMap } from "@/lib/excel/sheet-config";
import { buildRawRecord, getCell, isValidEmail, normalizeEmail } from "./helpers";
import { semesterFromCgpaHeader } from "./non-placed.parser";
import type {
  ImportRowError,
  ParsedStudentImportRow,
  SheetParseResult,
} from "./types";

export function parseNotInterestedSheet(
  sheet: RawSheetData
): SheetParseResult<ParsedStudentImportRow> {
  const headerMap = resolveHeaderMap("NOT_INTERESTED", sheet.headerRowValues);
  const cgpaSemester = semesterFromCgpaHeader(
    headerMap.cgpa !== undefined ? sheet.headerRowValues[headerMap.cgpa] : null,
    4
  );
  const validRows: ParsedStudentImportRow[] = [];
  const errors: ImportRowError[] = [];

  for (const row of sheet.dataRows) {
    const { excelRowNumber, cells } = row;
    const registerNo = normalizeText(getCell(cells, headerMap, "registerNo"));
    const rollNo = normalizeText(getCell(cells, headerMap, "rollNo")) || null;
    const name = normalizeText(getCell(cells, headerMap, "name"));
    const rawSection = getCell(cells, headerMap, "section");
    const section = normalizeSection(rawSection);

    if (!registerNo && !name && !rollNo) continue;

    const rowErrors: string[] = [];
    if (!registerNo) rowErrors.push("Register No is required");
    if (!name) rowErrors.push("Student Name is required");
    if (!section) rowErrors.push(`Invalid Class/Section "${normalizeText(rawSection)}"`);

    const dob = normalizeDate(getCell(cells, headerMap, "dob"));
    if (!dob.valid) rowErrors.push("Invalid DOB format");

    const tenth = normalizePercentage(getCell(cells, headerMap, "tenthPercent"), { isFraction: true });
    if (!tenth.valid) rowErrors.push("Invalid 10th % (must be 0–100)");

    const twelfth = normalizePercentage(getCell(cells, headerMap, "twelfthPercent"), { isFraction: true });
    if (!twelfth.valid) rowErrors.push("Invalid 12th % (must be 0–100)");

    const diploma = normalizePercentage(getCell(cells, headerMap, "diplomaPercent"), { isFraction: true });
    if (!diploma.valid) rowErrors.push("Invalid Diploma % (must be 0–100)");

    const cgpa = normalizeCgpa(getCell(cells, headerMap, "cgpa"));
    if (!cgpa.valid) rowErrors.push("Invalid CGPA (must be 0–10)");

    const arrears = normalizeNonNegativeInt(getCell(cells, headerMap, "historyOfArrear"));
    if (!arrears.valid) rowErrors.push("Invalid History of Arrear count");

    const mobile = normalizeMobile(getCell(cells, headerMap, "mobileNo"));
    if (!mobile.valid) rowErrors.push("Student Mobile No must be 10 digits");

    const altMobileRaw = normalizeMobile(getCell(cells, headerMap, "altMobileNo"));
    const altMobileValue = altMobileRaw.valid ? altMobileRaw.value : null;

    const email = normalizeEmail(getCell(cells, headerMap, "email"));
    if (email && !isValidEmail(email)) {
      rowErrors.push("Invalid Email Id");
    }

    if (rowErrors.length > 0 || !section) {
      errors.push({
        sheetName: sheet.originalName,
        sheetType: "NOT_INTERESTED",
        rowNumber: excelRowNumber,
        identifier: registerNo || rollNo || name || `Row ${excelRowNumber}`,
        errorMessage: rowErrors.join("; "),
        rawData: buildRawRecord(sheet.headerRowValues, cells),
      });
      continue;
    }

    validRows.push({
      rowNumber: excelRowNumber,
      register_no: registerNo,
      roll_no: rollNo,
      name,
      section,
      gender: null,
      dob: dob.value,
      category: null,
      hosteller_dayscholar: null,
      mobile_no: mobile.value,
      alt_mobile_no: altMobileValue,
      official_email: email,
      personal_email: null,
      address: normalizeText(getCell(cells, headerMap, "address")) || null,
      aspirations: normalizeText(getCell(cells, headerMap, "aspirations")) || null,
      tenth_percent: tenth.value,
      tenth_board: null,
      twelfth_percent: twelfth.value,
      twelfth_board: null,
      diploma_percent: diploma.value,
      cgpa: cgpa.value,
      cgpa_semester: cgpa.value !== null ? cgpaSemester : null,
      history_of_arrear: arrears.value,
      status: "not_interested",
    });
  }

  return {
    sheetName: sheet.originalName,
    sheetType: "NOT_INTERESTED",
    totalRows: sheet.dataRows.length,
    validRows,
    errors,
  };
}
