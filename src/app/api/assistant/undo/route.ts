import { NextResponse } from "next/server";
import { z } from "zod";
import { SELECTABLE_PLACEMENT_STATUSES } from "@/constants";
import { revalidateAllPlacementViews } from "@/lib/ai/placement-agent";
import { toPublicErrorMessage } from "@/lib/errors";
import { requireAdminApi } from "@/lib/permissions";
import { verifySameOrigin } from "@/lib/security/sanitize";
import { roundResultSnapshotSchema } from "@/lib/validations/recruitment";
import {
  removeStudentsFromDrive,
  undoDriveRoundUpdate,
} from "@/services/recruitment.service";
import { updateStudentStatus } from "@/services/student.service";

const undoPayloadSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("removeDriveStudents"),
    driveId: z.string().uuid(),
    applicationIds: z.array(z.string().uuid()).min(1),
  }),
  z.object({
    type: z.literal("undoRoundResults"),
    driveId: z.string().uuid(),
    snapshots: z.array(roundResultSnapshotSchema).min(1),
  }),
  z.object({
    type: z.literal("restoreStudentStatus"),
    studentId: z.string().uuid(),
    status: z.enum(SELECTABLE_PLACEMENT_STATUSES),
    remarks: z.string().default(""),
  }),
]);

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = undoPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid undo payload." },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  try {
    if (payload.type === "removeDriveStudents") {
      const res = await removeStudentsFromDrive(
        { driveId: payload.driveId, applicationIds: payload.applicationIds },
        auth.staff.userId
      );
      if (!res.success) {
        return NextResponse.json(
          { error: res.error ?? "Unable to undo adding students." },
          { status: 400 }
        );
      }
      revalidateAllPlacementViews(payload.driveId);
      return NextResponse.json({
        success: true,
        message: `Removed ${res.removedCount ?? payload.applicationIds.length} student(s) from drive.`,
      });
    }

    if (payload.type === "undoRoundResults") {
      const res = await undoDriveRoundUpdate(
        { driveId: payload.driveId, snapshots: payload.snapshots },
        auth.staff.userId
      );
      if (!res.success) {
        return NextResponse.json(
          { error: res.error ?? "Unable to undo round results." },
          { status: 400 }
        );
      }
      revalidateAllPlacementViews(payload.driveId);
      return NextResponse.json({
        success: true,
        message: `Restored ${res.restoredCount ?? payload.snapshots.length} applicant result(s).`,
      });
    }

    await updateStudentStatus(
      {
        studentId: payload.studentId,
        status: payload.status,
        remarks: payload.remarks,
      },
      auth.staff.userId
    );
    revalidateAllPlacementViews();
    return NextResponse.json({
      success: true,
      message: `Restored student status to ${payload.status}.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: toPublicErrorMessage(err, "Unable to undo changes.") },
      { status: 500 }
    );
  }
}
