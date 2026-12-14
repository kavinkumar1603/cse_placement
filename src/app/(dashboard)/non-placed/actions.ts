"use server";

import { revalidatePath } from "next/cache";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireAdmin, requireStaff } from "@/lib/permissions";
import {
  statusChangeSchema,
  studentFormSchema,
  type StatusChangeInput,
  type StudentFormInput,
} from "@/lib/validations/student";
import { getActiveBatch } from "@/services/batch.service";
import {
  getStudentRecruitmentHistory,
  type StudentRecruitmentHistorySummary,
} from "@/services/recruitment.service";
import {
  createStudent,
  deleteStudent,
  deleteStudents,
  getStudentById,
  updateStudent,
  updateStudentStatus,
  type StudentDetail,
} from "@/services/student.service";

export interface StudentActionResult<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

function revalidateStudentRoutes() {
  revalidatePlacementCaches([
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
    CACHE_TAGS.domains,
    CACHE_TAGS.recruitment,
  ]);
  revalidatePath("/non-placed");
  revalidatePath("/placed");
  revalidatePath("/not-interested");
  revalidatePath("/master-data");
<<<<<<< HEAD
=======
  revalidatePath("/domains");
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
>>>>>>> 110ebff9de22ce3554afef745f0950a587e6774d
  revalidatePath("/dashboard");
  revalidatePath("/cgpa");
}

export async function getStudentDetailAction(
  studentId: string
): Promise<StudentActionResult<StudentDetail>> {
  await requireStaff();
  if (!studentId) {
    return { success: false, error: "Invalid student ID." };
  }
  const detail = await getStudentById(studentId);
  if (!detail) {
    return { success: false, error: "Student not found." };
  }
  return { success: true, data: detail };
}

export async function getStudentFullProfileAction(studentId: string): Promise<
  StudentActionResult<{
    detail: StudentDetail | null;
    recruitmentHistory: StudentRecruitmentHistorySummary;
  }>
> {
  await requireStaff();
  if (!studentId) {
    return { success: false, error: "Invalid student ID." };
  }
  const [detail, recruitmentHistory] = await Promise.all([
    getStudentById(studentId),
    getStudentRecruitmentHistory(studentId),
  ]);
  return {
    success: true,
    data: { detail, recruitmentHistory },
  };
}

export async function createStudentAction(
  input: StudentFormInput
): Promise<StudentActionResult<string>> {
  const staff = await requireStaff();
  const parsed = studentFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please check the student details.",
    };
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }

  try {
    const id = await createStudent(activeBatch.id, parsed.data, staff.userId);
    revalidateStudentRoutes();
    return { success: true, data: id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create student.",
    };
  }
}

export async function updateStudentAction(
  studentId: string,
  input: StudentFormInput
): Promise<StudentActionResult> {
  const staff = await requireStaff();
  if (!studentId) {
    return { success: false, error: "Invalid student ID." };
  }

  const parsed = studentFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please check the student details.",
    };
  }

  try {
    await updateStudent(studentId, parsed.data, staff.userId);
    revalidateStudentRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update student.",
    };
  }
}

export async function changeStudentStatusAction(
  input: StatusChangeInput
): Promise<StudentActionResult> {
  const staff = await requireStaff();
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid status update.",
    };
  }

  try {
    await updateStudentStatus(parsed.data, staff.userId);
    revalidateStudentRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to change student status.",
    };
  }
}

export async function deleteStudentAction(
  studentId: string
): Promise<StudentActionResult> {
  const admin = await requireAdmin();
  if (!studentId) {
    return { success: false, error: "Invalid student ID." };
  }

  try {
    await deleteStudent(studentId, admin.userId);
    revalidateStudentRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete student.",
    };
  }
}

export async function deleteStudentsAction(
  studentIds: string[]
): Promise<StudentActionResult<{ deletedCount: number }>> {
  const admin = await requireAdmin();
  if (!Array.isArray(studentIds) || studentIds.length === 0) {
    return { success: false, error: "Select at least one student." };
  }

  try {
    const deletedCount = await deleteStudents(studentIds, admin.userId);
    revalidateStudentRoutes();
    return { success: true, data: { deletedCount } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete selected students.",
    };
  }
}
