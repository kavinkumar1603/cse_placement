"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import {
  DOMAIN_MATCH_MODES,
  PLACEMENT_STATUSES,
  SECTIONS,
  type DomainMatchMode,
  type PlacementStatus,
  type Section,
} from "@/constants";
import { requireStaff } from "@/lib/permissions";
import type {
  DomainInput,
  StudentDomainsUpdateInput,
} from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import {
  createDomain,
  listDomains,
  listStudentsWithDomains,
  updateStudentDomains,
  type DomainItem,
  type StudentDomainRow,
} from "@/services/domain.service";

export interface ActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function createDomainAction(
  input: DomainInput
): Promise<ActionResult<DomainItem>> {
  const staff = await requireStaff();
  const result = await createDomain(input, staff.userId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePlacementCaches([CACHE_TAGS.domains, CACHE_TAGS.recruitment]);
  revalidatePath("/domains");
  revalidatePath("/recruitment");
  revalidatePath("/dashboard");
  return { success: true, data: result.data };
}

export async function updateStudentDomainsAction(
  input: StudentDomainsUpdateInput
): Promise<ActionResult<{ domains: DomainItem[] }>> {
  const staff = await requireStaff();
  const [result, activeBatch] = await Promise.all([
    updateStudentDomains(input, staff.userId),
    getActiveBatch(),
  ]);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePlacementCaches([CACHE_TAGS.domains, CACHE_TAGS.recruitment]);
  const domains = await listDomains(activeBatch?.id);
  revalidatePath("/domains");
  revalidatePath("/non-placed");
  revalidatePath("/placed");
  revalidatePath("/recruitment");
  revalidatePath("/dashboard");
  return { success: true, data: { domains } };
}

const domainFilterSchema = z.object({
  domainIds: z.array(z.string().uuid()).max(50).optional(),
  matchMode: z.enum(DOMAIN_MATCH_MODES).optional(),
  section: z.union([z.enum(SECTIONS), z.literal("ALL")]).optional(),
  minCgpa: z.number().min(0).max(10).optional(),
  maxArrears: z.number().int().min(0).max(50).optional(),
  skills: z.array(z.string().max(60)).max(30).optional(),
  statuses: z.array(z.enum(PLACEMENT_STATUSES)).max(10).optional(),
  search: z.string().max(100).optional(),
});

export async function filterStudentsByDomainAction(filters: {
  domainIds?: string[];
  matchMode?: DomainMatchMode;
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
    return { success: false, error: "Invalid domain filter parameters." };
  }
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch found." };
  }
  const rows = await listStudentsWithDomains(activeBatch.id, parsed.data);
  return { success: true, data: rows };
}

export async function listDomainsAction(): Promise<ActionResult<DomainItem[]>> {
  await requireStaff();
  const activeBatch = await getActiveBatch();
  const domains = await listDomains(activeBatch?.id);
  return { success: true, data: domains };
}
