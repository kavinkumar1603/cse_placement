"use server";

import { toPublicErrorMessage } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import type { DomainMatchMode, PlacementStatus, RoundResult, Section } from "@/constants";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireStaff } from "@/lib/permissions";
import { companySchema } from "@/lib/validations/company";
import {
  domainFilterSchema,
  isUuid,
  reorderRoundsSchema,
  type AddDriveApplicantsInput,
  type ImportDriveStudentsInput,
  type RecruitmentDriveInput,
  type RecruitmentRoundInput,
  type RemoveDriveApplicantsInput,
  type RoundResultSnapshot,
  type RoundResultUpdateInput,
  type UndoRoundUpdateInput,
} from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import { createCompany } from "@/services/company.service";
import { listStudentsWithDomains, type StudentDomainRow } from "@/services/domain.service";
import {
  addRecruitmentRound,
  addStudentsToDrive,
  createRecruitmentDrive,
  deleteRecruitmentRound,
  getDriveRoundEditorData,
  getStudentRecruitmentHistory,
  importStudentsToDriveFromExcel,
  removeStudentsFromDrive,
  reorderRecruitmentRounds,
  undoDriveRoundUpdate,
  updateDriveRoundResults,
  updateRecruitmentDrive,
  updateRecruitmentRound,
  upsertDriveCellDecision,
  type DriveRoundEditorData,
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
  const parsed = companySchema.safeParse({
    name: input?.name,
    industry: input?.industry ?? "",
    website: input?.website ?? "",
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid company details.",
    };
  }
  try {
    const company = await createCompany(parsed.data, staff.userId);
    revalidatePlacementCaches([CACHE_TAGS.recruitment, CACHE_TAGS.statistics, CACHE_TAGS.dashboard]);
    revalidatePath("/recruitment");
    revalidatePath("/statistics");
    revalidatePath("/dashboard");
    return { success: true, data: company };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Unable to create company."),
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
  if (!isUuid(driveId)) {
    return { success: false, error: "Invalid recruitment drive." };
  }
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
  if (!isUuid(driveId)) {
    return { success: false, error: "Invalid recruitment drive." };
  }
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
  if (!isUuid(driveId) || !isUuid(roundId)) {
    return { success: false, error: "Invalid recruitment round." };
  }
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
  if (!isUuid(driveId) || !isUuid(roundId)) {
    return { success: false, error: "Invalid recruitment round." };
  }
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
  const parsed = reorderRoundsSchema.safeParse({ driveId, roundIds });
  if (!parsed.success) {
    return { success: false, error: "Invalid round order." };
  }
  const result = await reorderRecruitmentRounds(parsed.data.driveId, parsed.data.roundIds);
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

export async function importDriveStudentsAction(
  input: ImportDriveStudentsInput
): Promise<
  ActionResult<{
    addedCount: number;
    skippedCount: number;
    createdStudentsCount: number;
    rowErrors: string[];
  }>
> {
  const staff = await requireStaff();
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }

  const result = await importStudentsToDriveFromExcel(activeBatch.id, input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error };
  }

  revalidatePlacementCaches([
    CACHE_TAGS.recruitment,
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
    CACHE_TAGS.domains,
  ]);
  revalidatePath("/recruitment");
  revalidatePath(`/recruitment/${input.driveId}`);
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
  revalidatePath("/non-placed");
  revalidatePath("/master-data");

  return {
    success: true,
    data: {
      addedCount: result.addedCount ?? 0,
      skippedCount: result.skippedCount ?? 0,
      createdStudentsCount: result.createdStudentsCount ?? 0,
      rowErrors: result.rowErrors ?? [],
    },
  };
}

export async function removeStudentsFromDriveAction(
  input: RemoveDriveApplicantsInput
): Promise<ActionResult<{ removedCount: number }>> {
  const staff = await requireStaff();
  const result = await removeStudentsFromDrive(input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePlacementCaches([
    CACHE_TAGS.recruitment,
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
  ]);
  revalidatePath("/recruitment");
  revalidatePath(`/recruitment/${input.driveId}`);
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
  return {
    success: true,
    data: { removedCount: result.removedCount ?? 0 },
  };
}

export async function updateRoundResultsAction(
  input: RoundResultUpdateInput
): Promise<
  ActionResult<{
    updated: number;
    eliminatedCount: number;
    finallySelected: number;
    nextRoundId: string | null;
    undoSnapshots: RoundResultSnapshot[];
  }>
> {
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
  revalidatePath("/japanese-training");
  revalidatePath("/cgpa");
  return {
    success: true,
    data: {
      updated: result.updated ?? 0,
      eliminatedCount: result.eliminatedCount ?? 0,
      finallySelected: result.finallySelected ?? 0,
      nextRoundId: result.nextRoundId ?? null,
      undoSnapshots: result.undoSnapshots ?? [],
    },
  };
}

export async function undoRoundResultsAction(
  input: UndoRoundUpdateInput
): Promise<ActionResult<{ restoredCount: number }>> {
  const staff = await requireStaff();
  const result = await undoDriveRoundUpdate(input, staff.userId);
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
  return {
    success: true,
    data: { restoredCount: result.restoredCount ?? 0 },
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
  const parsed = domainFilterSchema.safeParse(filters);
  if (!parsed.success) {
    return { success: false, error: "Invalid eligibility filters." };
  }
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }
  const rows = await listStudentsWithDomains(activeBatch.id, parsed.data);
  return { success: true, data: rows };
}

export async function getStudentRecruitmentHistoryAction(
  studentId: string
): Promise<ActionResult<StudentRecruitmentHistorySummary>> {
  await requireStaff();
  if (!isUuid(studentId)) {
    return { success: false, error: "Invalid student ID." };
  }
  const summary = await getStudentRecruitmentHistory(studentId);
  return { success: true, data: summary };
}

export async function getDriveRoundEditorDataAction(
  driveId: string,
  studentId: string
): Promise<ActionResult<DriveRoundEditorData>> {
  await requireStaff();
  if (!isUuid(driveId) || !isUuid(studentId)) {
    return { success: false, error: "Invalid drive or student ID." };
  }
  const data = await getDriveRoundEditorData(driveId, studentId);
  return { success: true, data };
}

export async function upsertDriveCellDecisionAction(input: {
  driveId: string;
  studentId: string;
  roundId: string;
  result: RoundResult;
  remarks?: string;
  advanceToNext?: boolean;
}): Promise<ActionResult> {
  const staff = await requireStaff();
  if (!isUuid(input.driveId) || !isUuid(input.studentId) || !isUuid(input.roundId)) {
    return { success: false, error: "Invalid drive, student, or round ID." };
  }
  const result = await upsertDriveCellDecision(input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error ?? "Failed to update round decision." };
  }

  revalidatePlacementCaches([
    CACHE_TAGS.recruitment,
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
    CACHE_TAGS.domains,
  ]);
  revalidatePath(`/recruitment/${input.driveId}`);
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
  revalidatePath("/master-data");
  revalidatePath("/domains");
  revalidatePath("/placed");
  revalidatePath("/non-placed");
  revalidatePath("/not-interested");
  revalidatePath("/japanese-training");
  revalidatePath("/cgpa");

  return { success: true };
}
