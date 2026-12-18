"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ExportButton } from "@/components/excel/export-button";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  IMPORTABLE_SHEET_TYPES,
  SHEET_LABELS,
  type ImportableSheetType,
} from "@/lib/excel/sheet-config";
import type { ImportHistoryItem, ImportPreviewResult } from "@/services/import.service";

interface ImportsViewProps {
  initialHistory: ImportHistoryItem[];
  batchYear: number;
  initialMode?: "full" | "single";
  initialSheetType?: ImportableSheetType;
}

const IMPORTABLE_SHEETS: readonly ImportableSheetType[] = IMPORTABLE_SHEET_TYPES;

const MAX_PREVIEW_ERRORS_DISPLAY = 100;
const MAX_CONFLICTS_DISPLAY = 100;

export function ImportsView({
  initialHistory,
  batchYear,
  initialMode = "full",
  initialSheetType = "NON_PLACED",
}: ImportsViewProps) {
  const [history, setHistory] = useState<ImportHistoryItem[]>(initialHistory);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState<"full" | "single">(initialMode);
  const [sheetType, setSheetType] = useState<ImportableSheetType>(initialSheetType);
  const [cgpaSemester, setCgpaSemester] = useState("5");

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [conflictStrategy, setConflictStrategy] = useState<"overwrite" | "keep_existing">(
    "overwrite"
  );
  const [statusResolutions, setStatusResolutions] = useState<
    Record<string, "overwrite" | "keep_existing">
  >({});
  const [lastResult, setLastResult] = useState<{
    importBatchId: string;
    totalRows: number;
    successRows: number;
    errorRows: number;
    status: string;
  } | null>(null);

  const handleFileSelect = (selected: File | null) => {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".xlsx")) {
      toast.error("Only .xlsx files are supported.");
      return;
    }
    setFile(selected);
    setPreview(null);
    setLastResult(null);
  };

  const handlePreview = async () => {
    if (!file) {
      toast.error("Please choose an .xlsx workbook first.");
      return;
    }

    setIsPreviewing(true);
    setLastResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", mode);
      if (mode === "single") {
        formData.append("sheetType", sheetType);
      }
      formData.append("cgpaSemester", cgpaSemester);

      const response = await fetch("/api/imports/preview", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error ?? "Preview failed.");
        return;
      }

      setPreview(data as ImportPreviewResult);
      setStatusResolutions({});
      toast.success("Workbook parsed. Review the preview before confirming.");
    } catch {
      toast.error("Network error while previewing workbook.");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setIsConfirming(true);
    try {
      const response = await fetch("/api/imports/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: preview.fileName,
          cgpaSemester: preview.cgpaSemester,
          conflictStrategy,
          statusResolutions,
          parsedData: preview.parsedData,
          errors: preview.errors,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error ?? "Import confirmation failed.");
        return;
      }

      setLastResult(data);
      setPreview(null);
      setFile(null);
      toast.success(`Imported ${data.successRows} rows successfully.`);

      if (data.historyItem) {
        setHistory((prev) => [data.historyItem as ImportHistoryItem, ...prev]);
      } else {
        const histRes = await fetch("/api/imports/history");
        if (histRes.ok) {
          const histData = await histRes.json();
          setHistory(histData.history ?? []);
        }
      }
    } catch {
      toast.error("Network error while confirming import.");
    } finally {
      setIsConfirming(false);
    }
  };

  const totalConflictsCount = preview
    ? preview.conflicts.statusConflicts.length +
      preview.conflicts.duplicateRegisterNos.length +
      preview.conflicts.unmatchedStudents.length +
      preview.conflicts.unknownCompanies.length
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Excel Import / Export"
        description={`Upload placement workbooks (.xlsx) for Batch ${batchYear} with preview validation before saving.`}
        actions={
          <>
            <ExportButton sheet="template" label="Blank Import Template" />
            <ExportButton
              sheet="full"
              label="Export Full Workbook"
              variant="default"
            />
          </>
        }
      />

      <Tabs defaultValue="import" className="space-y-6">
        <TabsList>
          <TabsTrigger value="import">Import Workbook</TabsTrigger>
          <TabsTrigger value="history">Import History ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="import" className="space-y-6">
          <Card className="rounded-xl border shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Upload Excel File (.xlsx)</CardTitle>
              <CardDescription>
                Supported sheets: {IMPORTABLE_SHEETS.map((st) => SHEET_LABELS[st]).join(", ")}.
                STATUS and STATISTICS are calculated automatically and skipped.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  handleFileSelect(dropped);
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border bg-muted/20 hover:bg-muted/30"
                }`}
              >
                <UploadCloud className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium">
                  {file ? file.name : "Drag & drop your .xlsx workbook here"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Maximum file size: 5 MB • .xlsx format only
                </p>
                <div className="mt-4">
                  <Label htmlFor="excel-file-input" className="sr-only">
                    Choose .xlsx file
                  </Label>
                  <Input
                    id="excel-file-input"
                    type="file"
                    accept=".xlsx"
                    className="max-w-xs cursor-pointer"
                    onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="import-mode">Import Mode</Label>
                  <Select
                    value={mode}
                    onValueChange={(v) => setMode((v as "full" | "single") ?? "full")}
                  >
                    <SelectTrigger id="import-mode" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full">Full workbook (all supported sheets)</SelectItem>
                      <SelectItem value="single">Single sheet</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {mode === "single" && (
                  <div className="space-y-2">
                    <Label htmlFor="single-sheet-type">Target Sheet</Label>
                    <Select
                      value={sheetType}
                      onValueChange={(v) => setSheetType((v as ImportableSheetType) ?? "NON_PLACED")}
                    >
                      <SelectTrigger id="single-sheet-type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {IMPORTABLE_SHEETS.map((st) => (
                          <SelectItem key={st} value={st}>
                            {SHEET_LABELS[st]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="cgpa-semester">CGPA Sheet Semester</Label>
                  <Select
                    value={cgpaSemester}
                    onValueChange={(v) => setCgpaSemester(v ?? "5")}
                  >
                    <SelectTrigger id="cgpa-semester" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <SelectItem key={sem} value={String(sem)}>
                          Semester {sem}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() => void handlePreview()}
                  disabled={!file || isPreviewing}
                >
                  {isPreviewing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Parsing & Validating...
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="mr-2 h-4 w-4" aria-hidden="true" />
                      Preview Import
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {lastResult && (
            <Card className="rounded-xl border border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30">
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  <div>
                    <CardTitle className="text-base">Import Completed ({lastResult.status})</CardTitle>
                    <CardDescription>
                      {lastResult.successRows} rows saved, {lastResult.errorRows} rows failed
                      validation.
                    </CardDescription>
                  </div>
                </div>
                {lastResult.errorRows > 0 && (
                  <a
                    href={`/api/imports/errors/${lastResult.importBatchId}`}
                    className="inline-flex items-center rounded-lg border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
                  >
                    <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                    Download Error Report (.xlsx)
                  </a>
                )}
              </CardHeader>
            </Card>
          )}

          {preview && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold">
                    Preview: {preview.fileName}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Nothing has been saved yet. Review summaries, errors, and conflicts before confirming.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPreview(null)}
                    disabled={isConfirming}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void handleConfirm()}
                    disabled={isConfirming || preview.sheetSummaries.length === 0}
                  >
                    {isConfirming && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    Confirm & Save Import
                  </Button>
                </div>
              </div>

              {(preview.skippedCalculatedSheets.length > 0 ||
                preview.ignoredSheets.length > 0) && (
                <div className="rounded-xl border bg-muted/40 px-4 py-3 text-xs text-muted-foreground space-y-1">
                  {preview.skippedCalculatedSheets.length > 0 && (
                    <p>
                      Skipped calculated sheets:{" "}
                      <strong>{preview.skippedCalculatedSheets.join(", ")}</strong>
                    </p>
                  )}
                  {preview.ignoredSheets.length > 0 && (
                    <p>
                      Ignored unsupported sheets:{" "}
                      <strong>{preview.ignoredSheets.join(", ")}</strong>
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {preview.sheetSummaries.map((s) => (
                  <Card key={s.sheetName} className="rounded-xl border shadow-xs">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">
                        {SHEET_LABELS[s.sheetType]}
                      </CardTitle>
                      <CardDescription className="text-xs">Sheet: {s.sheetName}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between text-sm">
                      <span>{s.totalRows} rows</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-emerald-700">
                          {s.validCount} valid
                        </Badge>
                        {s.errorCount > 0 && (
                          <Badge variant="destructive">{s.errorCount} errors</Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {totalConflictsCount > 0 && (
                <Card className="rounded-xl border border-amber-300 dark:border-amber-800">
                  <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
                      <div>
                        <CardTitle className="text-base">
                          Conflicts & Notices ({totalConflictsCount})
                        </CardTitle>
                        <CardDescription>
                          Choose how to resolve status conflicts before confirming.
                        </CardDescription>
                      </div>
                    </div>
                    <Select
                      value={conflictStrategy}
                      onValueChange={(v) =>
                        setConflictStrategy((v as "overwrite" | "keep_existing") ?? "overwrite")
                      }
                    >
                      <SelectTrigger className="w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="overwrite">Default: Overwrite with incoming</SelectItem>
                        <SelectItem value="keep_existing">Default: Keep existing status</SelectItem>
                      </SelectContent>
                    </Select>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    {preview.conflicts.statusConflicts.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-medium">
                          Status Conflicts ({preview.conflicts.statusConflicts.length})
                        </h4>
                        <div className="overflow-x-auto rounded-lg border">
                          <Table>
                            <TableHeader className="bg-muted/50">
                              <TableRow>
                                <TableHead>Register No</TableHead>
                                <TableHead>Student</TableHead>
                                <TableHead>Conflict</TableHead>
                                <TableHead className="text-right">Resolution</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {preview.conflicts.statusConflicts.slice(0, MAX_CONFLICTS_DISPLAY).map((c) => (
                                <TableRow key={`${c.registerNo}-${c.sourceSheet}`}>
                                  <TableCell className="font-mono text-xs">{c.registerNo}</TableCell>
                                  <TableCell>{c.studentName}</TableCell>
                                  <TableCell className="text-xs text-muted-foreground">
                                    {c.reason}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <Select
                                      value={statusResolutions[c.registerNo] ?? conflictStrategy}
                                      onValueChange={(v) =>
                                        setStatusResolutions((prev) => ({
                                          ...prev,
                                          [c.registerNo]: v as "overwrite" | "keep_existing",
                                        }))
                                      }
                                    >
                                      <SelectTrigger className="ml-auto h-8 w-44">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="overwrite">Use incoming</SelectItem>
                                        <SelectItem value="keep_existing">Keep existing</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {preview.conflicts.duplicateRegisterNos.length > 0 && (
                      <div className="space-y-1">
                        <h4 className="font-medium text-destructive">
                          Duplicate Register Numbers ({preview.conflicts.duplicateRegisterNos.length})
                        </h4>
                        <ul className="list-disc pl-5 text-xs text-muted-foreground">
                          {preview.conflicts.duplicateRegisterNos.map((d) => (
                            <li key={`${d.sheetName}-${d.registerNo}`}>
                              {d.registerNo} in {d.sheetName} (rows {d.rowNumbers.join(", ")})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {preview.conflicts.unmatchedStudents.length > 0 && (
                      <div className="space-y-1">
                        <h4 className="font-medium text-amber-700 dark:text-amber-400">
                          Unmatched Students ({preview.conflicts.unmatchedStudents.length})
                        </h4>
                        <ul className="list-disc pl-5 text-xs text-muted-foreground">
                          {preview.conflicts.unmatchedStudents.slice(0, 15).map((u) => (
                            <li key={`${u.rowNumber}-${u.rollNo}`}>
                              {u.sheetName} row {u.rowNumber}: {u.rollNo}
                              {u.studentName ? ` (${u.studentName})` : ""} — not found in batch
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {preview.conflicts.unknownCompanies.length > 0 && (
                      <div className="space-y-1">
                        <h4 className="font-medium">
                          New Companies to be Created ({preview.conflicts.unknownCompanies.length})
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          {preview.conflicts.unknownCompanies.join(", ")}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {preview.errors.length > 0 && (
                <Card className="rounded-xl border border-destructive/40">
                  <CardHeader>
                    <div className="flex items-center gap-2 text-destructive">
                      <XCircle className="h-5 w-5" aria-hidden="true" />
                      <CardTitle className="text-base">
                        Row-Level Validation Errors ({preview.errors.length})
                      </CardTitle>
                    </div>
                    <CardDescription>
                      These rows will be skipped and recorded in the downloadable error report.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader className="bg-muted/60">
                          <TableRow>
                            <TableHead>Sheet</TableHead>
                            <TableHead className="text-right">Row #</TableHead>
                            <TableHead>Identifier</TableHead>
                            <TableHead>Error Message</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {preview.errors.slice(0, MAX_PREVIEW_ERRORS_DISPLAY).map((err, idx) => (
                            <TableRow key={`${err.sheetName}-${err.rowNumber}-${idx}`}>
                              <TableCell className="font-medium">{err.sheetName}</TableCell>
                              <TableCell className="text-right tabular-nums">
                                {err.rowNumber}
                              </TableCell>
                              <TableCell className="font-mono text-xs">{err.identifier}</TableCell>
                              <TableCell className="text-destructive text-xs">
                                {err.errorMessage}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          <Card className="rounded-xl border shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Past Excel Imports</CardTitle>
              <CardDescription>
                Audit trail of confirmed workbook imports and downloadable error reports.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No imports have been run yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader className="bg-muted/60">
                      <TableRow>
                        <TableHead>File Name</TableHead>
                        <TableHead>Sheets</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Saved</TableHead>
                        <TableHead className="text-right">Errors</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Imported By</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Report</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {history.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.fileName}</TableCell>
                          <TableCell className="text-xs">
                            {item.sheetsProcessed.join(", ") || "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {item.totalRows}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-emerald-700">
                            {item.successRows}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-destructive">
                            {item.errorRows}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize">
                              {item.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{item.importedByName ?? "—"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {format(new Date(item.createdAt), "dd MMM yyyy, HH:mm")}
                          </TableCell>
                          <TableCell className="text-right">
                            {item.errorRows > 0 ? (
                              <a
                                href={`/api/imports/errors/${item.id}`}
                                className="inline-flex items-center text-xs font-medium text-primary hover:underline"
                              >
                                <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                Errors
                              </a>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
