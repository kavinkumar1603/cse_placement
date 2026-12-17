"use server";

import { toPublicErrorMessage } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireStaff } from "@/lib/permissions";
import { companySchema, type CompanyInput } from "@/lib/validations/company";
import { isUuid } from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import {
  createCompany,
  getCompanyOfferStudents,
  updateCompany,
  type CompanyOfferStudentRow,
} from "@/services/company.service";

export interface ActionResult<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

export async function createCompanyAction(input: CompanyInput): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = companySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid company details.",
    };
  }

  try {
    await createCompany(parsed.data, staff.userId);
    revalidatePlacementCaches([CACHE_TAGS.statistics, CACHE_TAGS.dashboard]);
    revalidatePath("/statistics");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to create company."),
    };
  }
}

export async function updateCompanyAction(
  companyId: string,
  input: CompanyInput
): Promise<ActionResult> {
  const staff = await requireStaff();
  if (!isUuid(companyId)) {
    return { success: false, error: "Invalid company identifier." };
  }

  const parsed = companySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid company details.",
    };
  }

  try {
    await updateCompany(companyId, parsed.data, staff.userId);
    revalidatePlacementCaches([CACHE_TAGS.statistics, CACHE_TAGS.dashboard]);
    revalidatePath("/statistics");
    revalidatePath("/dashboard");
    revalidatePath("/placed");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to update company."),
    };
  }
}

export async function getCompanyStudentsAction(
  companyId: string
): Promise<ActionResult<CompanyOfferStudentRow[]>> {
  await requireStaff();
  if (!isUuid(companyId)) {
    return { success: false, error: "Invalid company identifier." };
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: true, data: [] };
  }

  const students = await getCompanyOfferStudents(activeBatch.id, companyId);
  return { success: true, data: students };
}
