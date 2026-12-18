import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { toPublicErrorMessage, UserFacingError } from "@/lib/errors";
import { requireStaffApi } from "@/lib/permissions";
import { confirmImportSchema } from "@/lib/validations/import";
import { verifySameOrigin } from "@/lib/security/sanitize";
import { getActiveBatch } from "@/services/batch.service";
import { confirmImport, type ConfirmImportPayload } from "@/services/import.service";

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

  const parsed = confirmImportSchema.safeParse(jsonBody);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? ` (${issue.path.join(".")})` : "";
    return NextResponse.json(
      {
        error: issue
          ? `Invalid import data${where}: ${issue.message}`
          : "Invalid import confirmation payload.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await confirmImport(
      activeBatch.id,
      parsed.data satisfies ConfirmImportPayload,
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
    revalidatePath("/japanese-training");
    revalidatePath("/cgpa");
    revalidatePath("/imports");

    return NextResponse.json(result);
  } catch (err) {
    if (!(err instanceof UserFacingError)) console.error("[imports/confirm]", err);
    return NextResponse.json(
      {
        error: toPublicErrorMessage(
          err,
          "Failed to save imported data. Please verify the workbook rows and try again."
        ),
      },
      { status: 500 }
    );
  }
}
