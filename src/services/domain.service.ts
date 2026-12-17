import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DomainMatchMode, PlacementStatus, Section } from "@/constants";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingRpcError, markRpcMissing, shouldSkipMissingRpc } from "@/lib/supabase/rpc";
import { createClient } from "@/lib/supabase/server";
import { sanitizePostgrestSearch } from "@/lib/security/sanitize";
import type { Database } from "@/types/database";
import {
  domainSchema,
  studentDomainsUpdateSchema,
  type DomainInput,
  type StudentDomainsUpdateInput,
} from "@/lib/validations/recruitment";
import { toPublicDbError } from "@/lib/errors";

export interface DomainItem {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  studentCount: number;
  eligibleCount: number;
}

export interface StudentDomainRow {
  id: string;
  registerNo: string;
  rollNo: string | null;
  name: string;
  section: Section;
  status: PlacementStatus;
  cgpa: number | null;
  tenthPercent: number | null;
  twelfthPercent: number | null;
  diplomaPercent: number | null;
  standingArrears: number;
  historyOfArrear: number;
  mobileNo: string | null;
  officialEmail: string | null;
  personalEmail: string | null;
  skills: string[];
  domains: Array<{ id: string; name: string }>;
}

export interface DomainStudentFilterOptions {
  domainIds?: string[];
  matchMode?: DomainMatchMode;
  section?: Section | "ALL";
  minCgpa?: number;
  maxArrears?: number;
  skills?: string[];
  statuses?: PlacementStatus[];
  search?: string;
}

export async function fetchDomainsWithClient(
  supabase: SupabaseClient<Database>,
  batchId?: string
): Promise<DomainItem[]> {
  const rpcName = "list_domain_counts";
  let rpcData: unknown = null;
  let rpcError: { code?: string; message?: string } | null = null;

  if (!shouldSkipMissingRpc(rpcName)) {
    const res = await supabase.rpc(rpcName, {
      p_batch_id: batchId ?? null,
    });
    rpcData = res.data;
    rpcError = res.error;
    if (rpcError && isMissingRpcError(rpcError)) {
      markRpcMissing(rpcName);
    }
  }

  if (!rpcError && Array.isArray(rpcData)) {
    return rpcData as unknown as DomainItem[];
  }

  if (rpcError && !isMissingRpcError(rpcError)) {
    // Fall through to standard queries
  }

  let assignmentsQuery = supabase.from("student_domains").select(
    `
        domain_id,
        student_id,
        students!inner (
          id,
          batch_id,
          student_status ( status )
        )
      `
  );

  if (batchId) {
    assignmentsQuery = assignmentsQuery.eq("students.batch_id", batchId);
  }

  const [domainsRes, assignmentsRes] = await Promise.all([
    supabase
      .from("domains")
      .select("id, name, description, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    assignmentsQuery,
  ]);

  if (domainsRes.error || !domainsRes.data) {
    return [];
  }

  const totalByDomain = new Map<string, Set<string>>();
  const eligibleByDomain = new Map<string, Set<string>>();

  if (!assignmentsRes.error && assignmentsRes.data) {
    for (const row of assignmentsRes.data) {
      const student = Array.isArray(row.students) ? row.students[0] : row.students;
      if (!student) continue;
      if (batchId && student.batch_id !== batchId) continue;

      const statusObj = Array.isArray(student.student_status)
        ? student.student_status[0]
        : student.student_status;
      const status = statusObj?.status ?? "non_placed";

      if (!totalByDomain.has(row.domain_id)) {
        totalByDomain.set(row.domain_id, new Set());
      }
      totalByDomain.get(row.domain_id)!.add(row.student_id);

      if (status === "non_placed" || status === "interested") {
        if (!eligibleByDomain.has(row.domain_id)) {
          eligibleByDomain.set(row.domain_id, new Set());
        }
        eligibleByDomain.get(row.domain_id)!.add(row.student_id);
      }
    }
  }

  return domainsRes.data.map((d) => ({
    id: d.id,
    name: d.name,
    description: d.description,
    isActive: d.is_active,
    studentCount: totalByDomain.get(d.id)?.size ?? 0,
    eligibleCount: eligibleByDomain.get(d.id)?.size ?? 0,
  }));
}

const getCachedDomains = unstable_cache(
  async (batchIdKey: string) =>
    fetchDomainsWithClient(createAdminClient(), batchIdKey === "__all__" ? undefined : batchIdKey),
  ["domains-list-v1"],
  { revalidate: 60, tags: [CACHE_TAGS.domains] }
);

export async function listDomains(batchId?: string): Promise<DomainItem[]> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      return await getCachedDomains(batchId ?? "__all__");
    } catch {
      // Fall back to caller session client
    }
  }
  return fetchDomainsWithClient(await createClient(), batchId);
}

export async function createDomain(
  input: DomainInput,
  actorId: string
): Promise<{ success: boolean; data?: DomainItem; error?: string }> {
  const parsed = domainSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid domain" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("domains")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description || null,
      created_by: actorId,
    })
    .select("id, name, description, is_active")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return { success: false, error: "A domain with this name already exists." };
    }
    return { success: false, error: toPublicDbError(error, "Failed to create domain.") };
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DOMAIN_CREATED",
    entity_type: "domain",
    entity_id: data.id,
    details: { name: data.name },
  });

  return {
    success: true,
    data: {
      id: data.id,
      name: data.name,
      description: data.description,
      isActive: data.is_active,
      studentCount: 0,
      eligibleCount: 0,
    },
  };
}

export async function listStudentsWithDomains(
  batchId: string,
  filters: DomainStudentFilterOptions = {}
): Promise<StudentDomainRow[]> {
  const supabase = await createClient();

  const hasStatusFilter = Boolean(filters.statuses && filters.statuses.length > 0);
  const statusSelect = hasStatusFilter ? "student_status!inner ( status )" : "student_status ( status )";

  let query = supabase
    .from("students")
    .select(
      `
      id,
      register_no,
      roll_no,
      name,
      section,
      mobile_no,
      official_email,
      personal_email,
      skills,
      student_academics (
        tenth_percent,
        twelfth_percent,
        diploma_percent,
        cgpa,
        standing_arrears,
        history_of_arrear
      ),
      ${statusSelect},
      student_domains (
        domain_id,
        domains ( id, name )
      )
    `
    )
    .eq("batch_id", batchId)
    .order("section", { ascending: true })
    .order("register_no", { ascending: true });

  if (hasStatusFilter && filters.statuses) {
    query = query.in("student_status.status", filters.statuses);
  }

  if (filters.section && filters.section !== "ALL") {
    query = query.eq("section", filters.section);
  }

  if (filters.search?.trim()) {
    const term = sanitizePostgrestSearch(filters.search);
    if (term) {
      query = query.or(
        `name.ilike.%${term}%,register_no.ilike.%${term}%,roll_no.ilike.%${term}%`
      );
    }
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  const requiredDomainIds = filters.domainIds ?? [];
  const matchMode = filters.matchMode ?? "ANY";
  const requiredSkills = (filters.skills ?? [])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const rows: StudentDomainRow[] = [];

  for (const row of data) {
    const acad = Array.isArray(row.student_academics)
      ? row.student_academics[0]
      : row.student_academics;
    const statusObj = Array.isArray(row.student_status)
      ? row.student_status[0]
      : row.student_status;
    const status = (statusObj?.status ?? "non_placed") as PlacementStatus;

    if (filters.statuses && filters.statuses.length > 0 && !filters.statuses.includes(status)) {
      continue;
    }

    const cgpa = acad?.cgpa ?? null;
    if (filters.minCgpa !== undefined && (cgpa === null || cgpa < filters.minCgpa)) {
      continue;
    }

    const standingArrears = acad?.standing_arrears ?? 0;
    if (filters.maxArrears !== undefined && standingArrears > filters.maxArrears) {
      continue;
    }

    const domainLinks = Array.isArray(row.student_domains) ? row.student_domains : [];
    const domains: Array<{ id: string; name: string }> = [];
    const studentDomainIdSet = new Set<string>();

    for (const link of domainLinks) {
      const dom = Array.isArray(link.domains) ? link.domains[0] : link.domains;
      if (dom) {
        domains.push({ id: dom.id, name: dom.name });
        studentDomainIdSet.add(dom.id);
      }
    }

    if (requiredDomainIds.length > 0) {
      const matches =
        matchMode === "ALL"
          ? requiredDomainIds.every((id) => studentDomainIdSet.has(id))
          : requiredDomainIds.some((id) => studentDomainIdSet.has(id));
      if (!matches) continue;
    }

    const skills = row.skills ?? [];
    if (requiredSkills.length > 0) {
      const lowerSkills = skills.map((s) => s.toLowerCase());
      const hasSkill = requiredSkills.some((req) =>
        lowerSkills.some((sk) => sk.includes(req))
      );
      if (!hasSkill) continue;
    }

    rows.push({
      id: row.id,
      registerNo: row.register_no,
      rollNo: row.roll_no,
      name: row.name,
      section: row.section,
      status,
      cgpa,
      tenthPercent: acad?.tenth_percent ?? null,
      twelfthPercent: acad?.twelfth_percent ?? null,
      diplomaPercent: acad?.diploma_percent ?? null,
      standingArrears,
      historyOfArrear: acad?.history_of_arrear ?? 0,
      mobileNo: row.mobile_no,
      officialEmail: row.official_email,
      personalEmail: row.personal_email,
      skills,
      domains: domains.sort((a, b) => a.name.localeCompare(b.name)),
    });
  }

  return rows;
}

export async function updateStudentDomains(
  input: StudentDomainsUpdateInput,
  actorId: string
): Promise<{ success: boolean; error?: string }> {
  const parsed = studentDomainsUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { studentId, domainIds, skills } = parsed.data;

  const { error: delError } = await supabase
    .from("student_domains")
    .delete()
    .eq("student_id", studentId);

  if (delError) {
    return { success: false, error: toPublicDbError(delError, "Unable to save changes. Please try again.") };
  }

  if (domainIds.length > 0) {
    const uniqueIds = Array.from(new Set(domainIds));
    const { error: insError } = await supabase.from("student_domains").insert(
      uniqueIds.map((domainId) => ({
        student_id: studentId,
        domain_id: domainId,
        assigned_by: actorId,
      }))
    );
    if (insError) {
      return { success: false, error: toPublicDbError(insError, "Unable to save changes. Please try again.") };
    }
  }

  if (skills !== undefined) {
    const cleanedSkills = Array.from(
      new Set(skills.map((s) => s.trim()).filter(Boolean))
    );
    const { error: skillErr } = await supabase
      .from("students")
      .update({ skills: cleanedSkills })
      .eq("id", studentId);
    if (skillErr) {
      return { success: false, error: toPublicDbError(skillErr, "Unable to save changes. Please try again.") };
    }
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "STUDENT_DOMAINS_UPDATED",
    entity_type: "student",
    entity_id: studentId,
    details: { domain_count: domainIds.length, skills_updated: skills !== undefined },
  });

  return { success: true };
}
