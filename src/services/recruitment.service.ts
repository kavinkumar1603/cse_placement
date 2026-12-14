import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DomainMatchMode,
  DriveStatus,
  PlacementStatus,
  RoundResult,
  Section,
} from "@/constants";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingRpcError, markRpcMissing, shouldSkipMissingRpc } from "@/lib/supabase/rpc";
import { createClient } from "@/lib/supabase/server";
import { fetchDomainsWithClient, type DomainItem } from "@/services/domain.service";
import type { Database } from "@/types/database";
import {
  addDriveApplicantsSchema,
  recruitmentDriveSchema,
  recruitmentRoundSchema,
  roundResultUpdateSchema,
  type AddDriveApplicantsInput,
  type RecruitmentDriveInput,
  type RecruitmentRoundInput,
  type RoundResultUpdateInput,
} from "@/lib/validations/recruitment";

export interface RecruitmentDriveSummary {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  jobRole: string;
  packageAmount: number | null;
  packageUnit: string;
  packageRaw: string | null;
  driveDate: string | null;
  status: DriveStatus;
  domainMatchMode: DomainMatchMode;
  minCgpa: number | null;
  maxArrears: number | null;
  allowedSections: Section[];
  requiredDomains: Array<{ id: string; name: string }>;
  roundsCount: number;
  applicantsCount: number;
  selectedCount: number;
  eliminatedCount: number;
  inProgressCount: number;
}

export interface RecruitmentRoundItem {
  id: string;
  driveId: string;
  name: string;
  roundOrder: number;
  description: string | null;
  hasDependentResults: boolean;
}

export interface RoundHistoryEntry {
  id: string;
  roundId: string;
  roundName: string;
  roundOrder: number;
  result: RoundResult;
  remarks: string | null;
  recordedAt: string;
}

export interface DriveApplicationRow {
  id: string;
  driveId: string;
  studentId: string;
  studentName: string;
  registerNo: string;
  rollNo: string | null;
  section: Section;
  cgpa: number | null;
  overallStatus: PlacementStatus;
  currentRoundId: string | null;
  currentRoundName: string | null;
  currentRoundOrder: number | null;
  currentResult: RoundResult;
  eliminatedRoundId: string | null;
  eliminatedRoundName: string | null;
  eliminatedAt: string | null;
  selectedAt: string | null;
  remarks: string | null;
  addedAt: string;
  updatedAt: string;
  history: RoundHistoryEntry[];
}

export interface RecruitmentDriveDetail extends RecruitmentDriveSummary {
  description: string | null;
  rounds: RecruitmentRoundItem[];
  applications: DriveApplicationRow[];
}

export interface StudentCompanyParticipation {
  applicationId: string;
  driveId: string;
  driveTitle: string;
  companyId: string;
  companyName: string;
  jobRole: string;
  packageDisplay: string;
  addedAt: string;
  updatedAt: string;
  roundsAttended: number;
  currentRoundName: string | null;
  finalResult: RoundResult;
  eliminatedRoundName: string | null;
  eliminatedAt: string | null;
  selectedAt: string | null;
  remarks: string | null;
  roundHistory: RoundHistoryEntry[];
}

export interface StudentRecruitmentHistorySummary {
  totalCompaniesAttended: number;
  inProgressCount: number;
  eliminatedCount: number;
  finalSelectionsCount: number;
  totalRoundsAttended: number;
  participations: StudentCompanyParticipation[];
}

export interface RecruitmentDashboardStats {
  activeDrivesCount: number;
  totalApplications: number;
  uniqueStudentsInRecruitment: number;
  totalEliminations: number;
  roundWiseSelections: Array<{ roundName: string; clearedCount: number; selectedCount: number }>;
  companyWiseFinalSelections: Array<{ companyName: string; selectedCount: number }>;
}

const DEFAULT_ROUNDS = [
  "Profile Shortlisting",
  "Online Assessment",
  "Technical Round 1",
  "HR Interview",
  "Final Selection",
];

function formatPackageDisplay(
  amount: number | null,
  unit: string,
  raw: string | null
): string {
  if (amount !== null) return `${amount} ${unit}`;
  return raw ?? "—";
}

export async function listRecruitmentDrives(
  batchId: string,
  supabaseClient?: SupabaseClient<Database>
): Promise<RecruitmentDriveSummary[]> {
  const supabase = supabaseClient ?? (await createClient());
  const rpcName = "list_recruitment_drive_summaries";
  let rpcData: unknown = null;
  let rpcError: { code?: string; message?: string } | null = null;

  if (!shouldSkipMissingRpc(rpcName)) {
    const res = await supabase.rpc(rpcName, { p_batch_id: batchId });
    rpcData = res.data;
    rpcError = res.error;
    if (rpcError && isMissingRpcError(rpcError)) {
      markRpcMissing(rpcName);
    }
  }

  if (!rpcError && Array.isArray(rpcData)) {
    return rpcData as unknown as RecruitmentDriveSummary[];
  }

  if (rpcError && !isMissingRpcError(rpcError)) {
    // Fall through to standard query
  }

  const { data, error } = await supabase
    .from("recruitment_drives")
    .select(
      `
      id,
      company_id,
      title,
      job_role,
      package_amount,
      package_unit,
      package_raw,
      drive_date,
      status,
      domain_match_mode,
      min_cgpa,
      max_arrears,
      allowed_sections,
      companies ( name ),
      drive_required_domains (
        domains ( id, name )
      ),
      recruitment_rounds ( id ),
      drive_applications ( id, current_result )
    `
    )
    .eq("batch_id", batchId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const company = Array.isArray(row.companies) ? row.companies[0] : row.companies;
    const reqDomains = Array.isArray(row.drive_required_domains)
      ? row.drive_required_domains
      : [];
    const requiredDomains: Array<{ id: string; name: string }> = [];
    for (const link of reqDomains) {
      const dom = Array.isArray(link.domains) ? link.domains[0] : link.domains;
      if (dom) requiredDomains.push({ id: dom.id, name: dom.name });
    }

    const rounds = Array.isArray(row.recruitment_rounds) ? row.recruitment_rounds : [];
    const apps = Array.isArray(row.drive_applications) ? row.drive_applications : [];

    let selectedCount = 0;
    let eliminatedCount = 0;
    let inProgressCount = 0;

    for (const app of apps) {
      if (app.current_result === "FINALLY_SELECTED") selectedCount += 1;
      else if (app.current_result === "ELIMINATED" || app.current_result === "WITHDRAWN")
        eliminatedCount += 1;
      else inProgressCount += 1;
    }

    return {
      id: row.id,
      companyId: row.company_id,
      companyName: company?.name ?? "Unknown Company",
      title: row.title,
      jobRole: row.job_role,
      packageAmount: row.package_amount,
      packageUnit: row.package_unit,
      packageRaw: row.package_raw,
      driveDate: row.drive_date,
      status: row.status as DriveStatus,
      domainMatchMode: row.domain_match_mode as DomainMatchMode,
      minCgpa: row.min_cgpa,
      maxArrears: row.max_arrears,
      allowedSections: (row.allowed_sections ?? ["A", "B", "C", "D"]) as Section[],
      requiredDomains: requiredDomains.sort((a, b) => a.name.localeCompare(b.name)),
      roundsCount: rounds.length,
      applicantsCount: apps.length,
      selectedCount,
      eliminatedCount,
      inProgressCount,
    };
  });
}

export async function getRecruitmentDriveDetail(
  driveId: string
): Promise<RecruitmentDriveDetail | null> {
  const supabase = await createClient();

  const [driveRes, roundsRes, appsRes] = await Promise.all([
    supabase
      .from("recruitment_drives")
      .select(
        `
      id,
      company_id,
      title,
      job_role,
      package_amount,
      package_unit,
      package_raw,
      drive_date,
      status,
      domain_match_mode,
      min_cgpa,
      max_arrears,
      allowed_sections,
      description,
      companies ( name ),
      drive_required_domains (
        domains ( id, name )
      )
    `
      )
      .eq("id", driveId)
      .maybeSingle(),
    supabase
      .from("recruitment_rounds")
      .select("id, drive_id, name, round_order, description")
      .eq("drive_id", driveId)
      .order("round_order", { ascending: true }),
    supabase
      .from("drive_applications")
      .select(
        `
        id,
        drive_id,
        student_id,
        current_round_id,
        current_result,
        eliminated_round_id,
        eliminated_at,
        selected_at,
        remarks,
        created_at,
        updated_at,
        students!inner (
          id,
          name,
          register_no,
          roll_no,
          section,
          student_academics ( cgpa ),
          student_status ( status )
        ),
        round_results_history (
          id,
          round_id,
          result,
          remarks,
          recorded_at
        )
      `
      )
      .eq("drive_id", driveId)
      .order("created_at", { ascending: true }),
  ]);

  const drive = driveRes.data;
  if (driveRes.error || !drive) {
    return null;
  }

  const rawRounds = roundsRes.data ?? [];
  const rawApps = appsRes.data ?? [];

  const historyByApp = new Map<string, RoundHistoryEntry[]>();
  const roundsWithDeps = new Set<string>();
  const roundMap = new Map(rawRounds.map((r) => [r.id, r]));

  for (const a of rawApps) {
    if (a.current_round_id) roundsWithDeps.add(a.current_round_id);
    if (a.eliminated_round_id) roundsWithDeps.add(a.eliminated_round_id);

    const rawHist = Array.isArray(a.round_results_history)
      ? a.round_results_history
      : a.round_results_history
        ? [a.round_results_history]
        : [];
    if (rawHist.length > 0) {
      const entries: RoundHistoryEntry[] = rawHist
        .map((h) => {
          roundsWithDeps.add(h.round_id);
          const r = roundMap.get(h.round_id);
          return {
            id: h.id,
            roundId: h.round_id,
            roundName: r?.name ?? "Round",
            roundOrder: r?.round_order ?? 0,
            result: h.result as RoundResult,
            remarks: h.remarks,
            recordedAt: h.recorded_at,
          };
        })
        .sort((x, y) => x.recordedAt.localeCompare(y.recordedAt));
      historyByApp.set(a.id, entries);
    }
  }

  const rounds: RecruitmentRoundItem[] = rawRounds.map((r) => ({
    id: r.id,
    driveId: r.drive_id,
    name: r.name,
    roundOrder: r.round_order,
    description: r.description,
    hasDependentResults: roundsWithDeps.has(r.id),
  }));

  let selectedCount = 0;
  let eliminatedCount = 0;
  let inProgressCount = 0;

  const applications: DriveApplicationRow[] = rawApps.map((a) => {
    const st = Array.isArray(a.students) ? a.students[0] : a.students;
    const acad = st?.student_academics
      ? Array.isArray(st.student_academics)
        ? st.student_academics[0]
        : st.student_academics
      : null;
    const statusObj = st?.student_status
      ? Array.isArray(st.student_status)
        ? st.student_status[0]
        : st.student_status
      : null;

    const currentRound = a.current_round_id ? roundMap.get(a.current_round_id) : null;
    const elimRound = a.eliminated_round_id ? roundMap.get(a.eliminated_round_id) : null;

    if (a.current_result === "FINALLY_SELECTED") selectedCount += 1;
    else if (a.current_result === "ELIMINATED" || a.current_result === "WITHDRAWN")
      eliminatedCount += 1;
    else inProgressCount += 1;

    return {
      id: a.id,
      driveId: a.drive_id,
      studentId: a.student_id,
      studentName: st?.name ?? "Unknown",
      registerNo: st?.register_no ?? "",
      rollNo: st?.roll_no ?? null,
      section: (st?.section ?? "A") as Section,
      cgpa: acad?.cgpa ?? null,
      overallStatus: (statusObj?.status ?? "non_placed") as PlacementStatus,
      currentRoundId: a.current_round_id,
      currentRoundName: currentRound?.name ?? null,
      currentRoundOrder: currentRound?.round_order ?? null,
      currentResult: a.current_result as RoundResult,
      eliminatedRoundId: a.eliminated_round_id,
      eliminatedRoundName: elimRound?.name ?? null,
      eliminatedAt: a.eliminated_at,
      selectedAt: a.selected_at,
      remarks: a.remarks,
      addedAt: a.created_at,
      updatedAt: a.updated_at,
      history: historyByApp.get(a.id) ?? [],
    };
  });

  const company = Array.isArray(drive.companies) ? drive.companies[0] : drive.companies;
  const reqDomains = Array.isArray(drive.drive_required_domains)
    ? drive.drive_required_domains
    : [];
  const requiredDomains: Array<{ id: string; name: string }> = [];
  for (const link of reqDomains) {
    const dom = Array.isArray(link.domains) ? link.domains[0] : link.domains;
    if (dom) requiredDomains.push({ id: dom.id, name: dom.name });
  }

  return {
    id: drive.id,
    companyId: drive.company_id,
    companyName: company?.name ?? "Unknown Company",
    title: drive.title,
    jobRole: drive.job_role,
    packageAmount: drive.package_amount,
    packageUnit: drive.package_unit,
    packageRaw: drive.package_raw,
    driveDate: drive.drive_date,
    status: drive.status as DriveStatus,
    domainMatchMode: drive.domain_match_mode as DomainMatchMode,
    minCgpa: drive.min_cgpa,
    maxArrears: drive.max_arrears,
    allowedSections: (drive.allowed_sections ?? ["A", "B", "C", "D"]) as Section[],
    description: drive.description,
    requiredDomains: requiredDomains.sort((a, b) => a.name.localeCompare(b.name)),
    roundsCount: rounds.length,
    applicantsCount: applications.length,
    selectedCount,
    eliminatedCount,
    inProgressCount,
    rounds,
    applications,
  };
}

export async function createRecruitmentDrive(
  batchId: string,
  input: RecruitmentDriveInput,
  actorId: string
): Promise<{ success: boolean; driveId?: string; error?: string }> {
  const parsed = recruitmentDriveSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid drive input" };
  }

  const supabase = await createClient();
  const d = parsed.data;
  const pkgAmount = d.packageAmount ? Number(d.packageAmount) : null;
  const pkgRaw = d.packageRaw || (pkgAmount !== null ? `${pkgAmount} ${d.packageUnit}` : null);

  const { data: drive, error } = await supabase
    .from("recruitment_drives")
    .insert({
      company_id: d.companyId,
      batch_id: batchId,
      title: d.title,
      job_role: d.jobRole,
      package_amount: pkgAmount,
      package_unit: d.packageUnit,
      package_raw: pkgRaw,
      drive_date: d.driveDate || null,
      status: d.status,
      domain_match_mode: d.domainMatchMode,
      min_cgpa: d.minCgpa ? Number(d.minCgpa) : null,
      max_arrears: d.maxArrears ? Number.parseInt(d.maxArrears, 10) : null,
      allowed_sections: d.allowedSections,
      description: d.description || null,
      created_by: actorId,
    })
    .select("id")
    .single();

  if (error || !drive) {
    return { success: false, error: error?.message ?? "Failed to create drive." };
  }

  if (d.requiredDomainIds.length > 0) {
    await supabase.from("drive_required_domains").insert(
      Array.from(new Set(d.requiredDomainIds)).map((domainId) => ({
        drive_id: drive.id,
        domain_id: domainId,
      }))
    );
  }

  const roundNames =
    d.initialRounds && d.initialRounds.length > 0 ? d.initialRounds : DEFAULT_ROUNDS;

  await supabase.from("recruitment_rounds").insert(
    roundNames.map((name, idx) => ({
      drive_id: drive.id,
      name,
      round_order: idx + 1,
    }))
  );

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DRIVE_CREATED",
    entity_type: "recruitment_drive",
    entity_id: drive.id,
    details: { title: d.title, job_role: d.jobRole },
  });

  return { success: true, driveId: drive.id };
}

export async function updateRecruitmentDrive(
  driveId: string,
  input: RecruitmentDriveInput,
  actorId: string
): Promise<{ success: boolean; error?: string }> {
  const parsed = recruitmentDriveSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid drive input" };
  }

  const supabase = await createClient();
  const d = parsed.data;
  const pkgAmount = d.packageAmount ? Number(d.packageAmount) : null;
  const pkgRaw = d.packageRaw || (pkgAmount !== null ? `${pkgAmount} ${d.packageUnit}` : null);

  const { error } = await supabase
    .from("recruitment_drives")
    .update({
      company_id: d.companyId,
      title: d.title,
      job_role: d.jobRole,
      package_amount: pkgAmount,
      package_unit: d.packageUnit,
      package_raw: pkgRaw,
      drive_date: d.driveDate || null,
      status: d.status,
      domain_match_mode: d.domainMatchMode,
      min_cgpa: d.minCgpa ? Number(d.minCgpa) : null,
      max_arrears: d.maxArrears ? Number.parseInt(d.maxArrears, 10) : null,
      allowed_sections: d.allowedSections,
      description: d.description || null,
    })
    .eq("id", driveId);

  if (error) {
    return { success: false, error: error.message };
  }

  await supabase.from("drive_required_domains").delete().eq("drive_id", driveId);

  if (d.requiredDomainIds.length > 0) {
    await supabase.from("drive_required_domains").insert(
      Array.from(new Set(d.requiredDomainIds)).map((domainId) => ({
        drive_id: driveId,
        domain_id: domainId,
      }))
    );
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DRIVE_UPDATED",
    entity_type: "recruitment_drive",
    entity_id: driveId,
    details: { title: d.title, domain_match_mode: d.domainMatchMode },
  });

  return { success: true };
}

export async function addRecruitmentRound(
  driveId: string,
  input: RecruitmentRoundInput
): Promise<{ success: boolean; error?: string }> {
  const parsed = recruitmentRoundSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid round" };
  }

  const supabase = await createClient();
  const { data: lastRound } = await supabase
    .from("recruitment_rounds")
    .select("round_order")
    .eq("drive_id", driveId)
    .order("round_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (lastRound?.round_order ?? 0) + 1;
  const { error } = await supabase.from("recruitment_rounds").insert({
    drive_id: driveId,
    name: parsed.data.name,
    round_order: nextOrder,
    description: parsed.data.description || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
}

export async function updateRecruitmentRound(
  roundId: string,
  input: RecruitmentRoundInput
): Promise<{ success: boolean; error?: string }> {
  const parsed = recruitmentRoundSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid round" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("recruitment_rounds")
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
    })
    .eq("id", roundId);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
}

export async function deleteRecruitmentRound(
  roundId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_recruitment_round", {
    p_round_id: roundId,
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
}

export async function reorderRecruitmentRounds(
  driveId: string,
  roundIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reorder_recruitment_rounds", {
    p_drive_id: driveId,
    p_round_ids: roundIds,
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
}

export async function addStudentsToDrive(
  input: AddDriveApplicantsInput,
  actorId: string
): Promise<{ success: boolean; addedCount?: number; skippedCount?: number; error?: string }> {
  const parsed = addDriveApplicantsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid selection" };
  }

  const supabase = await createClient();
  const { driveId, studentIds, allowPlaced } = parsed.data;

  const [firstRoundRes, existingRes, statusRes] = await Promise.all([
    supabase
      .from("recruitment_rounds")
      .select("id")
      .eq("drive_id", driveId)
      .order("round_order", { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("drive_applications")
      .select("student_id")
      .eq("drive_id", driveId),
    supabase
      .from("student_status")
      .select("student_id, status")
      .in("student_id", studentIds),
  ]);

  const existingSet = new Set((existingRes.data ?? []).map((r) => r.student_id));
  const statusMap = new Map((statusRes.data ?? []).map((r) => [r.student_id, r.status]));

  const eligibleIds = Array.from(new Set(studentIds)).filter((id) => {
    if (existingSet.has(id)) return false;
    const st = statusMap.get(id) ?? "non_placed";
    if (!allowPlaced && st === "placed") return false;
    return true;
  });

  const skippedCount = studentIds.length - eligibleIds.length;
  if (eligibleIds.length === 0) {
    return {
      success: false,
      error: "All selected students are already in this drive or already placed.",
    };
  }

  const firstRoundId = firstRoundRes.data?.id ?? null;

  const { data: insertedApps, error } = await supabase
    .from("drive_applications")
    .insert(
      eligibleIds.map((studentId) => ({
        drive_id: driveId,
        student_id: studentId,
        current_round_id: firstRoundId,
        current_result: "PENDING" as const,
        added_by: actorId,
        updated_by: actorId,
      }))
    )
    .select("id");

  if (error) {
    return { success: false, error: error.message };
  }

  if (firstRoundId && insertedApps && insertedApps.length > 0) {
    await supabase.from("round_results_history").insert(
      insertedApps.map((app) => ({
        application_id: app.id,
        round_id: firstRoundId,
        result: "PENDING" as const,
        remarks: "Added to recruitment drive",
        recorded_by: actorId,
      }))
    );
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DRIVE_APPLICANTS_ADDED",
    entity_type: "recruitment_drive",
    entity_id: driveId,
    details: { added: eligibleIds.length, skipped: skippedCount },
  });

  return { success: true, addedCount: eligibleIds.length, skippedCount };
}

export async function updateDriveRoundResults(
  input: RoundResultUpdateInput,
  actorId: string
): Promise<{
  success: boolean;
  updated?: number;
  finallySelected?: number;
  error?: string;
}> {
  const parsed = roundResultUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid round update" };
  }

  const supabase = await createClient();
  const d = parsed.data;
  const { data, error } = await supabase.rpc("update_drive_round_results", {
    p_drive_id: d.driveId,
    p_application_ids: d.applicationIds,
    p_round_id: d.roundId,
    p_result: d.result,
    p_remarks: d.remarks || null,
    p_advance_to_next: d.advanceToNext,
    p_actor_id: actorId,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const resObj = (data ?? {}) as { updated?: number; finally_selected?: number };
  return {
    success: true,
    updated: resObj.updated ?? 0,
    finallySelected: resObj.finally_selected ?? 0,
  };
}

export async function getStudentRecruitmentHistory(
  studentId: string
): Promise<StudentRecruitmentHistorySummary> {
  const supabase = await createClient();

  const { data: apps, error } = await supabase
    .from("drive_applications")
    .select(
      `
      id,
      drive_id,
      current_round_id,
      current_result,
      eliminated_round_id,
      eliminated_at,
      selected_at,
      remarks,
      created_at,
      updated_at,
      recruitment_drives!inner (
        id,
        title,
        job_role,
        package_amount,
        package_unit,
        package_raw,
        company_id,
        companies ( name ),
        recruitment_rounds ( id, name, round_order )
      ),
      round_results_history (
        id,
        round_id,
        result,
        remarks,
        recorded_at
      )
    `
    )
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });

  if (error || !apps || apps.length === 0) {
    return {
      totalCompaniesAttended: 0,
      inProgressCount: 0,
      eliminatedCount: 0,
      finalSelectionsCount: 0,
      totalRoundsAttended: 0,
      participations: [],
    };
  }

  let inProgressCount = 0;
  let eliminatedCount = 0;
  let finalSelectionsCount = 0;
  let totalRoundsAttended = 0;

  const participations: StudentCompanyParticipation[] = apps.map((app) => {
    const drive = Array.isArray(app.recruitment_drives)
      ? app.recruitment_drives[0]
      : app.recruitment_drives;
    const company = drive?.companies
      ? Array.isArray(drive.companies)
        ? drive.companies[0]
        : drive.companies
      : null;
    const rounds = (
      Array.isArray(drive?.recruitment_rounds) ? drive.recruitment_rounds : []
    ) as Array<{ id: string; name: string; round_order: number }>;
    const roundMap = new Map(rounds.map((r) => [r.id, r]));

    const rawHist = Array.isArray(app.round_results_history)
      ? app.round_results_history
      : app.round_results_history
        ? [app.round_results_history]
        : [];
    const roundHistory: RoundHistoryEntry[] = rawHist
      .map((h) => {
        const r = roundMap.get(h.round_id);
        return {
          id: h.id,
          roundId: h.round_id,
          roundName: r?.name ?? "Round",
          roundOrder: r?.round_order ?? 0,
          result: h.result as RoundResult,
          remarks: h.remarks,
          recordedAt: h.recorded_at,
        };
      })
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));

    const distinctRounds = new Set(roundHistory.map((h) => h.roundId));
    const roundsAttended = Math.max(distinctRounds.size, app.current_round_id ? 1 : 0);
    totalRoundsAttended += roundsAttended;

    if (app.current_result === "FINALLY_SELECTED") finalSelectionsCount += 1;
    else if (app.current_result === "ELIMINATED") eliminatedCount += 1;
    else if (app.current_result !== "WITHDRAWN") inProgressCount += 1;

    const currentRound = app.current_round_id ? roundMap.get(app.current_round_id) : null;
    const elimRound = app.eliminated_round_id ? roundMap.get(app.eliminated_round_id) : null;

    return {
      applicationId: app.id,
      driveId: app.drive_id,
      driveTitle: drive?.title ?? "Recruitment Drive",
      companyId: drive?.company_id ?? "",
      companyName: company?.name ?? "Company",
      jobRole: drive?.job_role ?? "",
      packageDisplay: formatPackageDisplay(
        drive?.package_amount ?? null,
        drive?.package_unit ?? "LPA",
        drive?.package_raw ?? null
      ),
      addedAt: app.created_at,
      updatedAt: app.updated_at,
      roundsAttended,
      currentRoundName: currentRound?.name ?? null,
      finalResult: app.current_result as RoundResult,
      eliminatedRoundName: elimRound?.name ?? null,
      eliminatedAt: app.eliminated_at,
      selectedAt: app.selected_at,
      remarks: app.remarks,
      roundHistory,
    };
  });

  return {
    totalCompaniesAttended: participations.length,
    inProgressCount,
    eliminatedCount,
    finalSelectionsCount,
    totalRoundsAttended,
    participations,
  };
}

export async function getRecruitmentDashboardStats(
  batchId: string
): Promise<RecruitmentDashboardStats> {
  const supabase = await createClient();

  const { data: drives } = await supabase
    .from("recruitment_drives")
    .select(
      `
      id,
      status,
      companies ( name ),
      recruitment_rounds ( id, name ),
      drive_applications ( id, student_id, current_result )
    `
    )
    .eq("batch_id", batchId);

  if (!drives || drives.length === 0) {
    return {
      activeDrivesCount: 0,
      totalApplications: 0,
      uniqueStudentsInRecruitment: 0,
      totalEliminations: 0,
      roundWiseSelections: [],
      companyWiseFinalSelections: [],
    };
  }

  let activeDrivesCount = 0;
  let totalApplications = 0;
  let totalEliminations = 0;
  const activeStudentIds = new Set<string>();
  const allAppIds: string[] = [];
  const roundNameById = new Map<string, string>();
  const companySelectedMap = new Map<string, number>();

  for (const d of drives) {
    if (d.status === "active") activeDrivesCount += 1;
    const company = Array.isArray(d.companies) ? d.companies[0] : d.companies;
    const companyName = company?.name ?? "Unknown";

    const roundsList = (
      Array.isArray(d.recruitment_rounds) ? d.recruitment_rounds : []
    ) as Array<{ id: string; name: string }>;
    for (const r of roundsList) {
      roundNameById.set(r.id, r.name);
    }

    const appList = (
      Array.isArray(d.drive_applications) ? d.drive_applications : []
    ) as Array<{ id: string; student_id: string; current_result: string }>;
    for (const app of appList) {
      totalApplications += 1;
      allAppIds.push(app.id);
      if (app.current_result === "ELIMINATED") {
        totalEliminations += 1;
      } else if (app.current_result === "FINALLY_SELECTED") {
        companySelectedMap.set(
          companyName,
          (companySelectedMap.get(companyName) ?? 0) + 1
        );
      } else if (app.current_result !== "WITHDRAWN") {
        activeStudentIds.add(app.student_id);
      }
    }
  }

  const roundCounts = new Map<string, { clearedCount: number; selectedCount: number }>();

  if (allAppIds.length > 0) {
    const { data: hist } = await supabase
      .from("round_results_history")
      .select("round_id, result")
      .in("application_id", allAppIds)
      .in("result", ["CLEARED", "FINALLY_SELECTED"]);

    for (const h of hist ?? []) {
      const name = roundNameById.get(h.round_id) ?? "Round";
      const entry = roundCounts.get(name) ?? { clearedCount: 0, selectedCount: 0 };
      if (h.result === "CLEARED") entry.clearedCount += 1;
      if (h.result === "FINALLY_SELECTED") entry.selectedCount += 1;
      roundCounts.set(name, entry);
    }
  }

  return {
    activeDrivesCount,
    totalApplications,
    uniqueStudentsInRecruitment: activeStudentIds.size,
    totalEliminations,
    roundWiseSelections: Array.from(roundCounts.entries()).map(([roundName, counts]) => ({
      roundName,
      ...counts,
    })),
    companyWiseFinalSelections: Array.from(companySelectedMap.entries()).map(
      ([companyName, selectedCount]) => ({ companyName, selectedCount })
    ),
  };
}

export interface RecruitmentDashboardOverviewBundle {
  stats: RecruitmentDashboardStats;
  drives: RecruitmentDriveSummary[];
  domains: DomainItem[];
}

async function fetchRecruitmentDashboardOverviewWithClient(
  supabase: SupabaseClient<Database>,
  batchId: string
): Promise<RecruitmentDashboardOverviewBundle> {
  const rpcName = "get_recruitment_dashboard_overview";
  let data: unknown = null;
  let error: { code?: string; message?: string } | null = null;

  if (!shouldSkipMissingRpc(rpcName)) {
    const res = await supabase.rpc(rpcName, { p_batch_id: batchId });
    data = res.data;
    error = res.error;
    if (error && isMissingRpcError(error)) {
      markRpcMissing(rpcName);
    }
  }

  if (!error && data && typeof data === "object" && !Array.isArray(data)) {
    const payload = data as Partial<RecruitmentDashboardOverviewBundle>;
    if (payload.stats && Array.isArray(payload.drives) && Array.isArray(payload.domains)) {
      return {
        stats: payload.stats,
        drives: payload.drives,
        domains: payload.domains,
      };
    }
  }

  if (error && !isMissingRpcError(error)) {
    // Fall through to standard queries
  }

  const [drivesRes, domains] = await Promise.all([
    supabase
      .from("recruitment_drives")
      .select(
        `
        id,
        company_id,
        title,
        job_role,
        package_amount,
        package_unit,
        package_raw,
        drive_date,
        status,
        domain_match_mode,
        min_cgpa,
        max_arrears,
        allowed_sections,
        companies ( name ),
        drive_required_domains (
          domains ( id, name )
        ),
        recruitment_rounds ( id, name ),
        drive_applications ( id, student_id, current_result )
      `
      )
      .eq("batch_id", batchId)
      .order("created_at", { ascending: false }),
    fetchDomainsWithClient(supabase, batchId),
  ]);

  const rows = drivesRes.data ?? [];
  let activeDrivesCount = 0;
  let totalApplications = 0;
  let totalEliminations = 0;
  const activeStudentIds = new Set<string>();
  const allAppIds: string[] = [];
  const roundNameById = new Map<string, string>();
  const companySelectedMap = new Map<string, number>();

  const drives: RecruitmentDriveSummary[] = rows.map((row) => {
    if (row.status === "active") activeDrivesCount += 1;
    const company = Array.isArray(row.companies) ? row.companies[0] : row.companies;
    const companyName = company?.name ?? "Unknown Company";

    const reqDomains = Array.isArray(row.drive_required_domains)
      ? row.drive_required_domains
      : [];
    const requiredDomains: Array<{ id: string; name: string }> = [];
    for (const link of reqDomains) {
      const dom = Array.isArray(link.domains) ? link.domains[0] : link.domains;
      if (dom) requiredDomains.push({ id: dom.id, name: dom.name });
    }

    const rounds = (Array.isArray(row.recruitment_rounds) ? row.recruitment_rounds : []) as Array<{
      id: string;
      name: string;
    }>;
    for (const r of rounds) {
      roundNameById.set(r.id, r.name);
    }

    const apps = (
      Array.isArray(row.drive_applications) ? row.drive_applications : []
    ) as Array<{ id: string; student_id: string; current_result: string }>;

    let selectedCount = 0;
    let eliminatedCount = 0;
    let inProgressCount = 0;

    for (const app of apps) {
      totalApplications += 1;
      allAppIds.push(app.id);
      if (app.current_result === "FINALLY_SELECTED") {
        selectedCount += 1;
        companySelectedMap.set(companyName, (companySelectedMap.get(companyName) ?? 0) + 1);
      } else if (app.current_result === "ELIMINATED") {
        eliminatedCount += 1;
        totalEliminations += 1;
      } else if (app.current_result === "WITHDRAWN") {
        eliminatedCount += 1;
      } else {
        inProgressCount += 1;
        activeStudentIds.add(app.student_id);
      }
    }

    return {
      id: row.id,
      companyId: row.company_id,
      companyName,
      title: row.title,
      jobRole: row.job_role,
      packageAmount: row.package_amount,
      packageUnit: row.package_unit,
      packageRaw: row.package_raw,
      driveDate: row.drive_date,
      status: row.status as DriveStatus,
      domainMatchMode: row.domain_match_mode as DomainMatchMode,
      minCgpa: row.min_cgpa,
      maxArrears: row.max_arrears,
      allowedSections: (row.allowed_sections ?? ["A", "B", "C", "D"]) as Section[],
      requiredDomains: requiredDomains.sort((a, b) => a.name.localeCompare(b.name)),
      roundsCount: rounds.length,
      applicantsCount: apps.length,
      selectedCount,
      eliminatedCount,
      inProgressCount,
    };
  });

  const roundCounts = new Map<string, { clearedCount: number; selectedCount: number }>();
  if (allAppIds.length > 0) {
    const { data: hist } = await supabase
      .from("round_results_history")
      .select("round_id, result")
      .in("application_id", allAppIds)
      .in("result", ["CLEARED", "FINALLY_SELECTED"]);

    for (const h of hist ?? []) {
      const name = roundNameById.get(h.round_id) ?? "Round";
      const entry = roundCounts.get(name) ?? { clearedCount: 0, selectedCount: 0 };
      if (h.result === "CLEARED") entry.clearedCount += 1;
      if (h.result === "FINALLY_SELECTED") entry.selectedCount += 1;
      roundCounts.set(name, entry);
    }
  }

  return {
    stats: {
      activeDrivesCount,
      totalApplications,
      uniqueStudentsInRecruitment: activeStudentIds.size,
      totalEliminations,
      roundWiseSelections: Array.from(roundCounts.entries()).map(([roundName, counts]) => ({
        roundName,
        ...counts,
      })),
      companyWiseFinalSelections: Array.from(companySelectedMap.entries()).map(
        ([companyName, selectedCount]) => ({ companyName, selectedCount })
      ),
    },
    drives,
    domains,
  };
}

const getCachedRecruitmentDashboardOverview = unstable_cache(
  async (batchId: string) => fetchRecruitmentDashboardOverviewWithClient(createAdminClient(), batchId),
  ["recruitment-dashboard-overview-v1"],
  { revalidate: 60, tags: [CACHE_TAGS.recruitment, CACHE_TAGS.domains] }
);

export async function getRecruitmentDashboardOverview(
  batchId: string
): Promise<RecruitmentDashboardOverviewBundle> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      return await getCachedRecruitmentDashboardOverview(batchId);
    } catch {
      // Fall back to caller session client
    }
  }
  return fetchRecruitmentDashboardOverviewWithClient(await createClient(), batchId);
}

export interface CompanyRoundSheetRow {
  applicationId: string;
  driveId: string;
  driveTitle: string;
  companyId: string;
  companyName: string;
  jobRole: string;
  studentId: string;
  registerNo: string;
  rollNo: string | null;
  studentName: string;
  section: Section;
  cgpa: number | null;
  overallStatus: PlacementStatus;
  currentRoundName: string | null;
  currentRoundOrder: number | null;
  currentResult: RoundResult;
  eliminatedRoundName: string | null;
  eliminatedRoundOrder: number | null;
  eliminatedAt: string | null;
  selectedAt: string | null;
  remarks: string | null;
  updatedAt: string;
}

export interface CompanyRoundSheetFilters {
  company?: string;
  result?: RoundResult | "ALL";
  section?: Section | "ALL";
  search?: string;
}

export async function listCompanyRoundSheet(
  batchId: string,
  filters: CompanyRoundSheetFilters = {}
): Promise<CompanyRoundSheetRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("drive_applications")
    .select(
      `
      id,
      drive_id,
      student_id,
      current_result,
      eliminated_at,
      selected_at,
      remarks,
      updated_at,
      recruitment_drives!inner (
        id,
        batch_id,
        title,
        job_role,
        company_id,
        companies ( name )
      ),
      students!inner (
        id,
        register_no,
        roll_no,
        name,
        section,
        student_academics ( cgpa ),
        student_status ( status )
      ),
      current_round:recruitment_rounds!drive_applications_current_round_id_fkey ( name, round_order ),
      eliminated_round:recruitment_rounds!drive_applications_eliminated_round_id_fkey ( name, round_order )
    `
    )
    .eq("recruitment_drives.batch_id", batchId)
    .order("updated_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  let rows: CompanyRoundSheetRow[] = data.map((row) => {
    const drive = Array.isArray(row.recruitment_drives)
      ? row.recruitment_drives[0]
      : row.recruitment_drives;
    const company = drive?.companies
      ? Array.isArray(drive.companies)
        ? drive.companies[0]
        : drive.companies
      : null;
    const student = Array.isArray(row.students) ? row.students[0] : row.students;
    const acad = student?.student_academics
      ? Array.isArray(student.student_academics)
        ? student.student_academics[0]
        : student.student_academics
      : null;
    const statusObj = student?.student_status
      ? Array.isArray(student.student_status)
        ? student.student_status[0]
        : student.student_status
      : null;
    const curRound = Array.isArray(row.current_round)
      ? row.current_round[0]
      : row.current_round;
    const elimRound = Array.isArray(row.eliminated_round)
      ? row.eliminated_round[0]
      : row.eliminated_round;

    return {
      applicationId: row.id,
      driveId: row.drive_id,
      driveTitle: drive?.title ?? "Drive",
      companyId: drive?.company_id ?? "",
      companyName: company?.name ?? "Unknown Company",
      jobRole: drive?.job_role ?? "—",
      studentId: row.student_id,
      registerNo: student?.register_no ?? "",
      rollNo: student?.roll_no ?? null,
      studentName: student?.name ?? "Unknown Student",
      section: (student?.section ?? "A") as Section,
      cgpa: acad?.cgpa ?? null,
      overallStatus: (statusObj?.status ?? "non_placed") as PlacementStatus,
      currentRoundName: curRound?.name ?? null,
      currentRoundOrder: curRound?.round_order ?? null,
      currentResult: row.current_result as RoundResult,
      eliminatedRoundName: elimRound?.name ?? null,
      eliminatedRoundOrder: elimRound?.round_order ?? null,
      eliminatedAt: row.eliminated_at,
      selectedAt: row.selected_at,
      remarks: row.remarks,
      updatedAt: row.updated_at,
    };
  });

  if (filters.company && filters.company !== "ALL") {
    const target = filters.company.trim().toLowerCase();
    rows = rows.filter((r) => r.companyName.toLowerCase() === target);
  }

  if (filters.result && filters.result !== "ALL") {
    rows = rows.filter((r) => r.currentResult === filters.result);
  }

  if (filters.section && filters.section !== "ALL") {
    rows = rows.filter((r) => r.section === filters.section);
  }

  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.registerNo.toLowerCase().includes(q) ||
        (r.rollNo ?? "").toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.jobRole.toLowerCase().includes(q) ||
        (r.eliminatedRoundName ?? "").toLowerCase().includes(q) ||
        (r.currentRoundName ?? "").toLowerCase().includes(q) ||
        (r.remarks ?? "").toLowerCase().includes(q)
    );
  }

  return rows;
}
