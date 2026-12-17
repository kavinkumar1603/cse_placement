"use server";

import { revalidatePath } from "next/cache";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireAdmin } from "@/lib/permissions";
import {
  changeStaffRoleSchema,
  createBatchSchema,
  createStaffSchema,
  inviteStaffSchema,
  setActiveBatchSchema,
  toggleStaffActiveSchema,
  type CreateStaffInput,
  type InviteStaffInput,
} from "@/lib/validations/admin";
import {
  changeStaffRole,
  createBatch,
  createStaffUser,
  inviteStaffUser,
  setActiveBatch,
  setStaffActive,
} from "@/services/admin.service";
import type { StaffRole } from "@/types/auth";

export interface AdminActionResult {
  success: boolean;
  error?: string;
}

function revalidateStaffSettingsRoutes() {
  revalidatePath("/settings");
  revalidatePath("/audit-logs");
}

function revalidateActiveBatchRoutes() {
  revalidatePlacementCaches([
    CACHE_TAGS.batch,
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
    CACHE_TAGS.domains,
    CACHE_TAGS.recruitment,
  ]);
  revalidatePath("/settings");
  revalidatePath("/audit-logs");
  revalidatePath("/(dashboard)", "layout");
}

export async function createStaffAction(
  input: CreateStaffInput
): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = createStaffSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid user details.",
    };
  }

  try {
    await createStaffUser(parsed.data, admin.userId);
    revalidateStaffSettingsRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create user.",
    };
  }
}

export async function inviteStaffAction(
  input: InviteStaffInput
): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = inviteStaffSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid staff details.",
    };
  }

  try {
    await inviteStaffUser(parsed.data, admin.userId);
    revalidateStaffSettingsRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to invite staff.",
    };
  }
}

export async function toggleStaffActiveAction(
  staffId: string,
  isActive: boolean
): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = toggleStaffActiveSchema.safeParse({ staffId, isActive });

  if (!parsed.success) {
    return { success: false, error: "Invalid request." };
  }

  try {
    await setStaffActive(parsed.data.staffId, parsed.data.isActive, admin.userId);
    revalidateStaffSettingsRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update staff status.",
    };
  }
}

export async function changeStaffRoleAction(
  staffId: string,
  role: StaffRole
): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = changeStaffRoleSchema.safeParse({ staffId, role });

  if (!parsed.success) {
    return { success: false, error: "Invalid role selection." };
  }

  try {
    await changeStaffRole(parsed.data.staffId, parsed.data.role, admin.userId);
    revalidateStaffSettingsRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update role.",
    };
  }
}

export async function createBatchAction(
  batchYear: number
): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = createBatchSchema.safeParse({ batchYear });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid batch year.",
    };
  }

  try {
    await createBatch(parsed.data.batchYear, admin.userId);
    revalidateStaffSettingsRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create batch.",
    };
  }
}

export async function setActiveBatchAction(
  batchId: string
): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = setActiveBatchSchema.safeParse({ batchId });

  if (!parsed.success) {
    return { success: false, error: "Invalid batch ID." };
  }

  try {
    await setActiveBatch(parsed.data.batchId, admin.userId);
    revalidateActiveBatchRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to activate batch.",
    };
  }
}
