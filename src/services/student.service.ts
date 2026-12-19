import type { PlacementStatus, Section } from "@/constants";
import { chunk } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";
import { dbFailure, UserFacingError } from "@/lib/errors";
import {
  statusChangeSchema,
  studentFormSchema,
  type StatusChangeInput,
  type StudentFormInput,
} from "@/lib/validations/student";

export interface StudentListItem {
  id: string;
  registerNo: string;
  rollNo: string | null;
  name: string;
  section: Section;
  category: string | null;
  dob: string | null;
  gender: string | null;
  hostellerDayscholar: string | null;
  aspirations: string | null;
  mobileNo: string | null;
  altMobileNo: string | null;
  officialEmail: string | null;
  personalEmail: string | null;
  address: string | null;
  tenthPercent: number | null;
  tenthBoard: string | null;
  twelfthPercent: number | null;
  twelfthBoard: string | null;
  diplomaPercent: number | null;
  cgpa: number | null;
  cgpaSemester: number | null;
  arrearStatus: string | null;
  standingArrears: number;
  historyOfArrear: number;
  status: PlacementStatus;
  remarks: string | null;
}

export interface StudentStatusHistoryItem {
  id: string;
  previousStatus: string | null;
  newStatus: PlacementStatus;
  reason: string | null;
  changedAt: string;
}

export interface StudentOfferSummaryItem {
  id: string;
  companyName: string;
  packageAmount: number | null;
  packageUnit: string;
  packageRaw: string | null;
  roleTitle: string | null;
}

export interface StudentDetail extends StudentListItem {
  skills: string[];
  domains: string[];
  statusHistory: StudentStatusHistoryItem[];
  offers: StudentOfferSummaryItem[];
}

export interface StudentFilterOptions {
  statuses?: PlacementStatus[];
  section?: Section | "ALL";
  search?: string;
  minCgpa?: number;
  maxCgpa?: number;
  arrearStatus?: string;
}

function mapUniqueConstraintError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("roll_no")) {
    return "A student with this Roll No already exists in this batch.";
  }
  if (lower.includes("register_no")) {
    return "A student with this Register No already exists in this batch.";
  }
  return "A student with these unique details already exists.";
}

function toNullableNumber(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

function toIntOrZero(val: string): number {
  const trimmed = val.trim();
  if (!trimmed) return 0;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export async function listStudents(
  batchId: string,
  filters: StudentFilterOptions = {}
): Promise<StudentListItem[]> {
  const supabase = await createClient();

  let query = supabase
    .from("students")
    .select(
      `
      id,
      register_no,
      roll_no,
      name,
      section,
      category,
      dob,
      gender,
      hosteller_dayscholar,
      aspirations,
      mobile_no,
      alt_mobile_no,
      official_email,
      personal_email,
      address,
      student_academics (
        tenth_percent,
        tenth_board,
        twelfth_percent,
        twelfth_board,
        diploma_percent,
        cgpa,
        cgpa_semester,
        arrear_status,
        standing_arrears,
        history_of_arrear
      ),
      student_status!inner (
        status,
        remarks
      )
    `
    )
    .eq("batch_id", batchId)
    .order("section", { ascending: true })
    .order("register_no", { ascending: true });

  if (filters.section && filters.section !== "ALL") {
    query = query.eq("section", filters.section);
  }

  if (filters.statuses && filters.statuses.length > 0) {
    query = query.in("student_status.status", filters.statuses);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  let items: StudentListItem[] = data.map((row) => {
    const academics = Array.isArray(row.student_academics)
      ? row.student_academics[0]
      : row.student_academics;
    const statusRow = Array.isArray(row.student_status)
      ? row.student_status[0]
      : row.student_status;

    return {
      id: row.id,
      registerNo: row.register_no,
      rollNo: row.roll_no,
      name: row.name,
      section: row.section,
      category: row.category,
      dob: row.dob,
      gender: row.gender,
      hostellerDayscholar: row.hosteller_dayscholar,
      aspirations: row.aspirations,
      mobileNo: row.mobile_no,
      altMobileNo: row.alt_mobile_no,
      officialEmail: row.official_email,
      personalEmail: row.personal_email,
      address: row.address,
      tenthPercent: academics?.tenth_percent ?? null,
      tenthBoard: academics?.tenth_board ?? null,
      twelfthPercent: academics?.twelfth_percent ?? null,
      twelfthBoard: academics?.twelfth_board ?? null,
      diplomaPercent: academics?.diploma_percent ?? null,
      cgpa: academics?.cgpa ?? null,
      cgpaSemester: academics?.cgpa_semester ?? null,
      arrearStatus: academics?.arrear_status ?? null,
      standingArrears: academics?.standing_arrears ?? 0,
      historyOfArrear: academics?.history_of_arrear ?? 0,
      status: statusRow?.status ?? "non_placed",
      remarks: statusRow?.remarks ?? null,
    };
  });

  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.registerNo.toLowerCase().includes(q) ||
        (s.rollNo ?? "").toLowerCase().includes(q) ||
        (s.officialEmail ?? "").toLowerCase().includes(q) ||
        (s.mobileNo ?? "").toLowerCase().includes(q)
    );
  }

  if (filters.minCgpa !== undefined) {
    items = items.filter((s) => s.cgpa !== null && s.cgpa >= filters.minCgpa!);
  }

  if (filters.maxCgpa !== undefined) {
    items = items.filter((s) => s.cgpa !== null && s.cgpa <= filters.maxCgpa!);
  }

  if (filters.arrearStatus && filters.arrearStatus !== "ALL") {
    items = items.filter(
      (s) => (s.arrearStatus ?? "").toLowerCase() === filters.arrearStatus!.toLowerCase()
    );
  }

  return items;
}

export async function getStudentById(studentId: string): Promise<StudentDetail | null> {
  const supabase = await createClient();

  const [studentRes, historyRes, offersRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        `
        id,
        register_no,
        roll_no,
        name,
        section,
        category,
        dob,
        gender,
        hosteller_dayscholar,
        aspirations,
        mobile_no,
        alt_mobile_no,
        official_email,
        personal_email,
        address,
        skills,
        student_domains (
          domains ( name )
        ),
        student_academics (
          tenth_percent,
          tenth_board,
          twelfth_percent,
          twelfth_board,
          diploma_percent,
          cgpa,
          cgpa_semester,
          arrear_status,
          standing_arrears,
          history_of_arrear
        ),
        student_status (
          status,
          remarks
        )
      `
      )
      .eq("id", studentId)
      .maybeSingle(),
    supabase
      .from("status_history")
      .select("id, previous_status, new_status, reason, changed_at")
      .eq("student_id", studentId)
      .order("changed_at", { ascending: false }),
    supabase
      .from("placement_offers")
      .select("id, package_amount, package_unit, package_raw, role_title, companies(name)")
      .eq("student_id", studentId),
  ]);

  if (studentRes.error || !studentRes.data) {
    return null;
  }

  const row = studentRes.data;
  const academics = Array.isArray(row.student_academics)
    ? row.student_academics[0]
    : row.student_academics;
  const statusRow = Array.isArray(row.student_status)
    ? row.student_status[0]
    : row.student_status;

  const domainLinks = Array.isArray(row.student_domains)
    ? row.student_domains
    : row.student_domains
      ? [row.student_domains]
      : [];
  const domains: string[] = [];
  for (const link of domainLinks) {
    const dom = Array.isArray(link.domains) ? link.domains[0] : link.domains;
    if (dom?.name) domains.push(dom.name);
  }
  domains.sort((a, b) => a.localeCompare(b));

  const statusHistory: StudentStatusHistoryItem[] = (historyRes.data ?? []).map((h) => ({
    id: h.id,
    previousStatus: h.previous_status,
    newStatus: h.new_status,
    reason: h.reason,
    changedAt: h.changed_at,
  }));

  const offers: StudentOfferSummaryItem[] = (offersRes.data ?? []).map((o) => {
    const company = Array.isArray(o.companies) ? o.companies[0] : o.companies;
    return {
      id: o.id,
      companyName: company?.name ?? "—",
      packageAmount: o.package_amount,
      packageUnit: o.package_unit,
      packageRaw: o.package_raw,
      roleTitle: o.role_title,
    };
  });

  return {
    id: row.id,
    registerNo: row.register_no,
    rollNo: row.roll_no,
    name: row.name,
    section: row.section,
    category: row.category,
    dob: row.dob,
    gender: row.gender,
    hostellerDayscholar: row.hosteller_dayscholar,
    aspirations: row.aspirations,
    mobileNo: row.mobile_no,
    altMobileNo: row.alt_mobile_no,
    officialEmail: row.official_email,
    personalEmail: row.personal_email,
    address: row.address,
    tenthPercent: academics?.tenth_percent ?? null,
    tenthBoard: academics?.tenth_board ?? null,
    twelfthPercent: academics?.twelfth_percent ?? null,
    twelfthBoard: academics?.twelfth_board ?? null,
    diplomaPercent: academics?.diploma_percent ?? null,
    cgpa: academics?.cgpa ?? null,
    cgpaSemester: academics?.cgpa_semester ?? null,
    arrearStatus: academics?.arrear_status ?? null,
    standingArrears: academics?.standing_arrears ?? 0,
    historyOfArrear: academics?.history_of_arrear ?? 0,
    status: statusRow?.status ?? "non_placed",
    remarks: statusRow?.remarks ?? null,
    skills: Array.isArray(row.skills) ? row.skills : [],
    domains,
    statusHistory,
    offers,
  };
}

export async function createStudent(
  batchId: string,
  input: StudentFormInput,
  actorId: string
): Promise<string> {
  const parsed = studentFormSchema.parse(input);
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("create_student_with_details", {
    p_batch_id: batchId,
    p_student: {
      register_no: parsed.register_no,
      roll_no: parsed.roll_no,
      name: parsed.name,
      section: parsed.section,
      gender: parsed.gender,
      dob: parsed.dob,
      category: parsed.category,
      hosteller_dayscholar: parsed.hosteller_dayscholar,
      mobile_no: parsed.mobile_no,
      alt_mobile_no: parsed.alt_mobile_no,
      official_email: parsed.official_email,
      personal_email: parsed.personal_email,
      address: parsed.address,
      aspirations: parsed.aspirations,
    },
    p_academics: {
      tenth_percent: parsed.tenth_percent,
      tenth_board: parsed.tenth_board,
      twelfth_percent: parsed.twelfth_percent,
      twelfth_board: parsed.twelfth_board,
      diploma_percent: parsed.diploma_percent,
      cgpa: parsed.cgpa,
      cgpa_semester: parsed.cgpa_semester,
      arrear_status: parsed.arrear_status,
      standing_arrears: parsed.standing_arrears,
      history_of_arrear: parsed.history_of_arrear,
    },
    p_status: parsed.status,
    p_remarks: parsed.remarks,
    p_actor_id: actorId,
  });

  if (error) {
    if (error.code === "23505") {
      throw new UserFacingError(mapUniqueConstraintError(error.message));
    }
    throw dbFailure(error, "Unable to create student record.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "student.create",
    entity_type: "students",
    entity_id: data,
    details: { register_no: parsed.register_no, section: parsed.section },
  });

  return data;
}

export async function updateStudent(
  studentId: string,
  input: StudentFormInput,
  actorId: string
): Promise<void> {
  const parsed = studentFormSchema.parse(input);
  const supabase = await createClient();

  const { error: studentError } = await supabase
    .from("students")
    .update({
      register_no: parsed.register_no,
      roll_no: parsed.roll_no || null,
      name: parsed.name,
      section: parsed.section,
      gender: parsed.gender || null,
      dob: parsed.dob || null,
      category: parsed.category || null,
      hosteller_dayscholar: parsed.hosteller_dayscholar || null,
      mobile_no: parsed.mobile_no || null,
      alt_mobile_no: parsed.alt_mobile_no || null,
      official_email: parsed.official_email || null,
      personal_email: parsed.personal_email || null,
      address: parsed.address || null,
      aspirations: parsed.aspirations || null,
    })
    .eq("id", studentId);

  if (studentError) {
    if (studentError.code === "23505") {
      throw new UserFacingError(mapUniqueConstraintError(studentError.message));
    }
    throw dbFailure(studentError, "Unable to update student profile.");
  }

  const { error: academicsError } = await supabase.from("student_academics").upsert(
    {
      student_id: studentId,
      tenth_percent: toNullableNumber(parsed.tenth_percent),
      tenth_board: parsed.tenth_board || null,
      twelfth_percent: toNullableNumber(parsed.twelfth_percent),
      twelfth_board: parsed.twelfth_board || null,
      diploma_percent: toNullableNumber(parsed.diploma_percent),
      cgpa: toNullableNumber(parsed.cgpa),
      cgpa_semester: toNullableNumber(parsed.cgpa_semester),
      arrear_status: parsed.arrear_status || null,
      standing_arrears: toIntOrZero(parsed.standing_arrears),
      history_of_arrear: toIntOrZero(parsed.history_of_arrear),
    },
    { onConflict: "student_id" }
  );

  if (academicsError) {
    throw dbFailure(academicsError, "Unable to update academic details.");
  }

  const { error: statusError } = await supabase.from("student_status").upsert(
    {
      student_id: studentId,
      status: parsed.status,
      remarks: parsed.remarks || null,
      updated_by: actorId,
    },
    { onConflict: "student_id" }
  );

  if (statusError) {
    throw dbFailure(statusError, "Unable to update student status.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "student.update",
    entity_type: "students",
    entity_id: studentId,
    details: { register_no: parsed.register_no },
  });
}

export async function updateStudentStatus(
  input: StatusChangeInput,
  actorId: string
): Promise<void> {
  const parsed = statusChangeSchema.parse(input);
  const supabase = await createClient();

  const { error } = await supabase
    .from("student_status")
    .update({
      status: parsed.status,
      remarks: parsed.remarks || null,
      updated_by: actorId,
    })
    .eq("student_id", parsed.studentId);

  if (error) {
    throw dbFailure(error, "Unable to update placement status.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "student.status_change",
    entity_type: "students",
    entity_id: parsed.studentId,
    details: { status: parsed.status },
  });
}

export async function deleteStudent(studentId: string, actorId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("students").delete().eq("id", studentId);

  if (error) {
    throw dbFailure(error, "Unable to delete student.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "student.delete",
    entity_type: "students",
    entity_id: studentId,
    details: {},
  });
}

export async function deleteStudents(studentIds: string[], actorId: string): Promise<number> {
  const uniqueIds = Array.from(new Set(studentIds)).filter(Boolean);
  if (uniqueIds.length === 0) return 0;

  const supabase = await createClient();
  let deletedCount = 0;
  // Delete in chunks: hundreds of UUIDs in a single `in.(...)` filter can
  // exceed gateway URL length limits.
  for (const ids of chunk(uniqueIds, 100)) {
    const { data, error } = await supabase
      .from("students")
      .delete()
      .in("id", ids)
      .select("id");

    if (error) {
      throw new UserFacingError(
        deletedCount > 0
          ? `Deleted ${deletedCount} student(s), then failed. Please refresh and retry the rest.`
          : "Unable to delete selected students."
      );
    }
    deletedCount += data?.length ?? 0;
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "student.bulk_delete",
    entity_type: "students",
    entity_id: null,
    details: { count: deletedCount, student_ids: uniqueIds },
  });

  return deletedCount;
}
