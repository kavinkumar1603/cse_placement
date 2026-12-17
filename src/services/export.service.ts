import "server-only";

import ExcelJS from "exceljs";
import { sanitizeExcelCell } from "@/lib/security/sanitize";
import {
  ROUND_RESULT_META,
  STATUS_META,
  type DomainMatchMode,
  type PlacementStatus,
  type RoundResult,
  type Section,
} from "@/constants";
import { listAcademicRecords, type CgpaStudentRow } from "@/services/academic.service";
import { listCompanyStatistics, type CompanyStatisticsResult } from "@/services/company.service";
import {
  getDashboardSummary,
  type PlacementPercentageData,
  type SectionSummaryResult,
} from "@/services/dashboard.service";
import { listDomains, listStudentsWithDomains } from "@/services/domain.service";
import { listPlacedStudentsWithOffers, type PlacedStudentRow } from "@/services/placement.service";
import { listCompanyRoundSheet } from "@/services/recruitment.service";
import { listStudents, type StudentListItem } from "@/services/student.service";

export type ExportSheetKind =
  | "status"
  | "statistics"
  | "placed"
  | "non-placed"
  | "not-interested"
  | "cgpa"
  | "domains" 
  | "company-round-sheet"
  | "master-data"
  | "full"
  | "template";

export interface ExportFilters {
  section?: Section | "ALL";
  status?: PlacementStatus | "ALL";
  company?: string;
  result?: RoundResult | "ALL";
  minCgpa?: number;
  maxCgpa?: number;
  arrearStatus?: string;
  semester?: number;
  domainIds?: string[];
  matchMode?: DomainMatchMode;
  search?: string;
}

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF162B4D" },
};

const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFFFFFF" },
  size: 10,
  name: "Calibri",
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE2E8F0" },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

function addTitleBlock(
  sheet: ExcelJS.Worksheet,
  batchYear: number,
  subtitle: string,
  colCount: number
) {
  const lastCol = Math.max(1, colCount);
  sheet.mergeCells(1, 1, 1, lastCol);
  const r1 = sheet.getCell(1, 1);
  r1.value = "SRI ESHWAR COLLEGE OF ENGINEERING, COIMBATORE";
  r1.font = { bold: true, size: 13, color: { argb: "FF162B4D" } };
  r1.alignment = { horizontal: "center", vertical: "middle" };

  sheet.mergeCells(2, 1, 2, lastCol);
  const r2 = sheet.getCell(2, 1);
  r2.value = `DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING — BATCH ${batchYear}`;
  r2.font = { bold: true, size: 11, color: { argb: "FF334155" } };
  r2.alignment = { horizontal: "center", vertical: "middle" };

  sheet.mergeCells(3, 1, 3, lastCol);
  const r3 = sheet.getCell(3, 1);
  r3.value = subtitle;
  r3.font = { italic: true, size: 10, color: { argb: "FF475569" } };
  r3.alignment = { horizontal: "center", vertical: "middle" };
}

function styleHeaderRow(
  sheet: ExcelJS.Worksheet,
  headerRowNum: number,
  headers: string[],
  widths: number[]
) {
  const row = sheet.getRow(headerRowNum);
  headers.forEach((h, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = h;
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.border = THIN_BORDER;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getColumn(idx + 1).width = widths[idx] ?? 16;
  });
  row.height = 24;
  sheet.views = [{ state: "frozen", ySplit: headerRowNum }];
}

function applyRowBorders(row: ExcelJS.Row, colCount: number) {
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    if (typeof cell.value === "string") {
      cell.value = sanitizeExcelCell(cell.value);
    }
    cell.border = THIN_BORDER;
  }
}

async function addStatusSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  prefetched?: { summary: SectionSummaryResult; percentage: PlacementPercentageData }
) {
  const sheet = workbook.addWorksheet("STATUS");
  const headers = [
    "Section",
    "Placed",
    "Non Placed",
    "Interested",
    "Not Interested",
    "Total Strength",
  ];
  const widths = [16, 14, 14, 14, 16, 16];

  addTitleBlock(sheet, batchYear, "PLACEMENT STATUS SUMMARY", headers.length);
  styleHeaderRow(sheet, 6, headers, widths);

  const { summary, percentage } = prefetched
    ? prefetched
    : await getDashboardSummary(batchId).then((res) => ({
      summary: res.summary,
      percentage: res.percentageData,
    }));

  summary.rows.forEach((r, idx) => {
    const row = sheet.getRow(7 + idx);
    row.values = [
      r.section,
      r.placed,
      r.nonPlaced,
      r.interested,
      r.notInterested,
      r.totalStrength,
    ];
    applyRowBorders(row, headers.length);
  });

  const totalRow = sheet.getRow(11);
  totalRow.values = [
    "Total",
    summary.totals.placed,
    summary.totals.nonPlaced,
    summary.totals.interested,
    summary.totals.notInterested,
    summary.totals.totalStrength,
  ];
  totalRow.font = { bold: true };
  for (let c = 1; c <= headers.length; c++) {
    totalRow.getCell(c).fill = TOTAL_FILL;
    totalRow.getCell(c).border = THIN_BORDER;
  }

  // Safe Percentage row with zero #DIV/0! risk
  const pctRow = sheet.getRow(13);
  pctRow.getCell(1).value = "Percentage";
  pctRow.getCell(1).font = { bold: true };
  pctRow.getCell(2).value = {
    formula: "IF(F11=0,0,ROUND(B11/F11*100,2))",
    result: percentage.percentage,
  };
  pctRow.getCell(2).numFmt = '0.00"%"';
  pctRow.getCell(2).font = { bold: true };
}

async function addStatisticsSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  filters: ExportFilters,
  prefetched?: CompanyStatisticsResult
) {
  const sheet = workbook.addWorksheet("STATISTICS");
  const headers = ["S No", "Name of the Company", "Total Offers"];
  const widths = [10, 38, 16];
  styleHeaderRow(sheet, 1, headers, widths);

  const { companies } = prefetched ?? (await listCompanyStatistics(batchId));
  const filtered = filters.company
    ? companies.filter((c) =>
      c.companyName.toLowerCase().includes(filters.company!.toLowerCase())
    )
    : companies;

  filtered.forEach((c, idx) => {
    const row = sheet.getRow(2 + idx);
    row.values = [idx + 1, c.companyName, c.totalOffers];
    applyRowBorders(row, headers.length);
  });

  const totalRow = sheet.getRow(2 + filtered.length);
  const sumOffers = filtered.reduce((acc, c) => acc + c.totalOffers, 0);
  totalRow.values = ["", "Total Offers", sumOffers];
  totalRow.font = { bold: true };
  for (let c = 1; c <= headers.length; c++) {
    totalRow.getCell(c).fill = TOTAL_FILL;
    totalRow.getCell(c).border = THIN_BORDER;
  }
}

async function addPlacedSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  filters: ExportFilters,
  templateOnly = false,
  prefetched?: PlacedStudentRow[]
) {
  const sheet = workbook.addWorksheet("PLACED");
  const headers = [
    "S.No",
    "Roll No",
    "Register No",
    "Student Name",
    "Category",
    "Section",
    "Mobile Number",
    "Company Name",
    "Internship duration",
    "Starting on",
    "Ending date",
    "Package",
  ];
  const widths = [8, 16, 18, 26, 12, 10, 16, 26, 20, 14, 14, 14];

  addTitleBlock(sheet, batchYear, "PLACED STUDENTS & OFFERS", headers.length);
  styleHeaderRow(sheet, 5, headers, widths);

  if (templateOnly) return;

  let students = prefetched ?? (await listPlacedStudentsWithOffers(batchId));
  if (filters.section && filters.section !== "ALL") {
    students = students.filter((s) => s.section === filters.section);
  }

  let rowIdx = 6;
  let sNo = 1;
  for (const s of students) {
    for (const offer of s.offers) {
      if (
        filters.company &&
        !offer.companyName.toLowerCase().includes(filters.company.toLowerCase())
      ) {
        continue;
      }
      const pkgText =
        offer.packageRaw ??
        (offer.packageAmount !== null ? `${offer.packageAmount} ${offer.packageUnit}` : "");
      const row = sheet.getRow(rowIdx++);
      row.values = [
        sNo++,
        s.rollNo ?? "",
        s.registerNo,
        s.name,
        s.category ?? "",
        s.section,
        s.mobileNo ?? "",
        offer.companyName,
        offer.internshipDuration ?? "",
        offer.startDate ?? "",
        offer.endDate ?? "",
        pkgText,
      ];
      applyRowBorders(row, headers.length);
    }
  }
}

async function addNonPlacedSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  filters: ExportFilters,
  templateOnly = false,
  prefetched?: StudentListItem[]
) {
  const sheet = workbook.addWorksheet("NON_PLACED");
  const headers = [
    "S No",
    "Roll No",
    "Register No",
    "Student Name",
    "Section",
    "Category",
    "DOB",
    "10th %",
    "10th Board of Study",
    "12th %",
    "12th Board of Study",
    "DIPLOMA",
    "CGPA upto 5th sem",
    "History Of Arrear(Count)",
    "Hosteller/Dayscholars",
    "Student Mobile No.",
    "Alternate Mobile No. (optional)",
    "Official Email Id",
    "Personal Email Id",
    "Address",
    "Interested (Y/N)",
  ];
  const widths = [
    8, 16, 18, 26, 10, 12, 14, 10, 20, 10, 20, 10, 16, 20, 20, 16, 18, 28, 28, 32, 16,
  ];

  addTitleBlock(sheet, batchYear, "NON-PLACED & INTERESTED STUDENTS", headers.length);
  styleHeaderRow(sheet, 5, headers, widths);

  if (templateOnly) return;

  const statuses: PlacementStatus[] =
    filters.status && filters.status !== "ALL"
      ? [filters.status]
      : ["non_placed", "interested"];

  const students =
    prefetched ??
    (await listStudents(batchId, {
      statuses,
      section: filters.section,
      minCgpa: filters.minCgpa,
      maxCgpa: filters.maxCgpa,
      arrearStatus: filters.arrearStatus,
    }));

  students.forEach((s, idx) => {
    const row = sheet.getRow(6 + idx);
    row.values = [
      idx + 1,
      s.rollNo ?? "",
      s.registerNo,
      s.name,
      s.section,
      s.category ?? "",
      s.dob ?? "",
      s.tenthPercent ?? "",
      s.tenthBoard ?? "",
      s.twelfthPercent ?? "",
      s.twelfthBoard ?? "",
      s.diplomaPercent ?? "",
      s.cgpa ?? "",
      s.historyOfArrear,
      s.hostellerDayscholar ?? "",
      s.mobileNo ?? "",
      s.altMobileNo ?? "",
      s.officialEmail ?? "",
      s.personalEmail ?? "",
      s.address ?? "",
      s.status === "interested" ? "Y" : "N",
    ];
    applyRowBorders(row, headers.length);
  });
}

async function addNotInterestedSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  filters: ExportFilters,
  templateOnly = false,
  prefetched?: StudentListItem[]
) {
  const sheet = workbook.addWorksheet("NOT_INTERESTED");
  const headers = [
    "S No",
    "Class",
    "Roll No",
    "Register No",
    "Student Name",
    "Aspirations",
    "DOB",
    "10th %",
    "12th %",
    "DIPLOMA",
    "CGPA upto 4th sem",
    "History Of Arrear",
    "Student Mobile No.",
    "Alternate Mobile No.",
    "Email Id",
    "Address",
  ];
  const widths = [8, 12, 16, 18, 26, 28, 14, 10, 10, 10, 16, 16, 16, 16, 28, 32];

  addTitleBlock(sheet, batchYear, "NOT INTERESTED STUDENTS", headers.length);
  styleHeaderRow(sheet, 5, headers, widths);

  if (templateOnly) return;

  const students =
    prefetched ??
    (await listStudents(batchId, {
      statuses: ["not_interested"],
      section: filters.section,
    }));

  students.forEach((s, idx) => {
    const row = sheet.getRow(6 + idx);
    row.values = [
      idx + 1,
      s.section,
      s.rollNo ?? "",
      s.registerNo,
      s.name,
      s.aspirations ?? "",
      s.dob ?? "",
      s.tenthPercent ?? "",
      s.twelfthPercent ?? "",
      s.diplomaPercent ?? "",
      s.cgpa ?? "",
      s.historyOfArrear,
      s.mobileNo ?? "",
      s.altMobileNo ?? "",
      s.officialEmail ?? s.personalEmail ?? "",
      s.address ?? "",
    ];
    applyRowBorders(row, headers.length);
  });
}

async function addCgpaSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  filters: ExportFilters,
  templateOnly = false,
  prefetched?: CgpaStudentRow[]
) {
  const sheet = workbook.addWorksheet("CGPA");
  const headers = [
    "S.No",
    "Roll No",
    "Name",
    "Gender",
    "10%",
    "12%",
    "Diploma",
    "CGPA",
    "Arrear Status",
    "No of Standing arrears",
  ];
  const widths = [8, 16, 28, 12, 12, 12, 12, 12, 18, 22];
  styleHeaderRow(sheet, 1, headers, widths);

  if (templateOnly) return;

  const semester = filters.semester ?? 5;
  let rows = prefetched ?? (await listAcademicRecords(batchId, semester));

  if (filters.section && filters.section !== "ALL") {
    rows = rows.filter((r) => r.section === filters.section);
  }
  if (filters.minCgpa !== undefined) {
    rows = rows.filter((r) => r.cgpa !== null && r.cgpa >= filters.minCgpa!);
  }
  if (filters.maxCgpa !== undefined) {
    rows = rows.filter((r) => r.cgpa !== null && r.cgpa <= filters.maxCgpa!);
  }
  if (filters.arrearStatus && filters.arrearStatus !== "ALL") {
    rows = rows.filter(
      (r) => (r.arrearStatus ?? "").toLowerCase() === filters.arrearStatus!.toLowerCase()
    );
  }

  rows.forEach((r, idx) => {
    const row = sheet.getRow(2 + idx);
    row.values = [
      idx + 1,
      r.rollNo ?? "",
      r.name,
      r.gender ?? "",
      r.tenthPercent !== null ? r.tenthPercent / 100 : "",
      r.twelfthPercent !== null ? r.twelfthPercent / 100 : "",
      r.diplomaPercent !== null ? r.diplomaPercent / 100 : "",
      r.cgpa ?? "",
      r.arrearStatus ?? "",
      r.standingArrears,
    ];
    if (r.tenthPercent !== null) row.getCell(5).numFmt = "0.00%";
    if (r.twelfthPercent !== null) row.getCell(6).numFmt = "0.00%";
    if (r.diplomaPercent !== null) row.getCell(7).numFmt = "0.00%";
    applyRowBorders(row, headers.length);
  });
}

async function addDomainsSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  filters: ExportFilters
) {
  const [domains, students] = await Promise.all([
    listDomains(batchId),
    listStudentsWithDomains(batchId, {
      domainIds: filters.domainIds,
      matchMode: filters.matchMode,
      section: filters.section,
      search: filters.search,
    }),
  ]);

  const sheet = workbook.addWorksheet("DOMAINS & SKILLS");
  const headers = [
    "S.No",
    "Register No",
    "Roll No",
    "Student Name",
    "Section",
    "CGPA",
    "Standing Arrears",
    "Placement Status",
    "Assigned Domains",
    "Technical Skills",
  ];
  const widths = [8, 18, 14, 28, 10, 10, 16, 18, 36, 36];

  const selectedDomainNames =
    filters.domainIds && filters.domainIds.length > 0
      ? domains
        .filter((d) => filters.domainIds!.includes(d.id))
        .map((d) => d.name)
        .join(", ")
      : "All Domains";

  addTitleBlock(
    sheet,
    batchYear,
    `DOMAINS & SKILLS EXPORT (${filters.matchMode ?? "ANY"} match: ${selectedDomainNames})`,
    headers.length
  );
  styleHeaderRow(sheet, 5, headers, widths);
  sheet.autoFilter = { from: "A5", to: "J5" };

  students.forEach((student, idx) => {
    const row = sheet.getRow(6 + idx);
    row.values = [
      idx + 1,
      student.registerNo,
      student.rollNo ?? "",
      student.name,
      student.section,
      student.cgpa ?? "",
      student.standingArrears,
      STATUS_META[student.status]?.label ?? student.status,
      student.domains.map((d) => d.name).join(", "),
      student.skills.join(", "),
    ];
    applyRowBorders(row, headers.length);
  });

  const summarySheet = workbook.addWorksheet("DOMAIN SUMMARY");
  const summaryHeaders = [
    "S.No",
    "Domain Name",
    "Total Assigned Students",
    "Eligible (Non-Placed / Interested)",
    "Filtered Export Count",
  ];
  const summaryWidths = [8, 32, 24, 30, 22];

  addTitleBlock(
    summarySheet,
    batchYear,
    "TECHNICAL DOMAIN SUMMARY",
    summaryHeaders.length
  );
  styleHeaderRow(summarySheet, 5, summaryHeaders, summaryWidths);

  const filteredByDomain = new Map<string, number>();
  for (const s of students) {
    for (const d of s.domains) {
      filteredByDomain.set(d.id, (filteredByDomain.get(d.id) ?? 0) + 1);
    }
  }

  domains.forEach((dom, idx) => {
    const row = summarySheet.getRow(6 + idx);
    row.values = [
      idx + 1,
      dom.name,
      dom.studentCount,
      dom.eligibleCount,
      filteredByDomain.get(dom.id) ?? 0,
    ];
    applyRowBorders(row, summaryHeaders.length);
  });
}

async function addCompanyRoundSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  filters: ExportFilters
) {
  const allRows = await listCompanyRoundSheet(batchId, {
    company: filters.company,
    section: filters.section,
    search: filters.search,
  });

  const rows =
    filters.result && filters.result !== "ALL"
      ? allRows.filter(
          (r) => (r.currentResult === "PENDING" ? "ELIMINATED" : r.currentResult) === filters.result
        )
      : allRows;

  const sheet = workbook.addWorksheet("COMPANY ROUND SHEET");
  const headers = [
    "S.No",
    "Register No",
    "Roll No",
    "Student Name",
    "Section",
    "CGPA",
    "Overall Status",
    "Company",
    "Drive Title",
    "Job Role",
    "Current Round",
    "Result",
    "Eliminated Round",
    "Eliminated Date",
    "Remarks",
  ];
  const widths = [8, 18, 14, 26, 10, 10, 16, 26, 24, 22, 22, 18, 24, 16, 30];

  addTitleBlock(
    sheet,
    batchYear,
    "COMPANY ROUND SHEET — ROUND OUTCOMES & ELIMINATIONS",
    headers.length
  );
  styleHeaderRow(sheet, 5, headers, widths);
  sheet.autoFilter = { from: "A5", to: "O5" };

  rows.forEach((r, idx) => {
    const effectiveResult = r.currentResult === "PENDING" ? "ELIMINATED" : r.currentResult;
    const elimRoundName =
      effectiveResult === "ELIMINATED"
        ? (r.eliminatedRoundName ?? r.currentRoundName)
        : r.eliminatedRoundName;
    const elimRoundOrder =
      effectiveResult === "ELIMINATED"
        ? (r.eliminatedRoundOrder ?? r.currentRoundOrder)
        : r.eliminatedRoundOrder;

    const row = sheet.getRow(6 + idx);
    row.values = [
      idx + 1,
      r.registerNo,
      r.rollNo ?? "",
      r.studentName,
      r.section,
      r.cgpa ?? "",
      STATUS_META[r.overallStatus]?.label ?? r.overallStatus,
      r.companyName,
      r.driveTitle,
      r.jobRole,
      r.currentRoundName
        ? r.currentRoundOrder
          ? `R${r.currentRoundOrder}: ${r.currentRoundName}`
          : r.currentRoundName
        : "",
      ROUND_RESULT_META[effectiveResult]?.label ?? effectiveResult,
      elimRoundName
        ? elimRoundOrder
          ? `R${elimRoundOrder}: ${elimRoundName}`
          : elimRoundName
        : "",
      r.eliminatedAt ? r.eliminatedAt.slice(0, 10) : "",
      r.remarks ?? "",
    ];
    applyRowBorders(row, headers.length);
  });

  const summarySheet = workbook.addWorksheet("COMPANY ROUND SUMMARY");
  const summaryHeaders = [
    "S.No",
    "Company",
    "Total Applicants",
    "Eliminated / Rejected",
    "Finally Selected",
    "In Progress / Other",
  ];
  const summaryWidths = [8, 30, 18, 22, 18, 20];

  addTitleBlock(
    summarySheet,
    batchYear,
    "COMPANY-WISE ROUND OUTCOME SUMMARY",
    summaryHeaders.length
  );
  styleHeaderRow(summarySheet, 5, summaryHeaders, summaryWidths);

  const byCompany = new Map<
    string,
    { total: number; eliminated: number; selected: number; other: number }
  >();
  for (const r of rows) {
    const effectiveResult = r.currentResult === "PENDING" ? "ELIMINATED" : r.currentResult;
    const entry = byCompany.get(r.companyName) ?? {
      total: 0,
      eliminated: 0,
      selected: 0,
      other: 0,
    };
    entry.total += 1;
    if (effectiveResult === "ELIMINATED") entry.eliminated += 1;
    else if (effectiveResult === "FINALLY_SELECTED") entry.selected += 1;
    else entry.other += 1;
    byCompany.set(r.companyName, entry);
  }

  Array.from(byCompany.entries())
    .sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]))
    .forEach(([companyName, counts], idx) => {
      const row = summarySheet.getRow(6 + idx);
      row.values = [
        idx + 1,
        companyName,
        counts.total,
        counts.eliminated,
        counts.selected,
        counts.other,
      ];
      applyRowBorders(row, summaryHeaders.length);
    });
}

async function addMasterDataSheet(
  workbook: ExcelJS.Workbook,
  batchId: string,
  batchYear: number,
  filters: ExportFilters
) {
  const students = await listStudents(batchId, {
    statuses:
      filters.status && filters.status !== "ALL" ? [filters.status] : undefined,
    section: filters.section,
    search: filters.search,
  });

  const sheet = workbook.addWorksheet("MASTER DATA");
  const headers = [
    "S No",
    "Roll No",
    "Register No",
    "Student Name",
    "Section",
    "Category",
    "DOB",
    "10th %",
    "10th Board of Study",
    "12th %",
    "12th Board of Study",
    "DIPLOMA",
    "CGPA upto 5th sem",
    "History Of Arrear",
    "Hosteller/Dayscholars",
    "Student Mobile No.",
    "Alternate Mobile No.",
    "Official Email Id",
    "Personal Email Id",
    "Address",
  ];
  const widths = [
    8, 14, 18, 26, 10, 12, 14, 10, 22, 10, 22, 10, 18, 16, 22, 18, 18, 32, 30, 38,
  ];

  addTitleBlock(sheet, batchYear, "MASTER DATA — STUDENT DIRECTORY", headers.length);
  styleHeaderRow(sheet, 5, headers, widths);
  sheet.autoFilter = { from: "A5", to: "T5" };

  students.forEach((s, idx) => {
    const row = sheet.getRow(6 + idx);
    row.values = [
      idx + 1,
      s.rollNo ?? "",
      s.registerNo,
      s.name,
      s.section,
      s.category ?? "",
      s.dob ?? "",
      s.tenthPercent ?? "",
      s.tenthBoard ?? "",
      s.twelfthPercent ?? "",
      s.twelfthBoard ?? "",
      s.diplomaPercent ?? "",
      s.cgpa ?? "",
      s.historyOfArrear,
      s.hostellerDayscholar ?? "",
      s.mobileNo ?? "",
      s.altMobileNo ?? "",
      s.officialEmail ?? "",
      s.personalEmail ?? "",
      s.address ?? "",
    ];
    applyRowBorders(row, headers.length);
  });
}

export async function generateExportWorkbook(
  kind: ExportSheetKind,
  batchId: string,
  batchYear: number,
  filters: ExportFilters = {}
): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CSE Placement Portal — Sri Eshwar College of Engineering";
  workbook.created = new Date();

  if (kind === "status") {
    await addStatusSheet(workbook, batchId, batchYear);
  } else if (kind === "statistics") {
    await addStatisticsSheet(workbook, batchId, filters);
  } else if (kind === "placed") {
    await addPlacedSheet(workbook, batchId, batchYear, filters);
  } else if (kind === "non-placed") {
    await addNonPlacedSheet(workbook, batchId, batchYear, filters);
  } else if (kind === "not-interested") {
    await addNotInterestedSheet(workbook, batchId, batchYear, filters);
  } else if (kind === "cgpa") {
    await addCgpaSheet(workbook, batchId, filters);
  } else if (kind === "domains") {
    await addDomainsSheet(workbook, batchId, batchYear, filters);
  } else if (kind === "company-round-sheet") {
    await addCompanyRoundSheet(workbook, batchId, batchYear, filters);
  } else if (kind === "master-data") {
    await addMasterDataSheet(workbook, batchId, batchYear, filters);
  } else if (kind === "full") {
    const nonPlacedStatuses: PlacementStatus[] =
      filters.status && filters.status !== "ALL"
        ? [filters.status]
        : ["non_placed", "interested"];

    const [dashboard, companyStats, placedStudents, nonPlacedStudents, notInterestedStudents, cgpaRows] =
      await Promise.all([
        getDashboardSummary(batchId),
        listCompanyStatistics(batchId),
        listPlacedStudentsWithOffers(batchId),
        listStudents(batchId, {
          statuses: nonPlacedStatuses,
          section: filters.section,
          minCgpa: filters.minCgpa,
          maxCgpa: filters.maxCgpa,
          arrearStatus: filters.arrearStatus,
        }),
        listStudents(batchId, {
          statuses: ["not_interested"],
          section: filters.section,
        }),
        listAcademicRecords(batchId, filters.semester ?? 5),
      ]);

    await addStatusSheet(workbook, batchId, batchYear, {
      summary: dashboard.summary,
      percentage: dashboard.percentageData,
    });
    await addStatisticsSheet(workbook, batchId, filters, companyStats);
    await addPlacedSheet(workbook, batchId, batchYear, filters, false, placedStudents);
    await addNonPlacedSheet(workbook, batchId, batchYear, filters, false, nonPlacedStudents);
    await addNotInterestedSheet(workbook, batchId, batchYear, filters, false, notInterestedStudents);
    await addCgpaSheet(workbook, batchId, filters, false, cgpaRows);
  } else if (kind === "template") {
    await addNonPlacedSheet(workbook, batchId, batchYear, filters, true);
    await addNotInterestedSheet(workbook, batchId, batchYear, filters, true);
    await addPlacedSheet(workbook, batchId, batchYear, filters, true);
    await addCgpaSheet(workbook, batchId, filters, true);
  }

  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
}
