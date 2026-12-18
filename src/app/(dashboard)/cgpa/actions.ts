"use server";

import { toPublicErrorMessage } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/permissions";
import { semesterRecordSchema, type SemesterRecordInput } from "@/lib/validations/academic";
import {
  listSemesterCgpaEntries,
  upsertSemesterRecord,
  type SemesterCgpaEntry,
} from "@/services/academic.service";
import { getActiveBatch } from "@/services/batch.service";

export async function getSemesterCgpaEntriesAction(
  semester: number
): Promise<{ success: boolean; data?: SemesterCgpaEntry[]; error?: string }> {
  await requireStaff();
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    return { success: false, error: "Invalid semester." };
  }
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: true, data: [] };
  }
  const data = await listSemesterCgpaEntries(activeBatch.id, semester);
  return { success: true, data };
}

export async function updateSemesterRecordAction(
  input: SemesterRecordInput
): Promise<{
  success: boolean;
  data?: { cgpa: number | null; arrearStatus: string; standingArrears: number };
  error?: string;
}> {
  const staff = await requireStaff();
  const parsed = semesterRecordSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid academic values.",
    };
  }

  try {
    const saved = await upsertSemesterRecord(parsed.data, staff.userId);
    revalidatePath("/cgpa");
    revalidatePath("/non-placed");
    revalidatePath("/not-interested");
    revalidatePath("/japanese-training");
    return { success: true, data: saved };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to save CGPA record."),
    };
  }
}
