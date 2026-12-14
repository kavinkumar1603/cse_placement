"use server";

import { revalidatePath } from "next/cache";
import type { DomainMatchMode, PlacementStatus, Section } from "@/constants";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireStaff } from "@/lib/permissions";
import type {
  AddDriveApplicantsInput,
  RecruitmentDriveInput,
  RecruitmentRoundInput,
  RoundResultUpdateInput,
} from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import { createCompany } from "@/services/company.service";
import { listStudentsWithDomains, type StudentDomainRow } from "@/services/domain.service";
import {
  addRecruitmentRound,
  addStudentsToDrive,
  createRecruitmentDrive,
  deleteRecruitmentRound,
  getStudentRecruitmentHistory,
  reorderRecruitmentRounds,
  updateDriveRoundResults,
  updateRecruitmentDrive,
  updateRecruitmentRound,
  type StudentRecruitmentHistorySummary,
} from "@/services/recruitment.service";

export interface ActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function createCompanyForRecruitmentAction(input: {
  name: string;
  industry?: string;
  website?: string;
}): Promise<ActionResult<{ id: string; name: string }>> {
  const staff = await requireStaff();
  try {
    const company = await createCompany(
      {
        name: input.name,
        industry: input.industry ?? "",
        website: input.website ?? "",
      },
      staff.userId
    );
    revalidatePlacementCaches([CACHE_TAGS.recruitment, CACHE_TAGS.statistics, CACHE_TAGS.dashboard]);
    revalidatePath("/recruitment");
    revalidatePath("/statistics");
    revalidatePath("/dashboard");
    return { success: true, data: company };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unable to create company.",
    };
  }
}

export async function createDriveAction(
  input: RecruitmentDriveInput
): Promise<ActionResult<{ driveId: string }>> {
  const staff = await requireStaff();
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }
  const result = await createRecruitmentDrive(activeBatch.id, input, staff.userId);
  if (!result.success || !result.driveId) {
    return { success: false, error: result.error };
  }
  revalidatePlacementCaches([CACHE_TAGS.recruitment]);
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
  return { success: true, data: { driveId: result.driveId } };
}

export async function updateDriveAction(
  driveId: string,
  input: RecruitmentDriveInput
): Promise<ActionResult> {
  const staff = await requireStaff();
  const result = await updateRecruitmentDrive(driveId, input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePlacementCaches([CACHE_TAGS.recruitment]);
  revalidatePath("/recruitment");
  revalidatePath(`/recruitment/${driveId}`);
  revalidatePath("/dashboard");
  return { success: true };
}

export async function addRoundAction(
  driveId: string,
  input: RecruitmentRoundInput
): Promise<ActionResult> {
  await requireStaff();
  const result = await addRecruitmentRound(driveId, input);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath(`/recruitment/${driveId}`);
  return { success: true };
}

export async function updateRoundAction(
  driveId: string,
  roundId: string,
  input: RecruitmentRoundInput
): Promise<ActionResult> {
  await requireStaff();
  const result = await updateRecruitmentRound(roundId, input);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath(`/recruitment/${driveId}`);
  return { success: true };
}

export async function deleteRoundAction(
  driveId: string,
  roundId: string
): Promise<ActionResult> {
  await requireStaff();
  const result = await deleteRecruitmentRound(roundId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath(`/recruitment/${driveId}`);
  return { success: true };
}

export async function reorderRoundsAction(
  driveId: string,
  roundIds: string[]
): Promise<ActionResult> {
  await requireStaff();
  const result = await reorderRecruitmentRounds(driveId, roundIds);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath(`/recruitment/${driveId}`);
  return { success: true };
}

export async function addStudentsToDriveAction(
  input: AddDriveApplicantsInput
): Promise<ActionResult<{ addedCount: number; skippedCount: number }>> {
  const staff = await requireStaff();
  const result = await addStudentsToDrive(input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath(`/recruitment/${input.driveId}`);
  revalidatePlacementCaches([CACHE_TAGS.recruitment]);
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
  return {
    success: true,
    data: {
      addedCount: result.addedCount ?? 0,
      skippedCount: result.skippedCount ?? 0,
    },
  };
}

export async function updateRoundResultsAction(
  input: RoundResultUpdateInput
): Promise<ActionResult<{ updated: number; finallySelected: number }>> {
  const staff = await requireStaff();
  const result = await updateDriveRoundResults(input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath(`/recruitment/${input.driveId}`);
  revalidatePlacementCaches([
    CACHE_TAGS.recruitment,
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
    CACHE_TAGS.domains,
  ]);
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
  revalidatePath("/master-data");
  revalidatePath("/domains");
  revalidatePath("/placed");
  revalidatePath("/non-placed");
  revalidatePath("/not-interested");
  revalidatePath("/cgpa");
  return {
    success: true,
    data: {
      updated: result.updated ?? 0,
      finallySelected: result.finallySelected ?? 0,
    },
  };
}

export async function findEligibleStudentsForDriveAction(filters: {
  domainIds: string[];
  matchMode: DomainMatchMode;
  section?: Section | "ALL";
  minCgpa?: number;
  maxArrears?: number;
  skills?: string[];
  statuses?: PlacementStatus[];
  search?: string;
}): Promise<ActionResult<StudentDomainRow[]>> {
  await requireStaff();
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }
  const rows = await listStudentsWithDomains(activeBatch.id, filters);
  return { success: true, data: rows };
}

export async function getStudentRecruitmentHistoryAction(
  studentId: string
): Promise<ActionResult<StudentRecruitmentHistorySummary>> {
  await requireStaff();
  const summary = await getStudentRecruitmentHistory(studentId);
  return { success: true, data: summary };
}
