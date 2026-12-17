import { NextResponse } from "next/server";
import { z } from "zod";
import {
  MAX_EXCEL_FILE_SIZE_BYTES,
  type ImportableSheetType,
} from "@/lib/excel/sheet-config";
import { toPublicErrorMessage } from "@/lib/errors";
import { requireStaffApi } from "@/lib/permissions";
import { hasZipMagicBytes, verifySameOrigin } from "@/lib/security/sanitize";
import { getActiveBatch } from "@/services/batch.service";
import { previewImportWorkbook } from "@/services/import.service";

const previewOptionsSchema = z.object({
  mode: z.enum(["full", "single"]).default("full"),
  sheetType: z
    .enum(["NON_PLACED", "NOT_INTERESTED", "PLACED", "CGPA"])
    .optional(),
  cgpaSemester: z.coerce.number().int().min(1).max(8).default(5),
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please upload an .xlsx file." }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return NextResponse.json(
      { error: "Only .xlsx Excel workbooks are supported." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_EXCEL_FILE_SIZE_BYTES) {
    return NextResponse.json(
      {
        error: `File size must be between 1 byte and ${MAX_EXCEL_FILE_SIZE_BYTES / (1024 * 1024)} MB.`,
      },
      { status: 400 }
    );
  }

  const parsedOptions = previewOptionsSchema.safeParse({
    mode: formData.get("mode") ?? "full",
    sheetType: formData.get("sheetType") || undefined,
    cgpaSemester: formData.get("cgpaSemester") ?? 5,
  });

  if (!parsedOptions.success) {
    return NextResponse.json(
      { error: parsedOptions.error.issues[0]?.message ?? "Invalid import options." },
      { status: 400 }
    );
  }

  if (parsedOptions.data.mode === "single" && !parsedOptions.data.sheetType) {
    return NextResponse.json(
      { error: "Select a sheet type for Single sheet import." },
      { status: 400 }
    );
  }

  try {
    const buffer = await file.arrayBuffer();
    if (!hasZipMagicBytes(buffer)) {
      return NextResponse.json(
        { error: "Invalid .xlsx file signature." },
        { status: 400 }
      );
    }
    const preview = await previewImportWorkbook(activeBatch.id, file.name, buffer, {
      mode: parsedOptions.data.mode,
      sheetType: parsedOptions.data.sheetType as ImportableSheetType | undefined,
      cgpaSemester: parsedOptions.data.cgpaSemester,
    });
    return NextResponse.json(preview);
  } catch (err) {
    return NextResponse.json(
      {
        error: toPublicErrorMessage(
          err,
          "Unable to parse the Excel workbook. Please check that it is a valid .xlsx file."
        ),
      },
      { status: 400 }
    );
  }
}
