import type { PlacementStatus } from "@/constants";
import { parseCgpaSheet } from "@/lib/excel/parsers/cgpa.parser";
import { parseNonPlacedSheet } from "@/lib/excel/parsers/non-placed.parser";
import { parseNotInterestedSheet } from "@/lib/excel/parsers/not-interested.parser";
import { parsePlacedSheet } from "@/lib/excel/parsers/placed.parser";
import type {
  ImportRowError,
  ParsedCgpaImportRow,
  ParsedPlacedImportRow,
  ParsedStudentImportRow,
} from "@/lib/excel/parsers/types";
import { readExcelWorkbook } from "@/lib/excel/read-workbook";
import { IMPORT_SHEET_ORDER, type ImportableSheetType } from "@/lib/excel/sheet-config";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export interface SheetPreviewSummary {
  sheetName: string;
  sheetType: ImportableSheetType;
  totalRows: number;
  validCount: number;
  errorCount: number;
}

export interface StatusConflictItem {
  registerNo: string;
  studentName: string;
  existingStatus: PlacementStatus | null;
  incomingStatus: PlacementStatus;
  sourceSheet: ImportableSheetType;
  reason: string;
}

export interface DuplicateRegisterConflict {
  registerNo: string;
  sheetName: string;
  rowNumbers: number[];
}

export interface UnmatchedStudentConflict {
  rollNo: string;
  studentName: string;
  rowNumber: number;
  sheetName: string;
}

export interface ImportConflicts {
  statusConflicts: StatusConflictItem[];
  duplicateRegisterNos: DuplicateRegisterConflict[];
  unmatchedStudents: UnmatchedStudentConflict[];
  unknownCompanies: string[];
}

export interface ImportPreviewResult {
  fileName: string;
  cgpaSemester: number;
  ignoredSheets: string[];
  skippedCalculatedSheets: string[];
  sheetSummaries: SheetPreviewSummary[];
  errors: ImportRowError[];
  conflicts: ImportConflicts;
  parsedData: {
    nonPlacedRows: ParsedStudentImportRow[];
    notInterestedRows: ParsedStudentImportRow[];
    placedRows: ParsedPlacedImportRow[];
    cgpaRows: ParsedCgpaImportRow[];
  };
}

export interface ConfirmImportPayload {
  fileName: string;
  cgpaSemester: number;
  conflictStrategy: "overwrite" | "keep_existing";
  statusResolutions?: Record<string, "overwrite" | "keep_existing">;
  parsedData: ImportPreviewResult["parsedData"];
  errors: ImportRowError[];
}

export interface ImportHistoryItem {
  id: string;
  fileName: string;
  sheetsProcessed: string[];
  totalRows: number;
  successRows: number;
  errorRows: number;
  status: "completed" | "partial" | "failed";
  createdAt: string;
  importedByName: string | null;
}

export async function previewImportWorkbook(
  batchId: string,
  fileName: string,
  buffer: ArrayBuffer,
  options: {
    mode: "full" | "single";
    sheetType?: ImportableSheetType;
    cgpaSemester: number;
  }
): Promise<ImportPreviewResult> {
  const workbookData = readExcelWorkbook(buffer, {
    targetSheet: options.mode === "single" ? options.sheetType : "ALL",
  });

  const sheetSummaries: SheetPreviewSummary[] = [];
  const errors: ImportRowError[] = [];
  let nonPlacedRows: ParsedStudentImportRow[] = [];
  let notInterestedRows: ParsedStudentImportRow[] = [];
  let placedRows: ParsedPlacedImportRow[] = [];
  let cgpaRows: ParsedCgpaImportRow[] = [];

  for (const sheetType of IMPORT_SHEET_ORDER) {
    const rawSheet = workbookData.sheets.find((s) => s.sheetType === sheetType);
    if (!rawSheet) continue;

    if (sheetType === "NON_PLACED") {
      const res = parseNonPlacedSheet(rawSheet);
      nonPlacedRows = res.validRows;
      errors.push(...res.errors);
      sheetSummaries.push({
        sheetName: res.sheetName,
        sheetType,
        totalRows: res.totalRows,
        validCount: res.validRows.length,
        errorCount: res.errors.length,
      });
    } else if (sheetType === "NOT_INTERESTED") {
      const res = parseNotInterestedSheet(rawSheet);
      notInterestedRows = res.validRows;
      errors.push(...res.errors);
      sheetSummaries.push({
        sheetName: res.sheetName,
        sheetType,
        totalRows: res.totalRows,
        validCount: res.validRows.length,
        errorCount: res.errors.length,
      });
    } else if (sheetType === "PLACED") {
      const res = parsePlacedSheet(rawSheet);
      placedRows = res.validRows;
      errors.push(...res.errors);
      sheetSummaries.push({
        sheetName: res.sheetName,
        sheetType,
        totalRows: res.totalRows,
        validCount: res.validRows.length,
        errorCount: res.errors.length,
      });
    } else if (sheetType === "CGPA") {
      const res = parseCgpaSheet(rawSheet);
      cgpaRows = res.validRows;
      errors.push(...res.errors);
      sheetSummaries.push({
        sheetName: res.sheetName,
        sheetType,
        totalRows: res.totalRows,
        validCount: res.validRows.length,
        errorCount: res.errors.length,
      });
    }
  }

  // Detect duplicate register numbers within NON_PLACED and NOT_INTERESTED
  const duplicateRegisterNos: DuplicateRegisterConflict[] = [];
  const checkDuplicates = (rows: ParsedStudentImportRow[], sheetName: string) => {
    const seen = new Map<string, number[]>();
    for (const r of rows) {
      const list = seen.get(r.register_no) ?? [];
      list.push(r.rowNumber);
      seen.set(r.register_no, list);
    }
    for (const [registerNo, rowNumbers] of seen.entries()) {
      if (rowNumbers.length > 1) {
        duplicateRegisterNos.push({ registerNo, sheetName, rowNumbers });
      }
    }
  };
  checkDuplicates(nonPlacedRows, "NON_PLACED");
  checkDuplicates(notInterestedRows, "NOT_INTERESTED");

  // Query DB only for what this workbook actually needs
  const supabase = await createClient();
  const incomingRegisterNos = Array.from(
    new Set([
      ...nonPlacedRows.map((r) => r.register_no),
      ...notInterestedRows.map((r) => r.register_no),
      ...placedRows.map((r) => r.register_no),
    ])
  );

  const needAllRollNos = cgpaRows.length > 0;
  const studentsQuery = needAllRollNos
    ? supabase
        .from("students")
        .select("register_no, roll_no, student_status(status)")
        .eq("batch_id", batchId)
    : incomingRegisterNos.length > 0
      ? (() => {
          const base = supabase
            .from("students")
            .select("register_no, roll_no, student_status(status)")
            .eq("batch_id", batchId);
          return incomingRegisterNos.length <= 200
            ? base.in("register_no", incomingRegisterNos)
            : base;
        })()
      : null;

  const companiesQuery =
    placedRows.length > 0 ? supabase.from("companies").select("name") : null;

  const [studentsRes, companiesRes] = await Promise.all([
    studentsQuery ?? Promise.resolve({ data: [] as Array<{ register_no: string; roll_no: string | null; student_status: { status: PlacementStatus } | Array<{ status: PlacementStatus }> | null }> }),
    companiesQuery ?? Promise.resolve({ data: [] as Array<{ name: string }> }),
  ]);

  const dbStatusByReg = new Map<string, PlacementStatus>();
  const dbRollSet = new Set<string>();
  for (const s of studentsRes.data ?? []) {
    const st = Array.isArray(s.student_status) ? s.student_status[0] : s.student_status;
    if (st?.status) {
      dbStatusByReg.set(s.register_no, st.status);
    }
    if (s.roll_no) {
      dbRollSet.add(s.roll_no.trim().toUpperCase());
    }
  }

  const knownCompanySet = new Set(
    (companiesRes.data ?? []).map((c) => c.name.trim().toLowerCase())
  );

  // Detect status conflicts (cross-sheet or vs existing DB status)
  const statusConflicts: StatusConflictItem[] = [];
  const incomingStatusMap = new Map<
    string,
    { status: PlacementStatus; sheet: ImportableSheetType; name: string }
  >();

  const inspectStatusRow = (
    registerNo: string,
    name: string,
    incomingStatus: PlacementStatus,
    sheet: ImportableSheetType
  ) => {
    const prevIncoming = incomingStatusMap.get(registerNo);
    if (prevIncoming && prevIncoming.status !== incomingStatus) {
      statusConflicts.push({
        registerNo,
        studentName: name,
        existingStatus: prevIncoming.status,
        incomingStatus,
        sourceSheet: sheet,
        reason: `Appears in ${prevIncoming.sheet} (${prevIncoming.status}) and ${sheet} (${incomingStatus})`,
      });
    } else {
      const dbStatus = dbStatusByReg.get(registerNo) ?? null;
      if (dbStatus && dbStatus !== incomingStatus) {
        statusConflicts.push({
          registerNo,
          studentName: name,
          existingStatus: dbStatus,
          incomingStatus,
          sourceSheet: sheet,
          reason: `Database has "${dbStatus}", ${sheet} has "${incomingStatus}"`,
        });
      }
    }
    incomingStatusMap.set(registerNo, { status: incomingStatus, sheet, name });
  };

  for (const r of nonPlacedRows) {
    inspectStatusRow(r.register_no, r.name, r.status, "NON_PLACED");
  }
  for (const r of notInterestedRows) {
    inspectStatusRow(r.register_no, r.name, r.status, "NOT_INTERESTED");
  }
  for (const r of placedRows) {
    inspectStatusRow(r.register_no, r.name, "placed", "PLACED");
  }

  // Detect unmatched CGPA students (not in DB and not in earlier sheets)
  const incomingRolls = new Set<string>();
  for (const r of [...nonPlacedRows, ...notInterestedRows, ...placedRows]) {
    if (r.roll_no) incomingRolls.add(r.roll_no.trim().toUpperCase());
  }

  const unmatchedStudents: UnmatchedStudentConflict[] = [];
  for (const r of cgpaRows) {
    const rollKey = r.roll_no.trim().toUpperCase();
    if (!dbRollSet.has(rollKey) && !incomingRolls.has(rollKey)) {
      unmatchedStudents.push({
        rollNo: r.roll_no,
        studentName: r.name,
        rowNumber: r.rowNumber,
        sheetName: "CGPA",
      });
    }
  }

  // Detect unknown companies in PLACED
  const unknownCompanyMap = new Map<string, string>();
  for (const r of placedRows) {
    const key = r.company_name.trim().toLowerCase();
    if (!knownCompanySet.has(key) && !unknownCompanyMap.has(key)) {
      unknownCompanyMap.set(key, r.company_name.trim());
    }
  }

  return {
    fileName,
    cgpaSemester: options.cgpaSemester,
    ignoredSheets: workbookData.ignoredSheets,
    skippedCalculatedSheets: workbookData.skippedCalculatedSheets,
    sheetSummaries,
    errors,
    conflicts: {
      statusConflicts,
      duplicateRegisterNos,
      unmatchedStudents,
      unknownCompanies: Array.from(unknownCompanyMap.values()),
    },
    parsedData: {
      nonPlacedRows,
      notInterestedRows,
      placedRows,
      cgpaRows,
    },
  };
}

export async function confirmImport(
  batchId: string,
  payload: ConfirmImportPayload,
  actorId: string,
  actorName?: string | null
): Promise<{
  importBatchId: string;
  totalRows: number;
  successRows: number;
  errorRows: number;
  status: "completed" | "partial" | "failed";
  historyItem: ImportHistoryItem;
}> {
  const supabase = await createClient();
  const { parsedData, errors, cgpaSemester, conflictStrategy, statusResolutions } = payload;

  const shouldKeepExisting = (registerNo: string): boolean => {
    const specific = statusResolutions?.[registerNo];
    if (specific) return specific === "keep_existing";
    return conflictStrategy === "keep_existing";
  };

  // Load existing student statuses and roll_no -> register_no ownership in this batch
  const incomingRegNos = Array.from(
    new Set([
      ...parsedData.nonPlacedRows.map((r) => r.register_no),
      ...parsedData.notInterestedRows.map((r) => r.register_no),
      ...parsedData.placedRows.map((r) => r.register_no),
    ])
  );

  const existingStatusMap = new Map<string, PlacementStatus>();
  const rollOwnerMap = new Map<string, string>();
  if (incomingRegNos.length > 0) {
    const { data: existingStudents } = await supabase
      .from("students")
      .select("register_no, roll_no, student_status(status)")
      .eq("batch_id", batchId);

    for (const s of existingStudents ?? []) {
      const st = Array.isArray(s.student_status) ? s.student_status[0] : s.student_status;
      if (st?.status) existingStatusMap.set(s.register_no, st.status);
      if (s.roll_no) {
        rollOwnerMap.set(s.roll_no.trim().toUpperCase(), s.register_no);
      }
    }
  }

  const runtimeErrors = [...errors];

  const sanitizeRollConflicts = <T extends { register_no: string; roll_no: string | null; rowNumber: number }>(
    rows: T[],
    sheetName: string,
    sheetType: ImportableSheetType
  ): T[] =>
    rows.map((row) => {
      if (!row.roll_no) return row;
      const rollKey = row.roll_no.trim().toUpperCase();
      const owner = rollOwnerMap.get(rollKey);
      if (owner && owner !== row.register_no) {
        runtimeErrors.push({
          sheetName,
          sheetType,
          rowNumber: row.rowNumber,
          identifier: row.register_no,
          errorMessage: `Duplicate Roll No "${row.roll_no}" is already assigned to register no ${owner}; cleared Roll No on this row to avoid conflict.`,
          rawData: { register_no: row.register_no, roll_no: row.roll_no },
        });
        return { ...row, roll_no: null };
      }
      rollOwnerMap.set(rollKey, row.register_no);
      return row;
    });

  const resolveStudentRows = (rows: ParsedStudentImportRow[]) =>
    rows.map((r) => {
      const existing = existingStatusMap.get(r.register_no);
      if (existing && existing !== r.status && shouldKeepExisting(r.register_no)) {
        return { ...r, status: existing };
      }
      return r;
    });

  const nonPlacedToSave = sanitizeRollConflicts(
    resolveStudentRows(parsedData.nonPlacedRows),
    "NON_PLACED",
    "NON_PLACED"
  );
  const notInterestedToSave = sanitizeRollConflicts(
    resolveStudentRows(parsedData.notInterestedRows),
    "NOT_INTERESTED",
    "NOT_INTERESTED"
  );
  const placedToSave = sanitizeRollConflicts(
    parsedData.placedRows.filter((r) => {
      const existing = existingStatusMap.get(r.register_no);
      if (existing && existing !== "placed" && shouldKeepExisting(r.register_no)) {
        return false;
      }
      return true;
    }),
    "PLACED",
    "PLACED"
  );
  const cgpaToSave = parsedData.cgpaRows;

  const sheetsProcessed: string[] = [];
  let successRows = 0;

  if (nonPlacedToSave.length > 0) {
    sheetsProcessed.push("NON_PLACED");
    const { data, error } = await supabase.rpc("import_student_rows", {
      p_batch_id: batchId,
      p_rows: nonPlacedToSave as unknown as Json,
      p_actor_id: actorId,
    });
    if (error) {
      throw new Error(`Failed while importing NON_PLACED rows: ${error.message}`);
    }
    const res = data as { upserted?: number } | null;
    successRows += res?.upserted ?? nonPlacedToSave.length;
  }

  if (notInterestedToSave.length > 0) {
    sheetsProcessed.push("NOT_INTERESTED");
    const { data, error } = await supabase.rpc("import_student_rows", {
      p_batch_id: batchId,
      p_rows: notInterestedToSave as unknown as Json,
      p_actor_id: actorId,
    });
    if (error) {
      throw new Error(`Failed while importing NOT_INTERESTED rows: ${error.message}`);
    }
    const res = data as { upserted?: number } | null;
    successRows += res?.upserted ?? notInterestedToSave.length;
  }

  if (placedToSave.length > 0) {
    sheetsProcessed.push("PLACED");
    const { data, error } = await supabase.rpc("import_placed_rows", {
      p_batch_id: batchId,
      p_rows: placedToSave as unknown as Json,
      p_actor_id: actorId,
    });
    if (error) {
      throw new Error(`Failed while importing PLACED rows: ${error.message}`);
    }
    const res = data as { upserted?: number } | null;
    successRows += res?.upserted ?? placedToSave.length;
  }

  if (cgpaToSave.length > 0) {
    sheetsProcessed.push("CGPA");
    const { data, error } = await supabase.rpc("import_cgpa_rows", {
      p_batch_id: batchId,
      p_semester: cgpaSemester,
      p_rows: cgpaToSave as unknown as Json,
      p_actor_id: actorId,
    });
    if (error) {
      throw new Error(`Failed while importing CGPA rows: ${error.message}`);
    }
    const res = data as { updated?: number } | null;
    successRows += res?.updated ?? 0;
  }

  const errorRows = runtimeErrors.length;
  const totalRows = successRows + errorRows;
  const status: "completed" | "partial" | "failed" =
    successRows === 0 && errorRows > 0
      ? "failed"
      : errorRows > 0
        ? "partial"
        : "completed";

  const { data: batchRow, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      batch_id: batchId,
      file_name: payload.fileName,
      sheets_processed: sheetsProcessed,
      total_rows: totalRows,
      success_rows: successRows,
      error_rows: errorRows,
      status,
      imported_by: actorId,
    })
    .select("id, created_at")
    .single();

  if (batchError || !batchRow) {
    throw new Error("Unable to record import batch history.");
  }

  const sideWrites: PromiseLike<unknown>[] = [
    supabase.from("audit_logs").insert({
      actor_id: actorId,
      action: "excel.import",
      entity_type: "import_batches",
      entity_id: batchRow.id,
      details: {
        file_name: payload.fileName,
        sheets: sheetsProcessed,
        success_rows: successRows,
        error_rows: errorRows,
      },
    }),
  ];

  if (runtimeErrors.length > 0) {
    sideWrites.push(
      supabase.from("import_errors").insert(
        runtimeErrors.map((err) => ({
          import_batch_id: batchRow.id,
          sheet_name: err.sheetName,
          row_number: err.rowNumber,
          identifier: err.identifier,
          error_message: err.errorMessage,
          raw_data: err.rawData as Json,
        }))
      )
    );
  }

  await Promise.all(sideWrites);

  return {
    importBatchId: batchRow.id,
    totalRows,
    successRows,
    errorRows,
    status,
    historyItem: {
      id: batchRow.id,
      fileName: payload.fileName,
      sheetsProcessed,
      totalRows,
      successRows,
      errorRows,
      status,
      createdAt: batchRow.created_at,
      importedByName: actorName ?? null,
    },
  };
}

export async function listImportHistory(batchId: string): Promise<ImportHistoryItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("import_batches")
    .select(
      "id, file_name, sheets_processed, total_rows, success_rows, error_rows, status, created_at, profiles(full_name)"
    )
    .eq("batch_id", batchId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      fileName: row.file_name,
      sheetsProcessed: row.sheets_processed,
      totalRows: row.total_rows,
      successRows: row.success_rows,
      errorRows: row.error_rows,
      status: row.status,
      createdAt: row.created_at,
      importedByName: profile?.full_name ?? null,
    };
  });
}

export async function getImportErrorsForBatch(importBatchId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("import_errors")
    .select("sheet_name, row_number, identifier, error_message, raw_data")
    .eq("import_batch_id", importBatchId)
    .order("sheet_name", { ascending: true })
    .order("row_number", { ascending: true });

  if (error || !data) {
    return [];
  }
  return data;
}
