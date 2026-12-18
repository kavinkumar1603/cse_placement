import * as XLSX from "xlsx";
import { UserFacingError } from "@/lib/errors";
import {
  detectHeaderRowIndex,
  matchSheetType,
  MAX_EXCEL_ROWS_PER_SHEET,
  MAX_EXCEL_TOTAL_ROWS,
  SHEET_CONFIGS,
  type ImportableSheetType,
  type KnownSheetType,
} from "@/lib/excel/sheet-config";

export interface RawSheetData {
  originalName: string;
  sheetType: KnownSheetType;
  headerRowValues: unknown[];
  dataRows: Array<{
    excelRowNumber: number;
    cells: unknown[];
  }>;
}

export interface WorkbookReadResult {
  sheets: RawSheetData[];
  ignoredSheets: string[];
  skippedCalculatedSheets: string[];
}

function isRowBlank(cells: unknown[]): boolean {
  return cells.every((c) => c === null || c === undefined || String(c).trim() === "");
}

export function readExcelWorkbook(
  buffer: ArrayBuffer,
  options: { targetSheet?: ImportableSheetType | "ALL" } = {}
): WorkbookReadResult {
  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: true,
    cellNF: false,
    cellText: false,
  });

  const sheets: RawSheetData[] = [];
  const ignoredSheets: string[] = [];
  const skippedCalculatedSheets: string[] = [];
  let totalRows = 0;

  for (const sheetName of workbook.SheetNames) {
    const matchedType = matchSheetType(sheetName);
    if (!matchedType) {
      ignoredSheets.push(sheetName);
      continue;
    }

    const config = SHEET_CONFIGS[matchedType];
    if (!config.importable) {
      skippedCalculatedSheets.push(sheetName);
      continue;
    }

    if (
      options.targetSheet &&
      options.targetSheet !== "ALL" &&
      matchedType !== options.targetSheet
    ) {
      continue;
    }

    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: null,
      blankrows: true,
    });

    const headerZeroIdx = detectHeaderRowIndex(matchedType as ImportableSheetType, matrix);
    const merges = worksheet["!merges"] ?? [];
    for (const merge of merges) {
      if (merge.e.r < headerZeroIdx) continue;
      const topLeftValue = matrix[merge.s.r]?.[merge.s.c];
      if (topLeftValue === null || topLeftValue === undefined || String(topLeftValue).trim() === "") {
        continue;
      }
      for (let r = Math.max(merge.s.r, headerZeroIdx); r <= merge.e.r; r++) {
        const row = matrix[r];
        if (!row) continue;
        for (let c = merge.s.c; c <= merge.e.c; c++) {
          const existing = row[c];
          if (existing === null || existing === undefined || String(existing).trim() === "") {
            row[c] = topLeftValue;
          }
        }
      }
    }

    if (matrix.length <= headerZeroIdx) {
      sheets.push({
        originalName: sheetName,
        sheetType: matchedType,
        headerRowValues: [],
        dataRows: [],
      });
      continue;
    }

    const headerRowValues = matrix[headerZeroIdx] ?? [];
    const dataRows: RawSheetData["dataRows"] = [];

    for (let i = headerZeroIdx + 1; i < matrix.length; i++) {
      const cells = matrix[i] ?? [];
      if (isRowBlank(cells)) continue;
      dataRows.push({
        excelRowNumber: i + 1,
        cells,
      });
    }

    if (dataRows.length > MAX_EXCEL_ROWS_PER_SHEET) {
      throw new UserFacingError(
        `Sheet "${sheetName}" exceeds the maximum of ${MAX_EXCEL_ROWS_PER_SHEET} rows.`
      );
    }

    totalRows += dataRows.length;
    if (totalRows > MAX_EXCEL_TOTAL_ROWS) {
      throw new UserFacingError(
        `Workbook exceeds the maximum of ${MAX_EXCEL_TOTAL_ROWS} total rows.`
      );
    }

    sheets.push({
      originalName: sheetName,
      sheetType: matchedType,
      headerRowValues,
      dataRows,
    });
  }

  return {
    sheets,
    ignoredSheets,
    skippedCalculatedSheets,
  };
}
