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
import { chunk, fetchAllRows } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";
import { fetchDomainsWithClient, type DomainItem } from "@/services/domain.service";
import type { Database } from "@/types/database";
import {
  addDriveApplicantsSchema,
  importDriveStudentsSchema,
  recruitmentDriveSchema,
  recruitmentRoundSchema,
  removeDriveApplicantsSchema,
  roundResultUpdateSchema,
  undoRoundUpdateSchema,
  type AddDriveApplicantsInput,
  type ImportDriveStudentsInput,
  type RecruitmentDriveInput,
  type RecruitmentRoundInput,
  type RemoveDriveApplicantsInput,
  type RoundResultSnapshot,
  type RoundResultUpdateInput,
  type UndoRoundUpdateInput,
} from "@/lib/validations/recruitment";
import { toPublicDbError } from "@/lib/errors";

export interface RecruitmentDriveSummary {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  jobRole: string;
  packageAmount: number | null;
  packageUnit: string;
  packageRaw: string | null;
  ctc: string | null;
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
      ctc,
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
      ctc: row.ctc ?? null,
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
      ctc,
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
    ctc: drive.ctc ?? null,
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
  const ctcVal = d.ctc?.trim() || null;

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
      ctc: ctcVal,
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
    return { success: false, error: toPublicDbError(error, "Failed to create drive.") };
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
  const ctcVal = d.ctc?.trim() || null;

  const { error } = await supabase
    .from("recruitment_drives")
    .update({
      company_id: d.companyId,
      title: d.title,
      job_role: d.jobRole,
      package_amount: pkgAmount,
      package_unit: d.packageUnit,
      package_raw: pkgRaw,
      ctc: ctcVal,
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
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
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
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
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
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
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
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
  }
  return { success: true };
}

export async function reorderRecruitmentRounds(
  driveId: string,
  roundIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  // The RPC shifts every round out of the way and then re-numbers only the ids
  // it is given, so a partial or foreign id list would leave rounds stranded
  // at round_order + 10000. Require an exact permutation of the drive's rounds.
  const { data: existingRounds, error: roundsError } = await supabase
    .from("recruitment_rounds")
    .select("id")
    .eq("drive_id", driveId);
  if (roundsError) {
    return { success: false, error: "Unable to load recruitment rounds." };
  }
  const existingIds = new Set((existingRounds ?? []).map((r) => r.id));
  const requestedIds = new Set(roundIds);
  if (
    requestedIds.size !== roundIds.length ||
    requestedIds.size !== existingIds.size ||
    roundIds.some((id) => !existingIds.has(id))
  ) {
    return {
      success: false,
      error: "Round order is out of date. Please refresh the page and try again.",
    };
  }

  const { error } = await supabase.rpc("reorder_recruitment_rounds", {
    p_drive_id: driveId,
    p_round_ids: roundIds,
  });
  if (error) {
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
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
  const { driveId, allowPlaced } = parsed.data;
  const studentIds = Array.from(new Set(parsed.data.studentIds));

  const { data: drive } = await supabase
    .from("recruitment_drives")
    .select("id, batch_id")
    .eq("id", driveId)
    .maybeSingle();
  if (!drive) {
    return { success: false, error: "Recruitment drive not found." };
  }

  const [firstRoundRes, existingRes, studentsRes] = await Promise.all([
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
    // Only students of the drive's own batch may be added to it.
    supabase
      .from("students")
      .select("id, student_status(status)")
      .eq("batch_id", drive.batch_id)
      .in("id", studentIds),
  ]);

  const existingSet = new Set((existingRes.data ?? []).map((r) => r.student_id));
  const statusMap = new Map<string, PlacementStatus>();
  for (const s of studentsRes.data ?? []) {
    const st = Array.isArray(s.student_status) ? s.student_status[0] : s.student_status;
    statusMap.set(s.id, (st?.status ?? "non_placed") as PlacementStatus);
  }

  const eligibleIds = studentIds.filter((id) => {
    if (existingSet.has(id)) return false;
    const st = statusMap.get(id);
    if (!st) return false; // not in this drive's batch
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
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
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

function resolveDriveRoundId(
  rounds: Array<{ id: string; name: string; round_order: number }>,
  rawRound: string | null | undefined
): string | null {
  if (rounds.length === 0) return null;
  const text = rawRound?.trim();
  if (!text) return rounds[0].id;

  const stripped = text.replace(/^\d+\.\s*/, "").trim().toLowerCase();
  const byName = rounds.find(
    (r) => r.name.trim().toLowerCase() === text.toLowerCase() || r.name.trim().toLowerCase() === stripped
  );
  if (byName) return byName.id;

  if (/^\d+$/.test(text)) {
    const order = Number.parseInt(text, 10);
    const byOrder = rounds.find((r) => r.round_order === order);
    if (byOrder) return byOrder.id;
  }

  return rounds[0].id;
}

export async function importStudentsToDriveFromExcel(
  batchId: string,
  input: ImportDriveStudentsInput,
  actorId: string
): Promise<{
  success: boolean;
  addedCount?: number;
  skippedCount?: number;
  createdStudentsCount?: number;
  rowErrors?: string[];
  error?: string;
}> {
  const parsed = importDriveStudentsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid import data" };
  }

  const supabase = await createClient();
  const { driveId, rows } = parsed.data;

  // Deduplicate by rollNo (last occurrence wins if repeated in file)
  const dedupMap = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const normalizedRoll = row.rollNo.trim().toUpperCase();
    dedupMap.set(normalizedRoll, {
      ...row,
      rollNo: normalizedRoll,
      registerNo: row.registerNo ? row.registerNo.trim().toUpperCase() : null,
      collegeMail: row.collegeMail.trim().toLowerCase(),
      personalMail: row.personalMail.trim().toLowerCase(),
    });
  }
  const uniqueRows = Array.from(dedupMap.values());

  const [roundsRes, studentsRes, existingAppsRes] = await Promise.all([
    supabase
      .from("recruitment_rounds")
      .select("id, name, round_order")
      .eq("drive_id", driveId)
      .order("round_order", { ascending: true }),
    supabase
      .from("students")
      .select(
        "id, register_no, roll_no, gender, dob, mobile_no, official_email, personal_email, student_academics(tenth_percent, twelfth_percent, diploma_percent, cgpa)"
      )
      .eq("batch_id", batchId),
    supabase
      .from("drive_applications")
      .select("student_id")
      .eq("drive_id", driveId),
  ]);

  const rounds = roundsRes.data ?? [];
  const existingStudents = studentsRes.data ?? [];
  const studentByReg = new Map<string, (typeof existingStudents)[number]>();
  const studentByRoll = new Map<string, (typeof existingStudents)[number]>();
  const studentByEmail = new Map<string, (typeof existingStudents)[number]>();
  const usedRollNos = new Set<string>();
  const usedRegNos = new Set<string>();

  for (const st of existingStudents) {
    const regKey = st.register_no.trim().toUpperCase();
    studentByReg.set(regKey, st);
    usedRegNos.add(regKey);
    if (st.roll_no) {
      const rollKey = st.roll_no.trim().toUpperCase();
      studentByRoll.set(rollKey, st);
      usedRollNos.add(rollKey);
    }
    if (st.official_email) {
      studentByEmail.set(st.official_email.trim().toLowerCase(), st);
    }
    if (st.personal_email) {
      studentByEmail.set(st.personal_email.trim().toLowerCase(), st);
    }
  }
  const existingDriveStudents = new Set((existingAppsRes.data ?? []).map((a) => a.student_id));

  const findMasterStudent = (row: (typeof uniqueRows)[number]) => {
    if (row.registerNo && studentByReg.has(row.registerNo)) {
      return studentByReg.get(row.registerNo)!;
    }
    if (studentByRoll.has(row.rollNo)) {
      return studentByRoll.get(row.rollNo)!;
    }
    if (studentByEmail.has(row.collegeMail)) {
      return studentByEmail.get(row.collegeMail)!;
    }
    if (studentByEmail.has(row.personalMail)) {
      return studentByEmail.get(row.personalMail)!;
    }
    return null;
  };

  const rowErrors: string[] = [];
  const resolvedStudentIds = new Map<string, string>();
  const newStudentPayloads: Array<{
    row: (typeof uniqueRows)[number];
    registerNo: string;
    rollNo: string | null;
  }> = [];

  for (const row of uniqueRows) {
    const matched = findMasterStudent(row);
    if (matched) {
      resolvedStudentIds.set(row.rollNo, matched.id);

      // Backfill any missing optional fields in Master DB if provided in Excel
      const studentPatch: Database["public"]["Tables"]["students"]["Update"] = {};
      if (!matched.gender && row.gender) studentPatch.gender = row.gender;
      if (!matched.dob && row.dob) studentPatch.dob = row.dob;
      if (!matched.mobile_no && row.mobileNo) studentPatch.mobile_no = row.mobileNo;
      if (!matched.official_email && row.collegeMail) studentPatch.official_email = row.collegeMail;
      if (!matched.personal_email && row.personalMail) studentPatch.personal_email = row.personalMail;
      if (Object.keys(studentPatch).length > 0) {
        await supabase.from("students").update(studentPatch).eq("id", matched.id);
      }

      const acad = Array.isArray(matched.student_academics)
        ? matched.student_academics[0]
        : matched.student_academics;
      const acadPatch: Database["public"]["Tables"]["student_academics"]["Update"] = {};
      if (acad) {
        if (acad.tenth_percent === null && row.tenthPercent !== null) {
          acadPatch.tenth_percent = row.tenthPercent;
        }
        if (acad.twelfth_percent === null && row.twelfthPercent !== null) {
          acadPatch.twelfth_percent = row.twelfthPercent;
        }
        if (acad.diploma_percent === null && row.diplomaPercent !== null) {
          acadPatch.diploma_percent = row.diplomaPercent;
        }
        if (acad.cgpa === null && row.cgpa !== null) {
          acadPatch.cgpa = row.cgpa;
        }
        if (Object.keys(acadPatch).length > 0) {
          await supabase.from("student_academics").update(acadPatch).eq("student_id", matched.id);
        }
      }
      continue;
    }

    const candidateReg = row.registerNo ?? row.rollNo;
    if (usedRegNos.has(candidateReg)) {
      rowErrors.push(`Register No "${candidateReg}" already exists in Master DB.`);
      continue;
    }
    usedRegNos.add(candidateReg);

    const safeRoll = !usedRollNos.has(row.rollNo) ? row.rollNo : null;
    if (!safeRoll) {
      rowErrors.push(
        `Roll No "${row.rollNo}" is already assigned to another student; created ${candidateReg} without duplicate Roll No.`
      );
    } else {
      usedRollNos.add(safeRoll);
    }
    newStudentPayloads.push({ row, registerNo: candidateReg, rollNo: safeRoll });
  }

  let createdStudentsCount = 0;
  if (newStudentPayloads.length > 0) {
    const { data: createdStudents, error: createErr } = await supabase
      .from("students")
      .insert(
        newStudentPayloads.map(({ row, registerNo, rollNo }) => ({
          batch_id: batchId,
          register_no: registerNo,
          roll_no: rollNo,
          name: row.studentName.trim(),
          section: row.section,
          gender: row.gender,
          dob: row.dob,
          mobile_no: row.mobileNo,
          official_email: row.collegeMail,
          personal_email: row.personalMail,
        }))
      )
      .select("id, register_no");

    if (createErr) {
      return {
        success: false,
        error: toPublicDbError(createErr, "Failed to create new students from the Excel file."),
      };
    }

    const createdList = createdStudents ?? [];
    createdStudentsCount = createdList.length;

    const payloadByReg = new Map(newStudentPayloads.map((p) => [p.registerNo, p.row]));
    for (const st of createdList) {
      const regKey = st.register_no.trim().toUpperCase();
      const matchedRow = payloadByReg.get(regKey);
      if (matchedRow) {
        resolvedStudentIds.set(matchedRow.rollNo, st.id);
      }
    }

    await Promise.all([
      supabase.from("student_academics").insert(
        createdList.map((st) => {
          const r = payloadByReg.get(st.register_no.trim().toUpperCase());
          return {
            student_id: st.id,
            tenth_percent: r?.tenthPercent ?? null,
            twelfth_percent: r?.twelfthPercent ?? null,
            diploma_percent: r?.diplomaPercent ?? null,
            cgpa: r?.cgpa ?? null,
          };
        })
      ),
      supabase.from("student_status").insert(
        createdList.map((st) => ({
          student_id: st.id,
          status: "non_placed" as const,
          updated_by: actorId,
        }))
      ),
    ]);
  }

  const nowIso = new Date().toISOString();
  const applicationsToInsert: Array<{
    drive_id: string;
    student_id: string;
    current_round_id: string | null;
    current_result: (typeof uniqueRows)[number]["currentResult"];
    eliminated_round_id: string | null;
    eliminated_at: string | null;
    selected_at: string | null;
    remarks: string | null;
    added_by: string;
    updated_by: string;
  }> = [];

  let skippedCount = 0;
  // Students whose imported result is FINALLY_SELECTED. They are inserted as
  // PENDING and then promoted through `update_drive_round_results`, which
  // atomically records the offer and marks the student as placed, exactly
  // like a manual final selection in the drive workspace.
  const finalSelectionRoundByStudent = new Map<string, string>();
  for (const row of uniqueRows) {
    const studentId = resolvedStudentIds.get(row.rollNo);
    if (!studentId) continue;

    // Two rows (e.g. different Roll Nos sharing an email) can resolve to the
    // same student; inserting both would violate unique (drive_id, student_id)
    // and fail the whole batch.
    if (existingDriveStudents.has(studentId)) {
      skippedCount++;
      continue;
    }
    existingDriveStudents.add(studentId);

    const roundId = resolveDriveRoundId(rounds, row.currentRound);
    const isEliminated = row.currentResult === "ELIMINATED";
    const isSelected = row.currentResult === "FINALLY_SELECTED" && roundId !== null;
    const combinedRemarks =
      row.remarks?.trim() || (row.resumeLink ? `Resume: ${row.resumeLink}` : null);

    if (isSelected && roundId) {
      finalSelectionRoundByStudent.set(studentId, roundId);
    }

    applicationsToInsert.push({
      drive_id: driveId,
      student_id: studentId,
      current_round_id: roundId,
      current_result: isSelected ? "PENDING" : row.currentResult,
      eliminated_round_id: isEliminated ? roundId : null,
      eliminated_at: isEliminated ? nowIso : null,
      selected_at: null,
      remarks: combinedRemarks,
      added_by: actorId,
      updated_by: actorId,
    });
  }

  if (applicationsToInsert.length === 0) {
    if (createdStudentsCount === 0 && skippedCount > 0) {
      return {
        success: false,
        error: "All students in the Excel file are already in this drive.",
      };
    }
    if (rowErrors.length > 0 && skippedCount === 0) {
      return {
        success: false,
        error: rowErrors[0],
      };
    }
  }

  let addedCount = 0;
  if (applicationsToInsert.length > 0) {
    const { data: insertedApps, error: insertAppsErr } = await supabase
      .from("drive_applications")
      .insert(applicationsToInsert)
      .select("id, student_id, current_round_id, current_result, remarks");

    if (insertAppsErr) {
      return { success: false, error: toPublicDbError(insertAppsErr, "Unable to save changes. Please try again.") };
    }

    const insertedList = insertedApps ?? [];
    addedCount = insertedList.length;

    const historyRows = insertedList
      .filter(
        (app) =>
          app.current_round_id !== null && !finalSelectionRoundByStudent.has(app.student_id)
      )
      .map((app) => ({
        application_id: app.id,
        round_id: app.current_round_id!,
        result: app.current_result,
        remarks: app.remarks ?? "Imported via Excel",
        recorded_by: actorId,
      }));

    if (historyRows.length > 0) {
      await supabase.from("round_results_history").insert(historyRows);
    }

    const selectedAppsByRound = new Map<string, string[]>();
    for (const app of insertedList) {
      const roundId = finalSelectionRoundByStudent.get(app.student_id);
      if (!roundId) continue;
      const list = selectedAppsByRound.get(roundId) ?? [];
      list.push(app.id);
      selectedAppsByRound.set(roundId, list);
    }

    for (const [roundId, applicationIds] of selectedAppsByRound) {
      const { error: selectError } = await supabase.rpc("update_drive_round_results", {
        p_drive_id: driveId,
        p_application_ids: applicationIds,
        p_round_id: roundId,
        p_result: "FINALLY_SELECTED",
        p_remarks: "Finally selected (imported via Excel)",
        p_advance_to_next: false,
        p_actor_id: actorId,
      });
      if (selectError) {
        rowErrors.push(
          `${applicationIds.length} finally selected student(s) were added as Pending because their placement could not be recorded. Mark them as Finally Selected from the drive page.`
        );
      }
    }
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DRIVE_APPLICANTS_EXCEL_IMPORTED",
    entity_type: "recruitment_drive",
    entity_id: driveId,
    details: {
      added: addedCount,
      skipped: skippedCount,
      created_students: createdStudentsCount,
    },
  });

  return {
    success: true,
    addedCount,
    skippedCount,
    createdStudentsCount,
    rowErrors,
  };
}

export async function removeStudentsFromDrive(
  input: RemoveDriveApplicantsInput,
  actorId: string
): Promise<{ success: boolean; removedCount?: number; error?: string }> {
  const parsed = removeDriveApplicantsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid selection" };
  }

  const supabase = await createClient();
  const { driveId, applicationIds } = parsed.data;

  const { data: deleted, error } = await supabase
    .from("drive_applications")
    .delete()
    .eq("drive_id", driveId)
    .in("id", applicationIds)
    .select("id");

  if (error) {
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
  }

  const removedCount = deleted?.length ?? 0;
  if (removedCount === 0) {
    return {
      success: false,
      error: "Unable to remove applicants. Admin permission is required or records were not found.",
    };
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DRIVE_APPLICANTS_REMOVED",
    entity_type: "recruitment_drive",
    entity_id: driveId,
    details: { removed: removedCount },
  });

  return { success: true, removedCount };
}

export async function updateDriveRoundResults(
  input: RoundResultUpdateInput,
  actorId: string
): Promise<{
  success: boolean;
  updated?: number;
  eliminatedCount?: number;
  finallySelected?: number;
  nextRoundId?: string | null;
  undoSnapshots?: RoundResultSnapshot[];
  error?: string;
}> {
  const parsed = roundResultUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid round update" };
  }

  const supabase = await createClient();
  const d = parsed.data;
  const shouldAdvance =
    d.advanceToNext && (d.result === "CLEARED" || d.result === "SHORTLISTED");
  const shouldEliminateUnselected =
    d.eliminateUnselected && (d.result === "CLEARED" || d.result === "SHORTLISTED");

  const { data: roundsData } = await supabase
    .from("recruitment_rounds")
    .select("id, name, round_order")
    .eq("drive_id", d.driveId)
    .order("round_order", { ascending: true });

  const rounds = roundsData ?? [];
  const currentRound = rounds.find((r) => r.id === d.roundId) ?? null;
  const nextRound = currentRound
    ? rounds.find((r) => r.round_order > currentRound.round_order) ?? null
    : null;

  let unselectedIds: string[] = [];
  if (shouldEliminateUnselected) {
    const selectedSet = new Set(d.applicationIds);
    const { data: inRoundApps } = await supabase
      .from("drive_applications")
      .select("id, current_result")
      .eq("drive_id", d.driveId)
      .eq("current_round_id", d.roundId);

    unselectedIds = (inRoundApps ?? [])
      .filter(
        (a) =>
          !selectedSet.has(a.id) &&
          a.current_result !== "ELIMINATED" &&
          a.current_result !== "WITHDRAWN" &&
          a.current_result !== "FINALLY_SELECTED"
      )
      .map((a) => a.id);
  }

  const allAffectedIds = Array.from(new Set([...d.applicationIds, ...unselectedIds]));
  const { data: beforeRows } = await supabase
    .from("drive_applications")
    .select(
      "id, current_round_id, current_result, eliminated_round_id, eliminated_at, selected_at, remarks"
    )
    .eq("drive_id", d.driveId)
    .in("id", allAffectedIds);

  const undoSnapshots: RoundResultSnapshot[] = (beforeRows ?? []).map((r) => ({
    id: r.id,
    currentRoundId: r.current_round_id,
    currentResult: r.current_result as RoundResult,
    eliminatedRoundId: r.eliminated_round_id,
    eliminatedAt: r.eliminated_at,
    selectedAt: r.selected_at,
    remarks: r.remarks,
  }));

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
    return { success: false, error: toPublicDbError(error, "Unable to save changes. Please try again.") };
  }

  // Also advance SHORTLISTED applicants to the next round when advanceToNext is enabled
  if (d.result === "SHORTLISTED" && shouldAdvance && nextRound) {
    await supabase
      .from("drive_applications")
      .update({
        current_round_id: nextRound.id,
        current_result: "PENDING",
        eliminated_round_id: null,
        eliminated_at: null,
        updated_by: actorId,
      })
      .eq("drive_id", d.driveId)
      .in("id", d.applicationIds);
  } else if (
    d.result !== "ELIMINATED" &&
    d.result !== "WITHDRAWN" &&
    d.result !== "FINALLY_SELECTED"
  ) {
    await supabase
      .from("drive_applications")
      .update({
        eliminated_round_id: null,
        eliminated_at: null,
        updated_by: actorId,
      })
      .eq("drive_id", d.driveId)
      .in("id", d.applicationIds);
  }

  let eliminatedCount = 0;
  if (unselectedIds.length > 0) {
    const elimRes = await supabase.rpc("update_drive_round_results", {
      p_drive_id: d.driveId,
      p_application_ids: unselectedIds,
      p_round_id: d.roundId,
      p_result: "ELIMINATED",
      p_remarks: currentRound
        ? `Not shortlisted in ${currentRound.name}`
        : "Not shortlisted",
      p_advance_to_next: false,
      p_actor_id: actorId,
    });
    if (elimRes.error) {
      // The selected applicants were already saved; surface the partial
      // failure instead of silently reporting zero eliminations.
      const resObjPartial = (data ?? {}) as { updated?: number };
      return {
        success: false,
        error: `Updated ${resObjPartial.updated ?? 0} selected applicant(s), but could not eliminate the ${unselectedIds.length} unselected applicant(s). Please retry the elimination.`,
      };
    }
    const elimData = (elimRes.data ?? {}) as { updated?: number };
    eliminatedCount = elimData.updated ?? unselectedIds.length;
  }

  const resObj = (data ?? {}) as { updated?: number; finally_selected?: number };
  return {
    success: true,
    updated: resObj.updated ?? 0,
    eliminatedCount,
    finallySelected: resObj.finally_selected ?? 0,
    nextRoundId: shouldAdvance && nextRound ? nextRound.id : null,
    undoSnapshots,
  };
}

export async function undoDriveRoundUpdate(
  input: UndoRoundUpdateInput,
  actorId: string
): Promise<{ success: boolean; restoredCount?: number; error?: string }> {
  const parsed = undoRoundUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid undo payload" };
  }

  const supabase = await createClient();
  const { driveId, snapshots } = parsed.data;

  // A FINALLY_SELECTED update also created a placement offer and marked the
  // student as placed. Rolling back only the application row would leave the
  // student "placed" with an orphaned offer, so refuse that case explicitly.
  const { data: currentRows, error: currentError } = await supabase
    .from("drive_applications")
    .select("id, current_result")
    .eq("drive_id", driveId)
    .in(
      "id",
      snapshots.map((snap) => snap.id)
    );
  if (currentError) {
    return { success: false, error: "Unable to load applicants for undo." };
  }
  const currentById = new Map((currentRows ?? []).map((r) => [r.id, r.current_result]));
  const revertsFinalSelection = snapshots.some(
    (snap) =>
      currentById.get(snap.id) === "FINALLY_SELECTED" &&
      snap.currentResult !== "FINALLY_SELECTED"
  );
  if (revertsFinalSelection) {
    return {
      success: false,
      error:
        "Final selections cannot be undone here because an offer and placed status were recorded. Update the applicant's result and remove the offer from Placed Students instead.",
    };
  }

  const results = await Promise.all(
    snapshots
      .filter((snap) => currentById.has(snap.id))
      .map((snap) =>
        supabase
          .from("drive_applications")
          .update({
            current_round_id: snap.currentRoundId,
            current_result: snap.currentResult,
            eliminated_round_id: snap.eliminatedRoundId,
            eliminated_at: snap.eliminatedAt,
            selected_at: snap.selectedAt,
            remarks: snap.remarks,
            updated_by: actorId,
          })
          .eq("drive_id", driveId)
          .eq("id", snap.id)
          .select("id")
      )
  );

  const restoredCount = results.reduce((sum, res) => sum + (res.data?.length ?? 0), 0);
  const failedCount = results.filter((res) => res.error).length;

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "DRIVE_ROUND_RESULTS_UNDONE",
    entity_type: "recruitment_drive",
    entity_id: driveId,
    details: { restored: restoredCount, failed: failedCount },
  });

  if (restoredCount === 0) {
    return { success: false, error: "Nothing was restored. The applicants may have been removed." };
  }

  return { success: true, restoredCount };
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

/**
 * Loads CLEARED / FINALLY_SELECTED history rows for many applications. Ids are
 * chunked to keep the `in.(...)` filter well inside URL length limits, and each
 * chunk is paginated past PostgREST's 1000-row response cap.
 */
async function fetchRoundOutcomeHistory(
  supabase: SupabaseClient<Database>,
  applicationIds: string[]
): Promise<Array<{ round_id: string; result: string }>> {
  const out: Array<{ round_id: string; result: string }> = [];
  for (const ids of chunk(applicationIds, 150)) {
    const { data } = await fetchAllRows((from, to) =>
      supabase
        .from("round_results_history")
        .select("id, round_id, result")
        .in("application_id", ids)
        .in("result", ["CLEARED", "FINALLY_SELECTED"])
        .order("id", { ascending: true })
        .range(from, to)
    );
    out.push(...data);
  }
  return out;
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
    const hist = await fetchRoundOutcomeHistory(supabase, allAppIds);

    for (const h of hist) {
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
        ctc,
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
      ctc: row.ctc ?? null,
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
    const hist = await fetchRoundOutcomeHistory(supabase, allAppIds);

    for (const h of hist) {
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

  const { data, error } = await fetchAllRows((from, to) =>
    supabase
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
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  );

  if (error) {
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

export interface DriveRoundEditorData {
  rounds: Array<{ id: string; name: string; roundOrder: number }>;
  application: {
    id: string;
    currentRoundId: string | null;
    eliminatedRoundId: string | null;
    currentResult: RoundResult;
    remarks: string | null;
  } | null;
}

export async function getDriveRoundEditorData(
  driveId: string,
  studentId: string
): Promise<DriveRoundEditorData> {
  const supabase = await createClient();
  const [roundsRes, appRes] = await Promise.all([
    supabase
      .from("recruitment_rounds")
      .select("id, name, round_order")
      .eq("drive_id", driveId)
      .order("round_order", { ascending: true }),
    supabase
      .from("drive_applications")
      .select("id, current_round_id, eliminated_round_id, current_result, remarks")
      .eq("drive_id", driveId)
      .eq("student_id", studentId)
      .maybeSingle(),
  ]);

  return {
    rounds: (roundsRes.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      roundOrder: r.round_order,
    })),
    application: appRes.data
      ? {
          id: appRes.data.id,
          currentRoundId: appRes.data.current_round_id,
          eliminatedRoundId: appRes.data.eliminated_round_id,
          currentResult: appRes.data.current_result as RoundResult,
          remarks: appRes.data.remarks,
        }
      : null,
  };
}

export async function upsertDriveCellDecision(
  input: {
    driveId: string;
    studentId: string;
    roundId: string;
    result: RoundResult;
    remarks?: string;
    advanceToNext?: boolean;
  },
  actorId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { data: existingApp, error: lookupErr } = await supabase
    .from("drive_applications")
    .select("id")
    .eq("drive_id", input.driveId)
    .eq("student_id", input.studentId)
    .maybeSingle();

  if (lookupErr) {
    return {
      success: false,
      error: toPublicDbError(lookupErr, "Unable to look up student application."),
    };
  }

  let applicationId = existingApp?.id ?? null;

  if (!applicationId) {
    const { data: inserted, error: insertErr } = await supabase
      .from("drive_applications")
      .insert({
        drive_id: input.driveId,
        student_id: input.studentId,
        current_round_id: input.roundId,
        current_result: "PENDING",
        added_by: actorId,
        updated_by: actorId,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return {
        success: false,
        error: toPublicDbError(insertErr, "Unable to add student to drive."),
      };
    }
    applicationId = inserted.id;
  }

  const updateRes = await updateDriveRoundResults(
    {
      driveId: input.driveId,
      applicationIds: [applicationId],
      roundId: input.roundId,
      result: input.result,
      remarks: input.remarks ?? "",
      advanceToNext: Boolean(input.advanceToNext),
      eliminateUnselected: false,
    },
    actorId
  );

  if (!updateRes.success) {
    return { success: false, error: updateRes.error ?? "Failed to update round decision." };
  }

  return { success: true };
}
