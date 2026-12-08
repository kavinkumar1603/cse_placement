"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/permissions";
import { semesterRecordSchema, type SemesterRecordInput } from "@/lib/validations/academic";
import { upsertSemesterRecord } from "@/services/academic.service";

export async function updateSemesterRecordAction(
  input: SemesterRecordInput
): Promise<{ success: boolean; error?: string }> {
  const staff = await requireStaff();
  const parsed = semesterRecordSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid academic values.",
    };
  }

  try {
    await upsertSemesterRecord(parsed.data, staff.userId);
    revalidatePath("/cgpa");
    revalidatePath("/non-placed");
    revalidatePath("/not-interested");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save CGPA record.",
    };
  }
}
