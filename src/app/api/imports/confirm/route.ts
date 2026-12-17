import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireStaffApi } from "@/lib/permissions";
import { verifySameOrigin } from "@/lib/security/sanitize";
import { getActiveBatch } from "@/services/batch.service";
import { confirmImport, type ConfirmImportPayload } from "@/services/import.service";

const confirmSchema = z.object({
  fileName: z.string().trim().min(1),
  cgpaSemester: z.number().int().min(1).max(8),
  conflictStrategy: z.enum(["overwrite", "keep_existing"]).default("overwrite"),
  statusResolutions: z.record(z.string(), z.enum(["overwrite", "keep_existing"])).optional(),
  parsedData: z.object({
    nonPlacedRows: z.array(z.record(z.string(), z.unknown())),
    notInterestedRows: z.array(z.record(z.string(), z.unknown())),
    placedRows: z.array(z.record(z.string(), z.unknown())),
    cgpaRows: z.array(z.record(z.string(), z.unknown())),
  }),
  errors: z.array(z.record(z.string(), z.unknown())),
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
    return NextResponse.json(
      { error: "No active batch configured." },
      { status: 400 }
    );
  }

  let jsonBody: unknown;
  try {
    jsonBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = confirmSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid import confirmation payload." },
      { status: 400 }
    );
  }

  try {
    const result = await confirmImport(
      activeBatch.id,
      parsed.data as unknown as ConfirmImportPayload,
      auth.staff.userId,
      auth.staff.profile.full_name
    );

    revalidatePlacementCaches([
      CACHE_TAGS.dashboard,
      CACHE_TAGS.statistics,
      CACHE_TAGS.domains,
      CACHE_TAGS.recruitment,
    ]);
    revalidatePath("/dashboard");
    revalidatePath("/master-data");
    revalidatePath("/domains");
    revalidatePath("/recruitment");
    revalidatePath("/company-round-sheet");
    revalidatePath("/placed");
    revalidatePath("/non-placed");
    revalidatePath("/not-interested");
    revalidatePath("/cgpa");
    revalidatePath("/imports");

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        error: "Failed to save imported data. Please verify the workbook rows and try again.",
      },
      { status: 500 }
    );
  }
}
