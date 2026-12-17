import { NextResponse } from "next/server";
import { z } from "zod";
import { DOMAIN_MATCH_MODES, PLACEMENT_STATUSES, SECTIONS } from "@/constants";
import { requireStaffApi } from "@/lib/permissions";
import { verifySameOrigin } from "@/lib/security/sanitize";
import { getActiveBatch } from "@/services/batch.service";
import {
  buildDriveReportPreview,
  generateDriveReportWorkbook,
} from "@/services/drive-export.service";

const requestSchema = z.object({
  driveId: z.string().uuid(),
  domainIds: z.array(z.string().uuid()).max(50).default([]),
  matchMode: z.enum(DOMAIN_MATCH_MODES).default("ANY"),
  section: z.union([z.enum(SECTIONS), z.literal("ALL")]).optional().default("ALL"),
  minCgpa: z.number().min(0).max(10).optional(),
  maxArrears: z.number().int().min(0).max(50).optional(),
  skills: z.array(z.string().trim().max(60)).max(30).optional(),
  statuses: z.array(z.enum(PLACEMENT_STATUSES)).max(10).optional(),
  selectedStudentIds: z.array(z.string().uuid()).max(2000).optional(),
  includeContacts: z
    .object({
      officialEmail: z.boolean().default(false),
      personalEmail: z.boolean().default(false),
      mobileNo: z.boolean().default(false),
    })
    .default({ officialEmail: false, personalEmail: false, mobileNo: false }),
  previewOnly: z.boolean().default(false),
});

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return NextResponse.json({ error: "No active batch configured." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report request." },
      { status: 400 }
    );
  }

  const payload = {
    ...parsed.data,
    batchId: activeBatch.id,
    batchYear: activeBatch.batch_year,
  };

  if (parsed.data.previewOnly) {
    const preview = await buildDriveReportPreview(payload);
    if (!preview) {
      return NextResponse.json({ error: "Recruitment drive not found." }, { status: 404 });
    }
    return NextResponse.json({ preview });
  }

  const result = await generateDriveReportWorkbook(payload);
  if (!result) {
    return NextResponse.json({ error: "Recruitment drive not found." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${result.fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
