import { format } from "date-fns";
import { NextResponse } from "next/server";
import { z } from "zod";
import { DOMAIN_MATCH_MODES, PLACEMENT_STATUSES, ROUND_RESULTS, SECTIONS } from "@/constants";
import { requireStaffApi } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import {
  generateExportWorkbook,
  type ExportFilters,
  type ExportSheetKind,
} from "@/services/export.service";

const sheetParamSchema = z.enum([
  "status",
  "statistics",
  "placed",
  "non-placed",
  "not-interested",
  "japanese-training",
  "cgpa",
  "domains",
  "company-round-sheet",
  "company-round-matrix",
  "master-data",
  "full",
  "template",
]);

const querySchema = z.object({
  section: z.enum([...SECTIONS, "ALL"]).optional(),
  status: z.enum([...PLACEMENT_STATUSES, "ALL"]).optional(),
  company: z.string().trim().max(120).optional(),
  result: z.enum([...ROUND_RESULTS, "ALL"]).optional(),
  minCgpa: z.coerce.number().min(0).max(10).optional(),
  maxCgpa: z.coerce.number().min(0).max(10).optional(),
  arrearStatus: z.string().trim().max(40).optional(),
  semester: z.coerce.number().int().min(1).max(8).optional(),
  domainIds: z.array(z.string().uuid()).optional(),
  matchMode: z.enum(DOMAIN_MATCH_MODES).optional(),
  search: z.string().trim().max(120).optional(),
});

const FILE_LABEL: Record<ExportSheetKind, string> = {
  status: "STATUS",
  statistics: "STATISTICS",
  placed: "PLACED",
  "non-placed": "NON_PLACED",
  "not-interested": "NOT_INTERESTED",
  "japanese-training": "JAPANESE_TRAINING",
  cgpa: "CGPA",
  domains: "DOMAINS_SKILLS",
  "company-round-sheet": "COMPANY_ROUND_SHEET",
  "company-round-matrix": "COMPANY_ROUND_SHEET_MATRIX",
  "master-data": "MASTER_DATA",
  full: "FULL_WORKBOOK",
  template: "IMPORT_TEMPLATE",
};

export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ sheet: string }> }
) {
  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { sheet } = await context.params;
  const parsedSheet = sheetParamSchema.safeParse(sheet);
  if (!parsedSheet.success) {
    return NextResponse.json({ error: "Unsupported export sheet." }, { status: 400 });
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return NextResponse.json({ error: "No active batch configured." }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const domainIdsParam = searchParams.get("domainIds");
  const parsedDomainIds = domainIdsParam
    ? domainIdsParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : undefined;

  const rawQuery: Record<string, string | string[] | undefined> = {
    section: searchParams.get("section") || undefined,
    status: searchParams.get("status") || undefined,
    company: searchParams.get("company") || undefined,
    result: searchParams.get("result") || undefined,
    minCgpa: searchParams.get("minCgpa") || undefined,
    maxCgpa: searchParams.get("maxCgpa") || undefined,
    arrearStatus: searchParams.get("arrearStatus") || undefined,
    semester: searchParams.get("semester") || undefined,
    domainIds: parsedDomainIds && parsedDomainIds.length > 0 ? parsedDomainIds : undefined,
    matchMode: searchParams.get("matchMode") || undefined,
    search: searchParams.get("search") || undefined,
  };

  const parsedQuery = querySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: parsedQuery.error.issues[0]?.message ?? "Invalid export filters." },
      { status: 400 }
    );
  }

  const filters: ExportFilters = parsedQuery.data;
  const buffer = await generateExportWorkbook(
    parsedSheet.data,
    activeBatch.id,
    activeBatch.batch_year,
    filters
  );

  const dateStamp = format(new Date(), "yyyy-MM-dd");
  const filename = `CSE_Batch_${activeBatch.batch_year}_${FILE_LABEL[parsedSheet.data]}_${dateStamp}.xlsx`;

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
