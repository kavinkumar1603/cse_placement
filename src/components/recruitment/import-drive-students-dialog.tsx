"use client";

import { useRef, useState, useTransition } from "react";
import { Download, FileSpreadsheet, Upload, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { importDriveStudentsAction } from "@/app/(dashboard)/recruitment/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  buildDriveStudentsTemplateBuffer,
  parseDriveStudentsWorkbook,
  toDriveImportRows,
  type DriveStudentsParseResult,
} from "@/lib/excel/parsers/drive-students.parser";

interface ImportDriveStudentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driveId: string;
  companyName: string;
  driveTitle: string;
  onImported?: () => void;
}

const MANDATORY_COLUMNS = [
  "ROLL NO",
  "NAME",
  "DEPT",
  "COLLEGE DOMAIN MAIL ID",
  "PERSONAL MAIL ID",
];
const OPTIONAL_COLUMNS = [
  "GENDER",
  "DOB",
  "10TH %",
  "12TH %",
  "DIPLOMA %",
  "CGPA",
  "MOBILE NO",
  "RESUME DRIVE LINK",
  "Register No",
  "Sec",
  "Current Round",
  "Current Result",
  "Remarks",
];

export function ImportDriveStudentsDialog({
  open,
  onOpenChange,
  driveId,
  companyName,
  driveTitle,
  onImported,
}: ImportDriveStudentsDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [parseResult, setParseResult] = useState<DriveStudentsParseResult | null>(null);
  const [isImporting, startImport] = useTransition();

  const resetState = () => {
    setFileName("");
    setParseResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetState();
    }
    onOpenChange(nextOpen);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseDriveStudentsWorkbook(buffer);
      setFileName(file.name);
      setParseResult(parsed);

      if (parsed.rows.length === 0 && parsed.errors.length > 0) {
        toast.error(parsed.errors[0].message);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to read Excel file.");
    }
  };

  const handleDownloadTemplate = () => {
    const buffer = buildDriveStudentsTemplateBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "drive-students-template.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    if (!parseResult || parseResult.rows.length === 0) {
      toast.error("No valid student rows to import.");
      return;
    }

    startImport(async () => {
      const res = await importDriveStudentsAction({
        driveId,
        rows: toDriveImportRows(parseResult.rows),
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to import students.");
        return;
      }

      const { addedCount, skippedCount, createdStudentsCount, rowErrors } = res.data;
      const parts = [`Added ${addedCount} student(s) to ${companyName}`];
      if (createdStudentsCount > 0) {
        parts.push(`created ${createdStudentsCount} new student record(s)`);
      }
      if (skippedCount > 0) {
        parts.push(`skipped ${skippedCount} already in drive`);
      }
      toast.success(`${parts.join(", ")}.`);

      if (rowErrors.length > 0) {
        toast.warning(`${rowErrors.length} row(s) had warnings. Check details if needed.`);
      }

      handleOpenChange(false);
      onImported?.();
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-4xl overflow-x-hidden overflow-y-auto rounded-2xl p-6 sm:max-w-4xl">
        <DialogHeader className="min-w-0 space-y-1">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-[#7367f0]" aria-hidden="true" />
            Import Students from Excel
          </DialogTitle>
          <DialogDescription className="break-words">
            Upload an Excel file (.xlsx, .xls, .csv) to add students directly into{" "}
            <span className="font-semibold text-foreground">{companyName}</span> ({driveTitle}).
            Extra columns are automatically ignored; only the required columns are imported.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4 py-1">
          <div className="min-w-0 space-y-2 rounded-xl border border-border/80 bg-[#f8f9fc] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Mandatory & Optional Columns
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="h-7 rounded-lg bg-white text-xs"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Download Template
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-foreground">Mandatory:</span>
              {MANDATORY_COLUMNS.map((col) => (
                <Badge
                  key={col}
                  variant="secondary"
                  className="border-[#7367f0]/30 bg-[#7367f0]/10 text-[11px] font-semibold text-[#7367f0]"
                >
                  {col} *
                </Badge>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted-foreground">Optional:</span>
              {OPTIONAL_COLUMNS.map((col) => (
                <Badge key={col} variant="secondary" className="bg-white text-[11px] font-medium">
                  {col}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-white p-6 text-center">
            <Upload className="h-7 w-7 text-[#7367f0]" aria-hidden="true" />
            <p className="mt-2 max-w-full truncate text-sm font-semibold" title={fileName || undefined}>
              {fileName ? fileName : "Choose an Excel or CSV file"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              New students (not yet in the portal) will be created automatically and added to this drive.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="mt-3 block w-full max-w-xs cursor-pointer text-xs text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#7367f0]/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#7367f0] hover:file:bg-[#7367f0]/20"
            />
          </div>

          {parseResult && (
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  {parseResult.rows.length} valid row(s)
                </Badge>
                {parseResult.ignoredColumns.length > 0 && (
                  <Badge variant="outline" className="text-muted-foreground">
                    Ignored {parseResult.ignoredColumns.length} extra column(s):{" "}
                    {parseResult.ignoredColumns.slice(0, 5).join(", ")}
                    {parseResult.ignoredColumns.length > 5 ? "..." : ""}
                  </Badge>
                )}
                {parseResult.errors.length > 0 && (
                  <Badge className="bg-rose-50 text-rose-700 hover:bg-rose-50">
                    <AlertCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {parseResult.errors.length} row error(s)
                  </Badge>
                )}
              </div>

              {parseResult.errors.length > 0 && (
                <div className="max-h-28 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-800">
                  {parseResult.errors.map((err, i) => (
                    <div key={`${err.excelRowNumber}-${i}`}>
                      Row {err.excelRowNumber}: {err.message}
                    </div>
                  ))}
                </div>
              )}

              {parseResult.rows.length > 0 && (
                <div className="max-h-64 w-full max-w-full overflow-x-auto overflow-y-auto rounded-xl border border-border">
                  <Table>
                    <TableHeader className="bg-[#f8f9fc]">
                      <TableRow>
                        <TableHead className="text-xs">Roll No</TableHead>
                        <TableHead className="text-xs">Name</TableHead>
                        <TableHead className="text-xs">Dept</TableHead>
                        <TableHead className="text-xs">Gender</TableHead>
                        <TableHead className="text-xs">DOB</TableHead>
                        <TableHead className="text-right text-xs">10th %</TableHead>
                        <TableHead className="text-right text-xs">12th %</TableHead>
                        <TableHead className="text-right text-xs">Diploma %</TableHead>
                        <TableHead className="text-right text-xs">CGPA</TableHead>
                        <TableHead className="text-xs">College Mail</TableHead>
                        <TableHead className="text-xs">Personal Mail</TableHead>
                        <TableHead className="text-xs">Mobile</TableHead>
                        <TableHead className="text-xs">Resume</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parseResult.rows.slice(0, 50).map((row) => (
                        <TableRow key={`${row.excelRowNumber}-${row.rollNo}`}>
                          <TableCell className="font-mono text-xs">{row.rollNo}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs font-medium">
                            {row.studentName}
                          </TableCell>
                          <TableCell className="text-xs">{row.dept}</TableCell>
                          <TableCell className="text-xs">{row.gender ?? "Master DB"}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs tabular-nums">
                            {row.dob ?? "Master DB"}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {row.tenthPercent !== null ? row.tenthPercent : "—"}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {row.twelfthPercent !== null ? row.twelfthPercent : "—"}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {row.diplomaPercent !== null ? row.diplomaPercent : "—"}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {row.cgpa !== null ? row.cgpa.toFixed(2) : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {row.collegeMail}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {row.personalMail}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {row.mobileNo ?? "—"}
                          </TableCell>
                          <TableCell className="max-w-28 truncate text-xs text-muted-foreground">
                            {row.resumeLink ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {parseResult.rows.length > 50 && (
                    <div className="border-t bg-[#f8f9fc] px-3 py-1.5 text-center text-[11px] text-muted-foreground">
                      Showing first 50 of {parseResult.rows.length} rows
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            className="rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isImporting || !parseResult || parseResult.rows.length === 0}
            onClick={handleImport}
            className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
          >
            {isImporting
              ? "Importing..."
              : `Import ${parseResult?.rows.length ?? 0} Student(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
