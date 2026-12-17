import "server-only";

import ExcelJS from "exceljs";
import { sanitizeExcelRow } from "@/lib/security/sanitize";
import type { DomainMatchMode, PlacementStatus, Section } from "@/constants";
import { createClient } from "@/lib/supabase/server";
import { listStudentsWithDomains, type StudentDomainRow } from "@/services/domain.service";

export interface DriveReportContactOptions {
  officialEmail: boolean;
  personalEmail: boolean;
  mobileNo: boolean;
}

export interface DriveReportRequest {
  driveId: string;
  batchId: string;
  batchYear: number;
  domainIds: string[];
  matchMode: DomainMatchMode;
  section?: Section | "ALL";
  minCgpa?: number;
  maxArrears?: number;
  skills?: string[];
  statuses?: PlacementStatus[];
  selectedStudentIds?: string[];
  includeContacts: DriveReportContactOptions;
}

export interface DriveReportPreviewData {
  driveTitle: string;
  companyName: string;
  jobRole: string;
  packageDisplay: string;
  requiredDomainNames: string[];
  matchMode: DomainMatchMode;
  eligibilitySummary: string;
  generatedDate: string;
  students: StudentDomainRow[];
  domainSummary: Array<{
    domainName: string;
    matchingCount: number;
    selectedCount: number;
  }>;
}

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF111317" },
};

const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFFFFFF" },
  size: 10,
  name: "Calibri",
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE2E8F0" } },
  left: { style: "thin", color: { argb: "FFE2E8F0" } },
  bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
  right: { style: "thin", color: { argb: "FFE2E8F0" } },
};

function styleHeaderRow(
  sheet: ExcelJS.Worksheet,
  rowNumber: number,
  headers: string[],
  widths: number[]
) {
  const row = sheet.getRow(rowNumber);
  headers.forEach((h, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = h;
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.border = THIN_BORDER;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getColumn(idx + 1).width = widths[idx] ?? 18;
  });
  row.height = 24;
  sheet.views = [{ state: "frozen", ySplit: rowNumber }];
  sheet.autoFilter = {
    from: { row: rowNumber, column: 1 },
    to: { row: rowNumber, column: headers.length },
  };
}

export async function buildDriveReportPreview(
  req: DriveReportRequest
): Promise<DriveReportPreviewData | null> {
  const supabase = await createClient();

  const [driveRes, selectedAppsRes, matchingStudents] = await Promise.all([
    supabase
      .from("recruitment_drives")
      .select(
        `
        id,
        title,
        job_role,
        package_amount,
        package_unit,
        package_raw,
        companies ( name ),
        drive_required_domains (
          domains ( id, name )
        )
      `
      )
      .eq("id", req.driveId)
      .maybeSingle(),
    supabase
      .from("drive_applications")
      .select("student_id")
      .eq("drive_id", req.driveId)
      .eq("current_result", "FINALLY_SELECTED"),
    listStudentsWithDomains(req.batchId, {
      domainIds: req.domainIds,
      matchMode: req.matchMode,
      section: req.section,
      minCgpa: req.minCgpa,
      maxArrears: req.maxArrears,
      skills: req.skills,
      statuses: req.statuses,
    }),
  ]);

  const drive = driveRes.data;
  if (driveRes.error || !drive) return null;

  const company = Array.isArray(drive.companies) ? drive.companies[0] : drive.companies;
  const reqDomainsRaw = Array.isArray(drive.drive_required_domains)
    ? drive.drive_required_domains
    : [];
  const requiredDomains: Array<{ id: string; name: string }> = [];
  for (const link of reqDomainsRaw) {
    const dom = Array.isArray(link.domains) ? link.domains[0] : link.domains;
    if (dom) requiredDomains.push({ id: dom.id, name: dom.name });
  }
  requiredDomains.sort((a, b) => a.name.localeCompare(b.name));

  const selectedSet =
    req.selectedStudentIds && req.selectedStudentIds.length > 0
      ? new Set(req.selectedStudentIds)
      : null;

  const studentsToExport = selectedSet
    ? matchingStudents.filter((s) => selectedSet.has(s.id))
    : matchingStudents;

  const selectedInDriveIds = new Set(
    (selectedAppsRes.data ?? []).map((a) => a.student_id)
  );

  const domainMap = new Map<string, { matchingCount: number; selectedCount: number }>();
  for (const d of requiredDomains) {
    domainMap.set(d.name, { matchingCount: 0, selectedCount: 0 });
  }

  for (const st of studentsToExport) {
    for (const dom of st.domains) {
      if (domainMap.size === 0 || domainMap.has(dom.name)) {
        const entry = domainMap.get(dom.name) ?? { matchingCount: 0, selectedCount: 0 };
        entry.matchingCount += 1;
        if (selectedInDriveIds.has(st.id)) {
          entry.selectedCount += 1;
        }
        domainMap.set(dom.name, entry);
      }
    }
  }

  const pkgDisplay =
    drive.package_amount !== null
      ? `${drive.package_amount} ${drive.package_unit}`
      : drive.package_raw ?? "—";

  const criteriaParts: string[] = [];
  if (req.minCgpa !== undefined) criteriaParts.push(`Min CGPA >= ${req.minCgpa}`);
  if (req.maxArrears !== undefined) criteriaParts.push(`Max Arrears <= ${req.maxArrears}`);
  if (req.section && req.section !== "ALL") criteriaParts.push(`Section ${req.section}`);
  if (req.statuses && req.statuses.length > 0) {
    criteriaParts.push(`Status: ${req.statuses.join(", ")}`);
  }

  return {
    driveTitle: drive.title,
    companyName: company?.name ?? "Unknown Company",
    jobRole: drive.job_role,
    packageDisplay: pkgDisplay,
    requiredDomainNames: requiredDomains.map((d) => d.name),
    matchMode: req.matchMode,
    eligibilitySummary: criteriaParts.length > 0 ? criteriaParts.join(" | ") : "All matching criteria",
    generatedDate: new Date().toISOString().slice(0, 10),
    students: studentsToExport,
    domainSummary: Array.from(domainMap.entries()).map(([domainName, counts]) => ({
      domainName,
      ...counts,
    })),
  };
}

export async function generateDriveReportWorkbook(
  req: DriveReportRequest
): Promise<{ buffer: Buffer; fileName: string } | null> {
  const preview = await buildDriveReportPreview(req);
  if (!preview) return null;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CSE Placement Portal — SECE";
  workbook.created = new Date();

  // Sheet 1: STUDENT PROFILES
  const sheet1 = workbook.addWorksheet("STUDENT PROFILES");
  const baseHeaders = [
    "S.No",
    "Register Number",
    "Roll Number",
    "Student Name",
    "Section",
    "CGPA",
    "10th Percentage",
    "12th Percentage",
    "Diploma Percentage",
    "Arrear History",
    "Standing Arrears",
    "Domains",
    "Skills",
  ];
  const baseWidths = [8, 16, 13, 24, 10, 10, 15, 15, 16, 14, 15, 32, 28];

  const hasAnyContact =
    req.includeContacts.officialEmail ||
    req.includeContacts.personalEmail ||
    req.includeContacts.mobileNo;

  if (hasAnyContact) {
    baseHeaders.push("Approved Contact Details");
    baseWidths.push(36);
  }

  styleHeaderRow(sheet1, 1, baseHeaders, baseWidths);

  preview.students.forEach((st, idx) => {
    const rowValues: Array<string | number | null> = [
      idx + 1,
      st.registerNo,
      st.rollNo ?? "—",
      st.name,
      st.section,
      st.cgpa ?? "—",
      st.tenthPercent ?? "—",
      st.twelfthPercent ?? "—",
      st.diplomaPercent ?? "—",
      st.historyOfArrear,
      st.standingArrears,
      st.domains.map((d) => d.name).join(", ") || "—",
      st.skills.join(", ") || "—",
    ];

    if (hasAnyContact) {
      const contactParts: string[] = [];
      if (req.includeContacts.officialEmail && st.officialEmail) {
        contactParts.push(`Official: ${st.officialEmail}`);
      }
      if (req.includeContacts.personalEmail && st.personalEmail) {
        contactParts.push(`Personal: ${st.personalEmail}`);
      }
      if (req.includeContacts.mobileNo && st.mobileNo) {
        contactParts.push(`Mobile: ${st.mobileNo}`);
      }
      rowValues.push(contactParts.join(" | ") || "—");
    }

    const row = sheet1.addRow(sanitizeExcelRow(rowValues));
    row.eachCell((cell) => {
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: "middle", wrapText: true };
    });
  });

  // Sheet 2: DOMAIN SUMMARY
  const sheet2 = workbook.addWorksheet("DOMAIN SUMMARY");
  styleHeaderRow(
    sheet2,
    1,
    ["Domain Name", "Number of Matching Students", "Number of Selected Students"],
    [34, 28, 28]
  );

  preview.domainSummary.forEach((d) => {
    const row = sheet2.addRow(sanitizeExcelRow([d.domainName, d.matchingCount, d.selectedCount]));
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.alignment = {
        horizontal: colNumber === 1 ? "left" : "center",
        vertical: "middle",
      };
    });
  });

  // Sheet 3: COMPANY DRIVE DETAILS
  const sheet3 = workbook.addWorksheet("COMPANY DRIVE DETAILS");
  styleHeaderRow(sheet3, 1, ["Field", "Value"], [30, 56]);

  const detailsRows: Array<[string, string]> = [
    ["Company Name", preview.companyName],
    ["Drive Title", preview.driveTitle],
    ["Job Role", preview.jobRole],
    ["Package", preview.packageDisplay],
    ["Required Domains", preview.requiredDomainNames.join(", ") || "All / Any"],
    ["Domain Matching Mode (ANY/ALL)", preview.matchMode],
    ["Eligibility Criteria", preview.eligibilitySummary],
    ["Report Generated Date", preview.generatedDate],
  ];

  detailsRows.forEach(([k, v]) => {
    const row = sheet3.addRow(sanitizeExcelRow([k, v]));
    row.getCell(1).font = { bold: true };
    row.eachCell((cell) => {
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: "middle", wrapText: true };
    });
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  const safeName = preview.companyName.replace(/[^a-zA-Z0-9_-]+/g, "_");
  return {
    buffer: Buffer.from(arrayBuffer),
    fileName: `${safeName}_Domain_Report_${preview.generatedDate}.xlsx`,
  };
}
