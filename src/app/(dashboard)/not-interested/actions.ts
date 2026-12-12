"use server";

import { revalidatePath } from "next/cache";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { z } from "zod";
import { requireStaff } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

const editAspirationsSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  aspirations: z.string().trim().max(200, "Aspirations must be 200 characters or fewer"),
  remarks: z.string().trim().max(300, "Reason must be 300 characters or fewer"),
});

export type EditAspirationsInput = z.infer<typeof editAspirationsSchema>;

export async function updateAspirationsAction(
  input: EditAspirationsInput
): Promise<{ success: boolean; error?: string }> {
  const staff = await requireStaff();
  const parsed = editAspirationsSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const supabase = await createClient();

  const { error: studentError } = await supabase
    .from("students")
    .update({ aspirations: parsed.data.aspirations || null })
    .eq("id", parsed.data.studentId);

  if (studentError) {
    return { success: false, error: "Unable to update student aspirations." };
  }

  const { error: statusError } = await supabase
    .from("student_status")
    .update({
      remarks: parsed.data.remarks || null,
      updated_by: staff.userId,
    })
    .eq("student_id", parsed.data.studentId);

  if (statusError) {
    return { success: false, error: "Unable to update reason." };
  }

  await supabase.from("audit_logs").insert({
    actor_id: staff.userId,
    action: "student.update_aspirations",
    entity_type: "students",
    entity_id: parsed.data.studentId,
    details: { aspirations: parsed.data.aspirations },
  });

  revalidatePlacementCaches([CACHE_TAGS.dashboard]);
  revalidatePath("/not-interested");
  revalidatePath("/dashboard");
  return { success: true };
}
