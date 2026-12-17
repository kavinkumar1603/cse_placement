import type { Section } from "@/constants";
import { createClient } from "@/lib/supabase/server";
import { isMissingRpcError } from "@/lib/supabase/rpc";
import { semesterRecordSchema, type SemesterRecordInput } from "@/lib/validations/academic";
import { UserFacingError } from "@/lib/errors";

export interface CgpaStudentRow {
  studentId: string;
  registerNo: string;
  rollNo: string | null;
  name: string;
  section: Section;
  gender: string | null;
  tenthPercent: number | null;
  twelfthPercent: number | null;
  diplomaPercent: number | null;
  cgpa: number | null;
  arrearStatus: string | null;
  standingArrears: number;
}

export interface SemesterCgpaEntry {
  studentId: string;
  cgpa: number | null;
  arrearStatus: string | null;
  standingArrears: number;
}

export async function listSemesterCgpaEntries(
  batchId: string,
  semester: number
): Promise<SemesterCgpaEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("academic_records")
    .select("student_id, cgpa, arrear_status, standing_arrears, students!inner(batch_id)")
    .eq("semester", semester)
    .eq("students.batch_id", batchId);

  if (error || !data) {
    return [];
  }

  return data.map((rec) => ({
    studentId: rec.student_id,
    cgpa: rec.cgpa,
    arrearStatus: rec.arrear_status,
    standingArrears: rec.standing_arrears ?? 0,
  }));
}

export async function listAcademicRecords(
  batchId: string,
  semester: number
): Promise<CgpaStudentRow[]> {
  const supabase = await createClient();

  const [studentsRes, recordsRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        `
        id,
        register_no,
        roll_no,
        name,
        section,
        gender,
        student_academics (
          tenth_percent,
          twelfth_percent,
          diploma_percent
        )
      `
      )
      .eq("batch_id", batchId)
      .order("section", { ascending: true })
      .order("roll_no", { ascending: true, nullsFirst: false })
      .order("register_no", { ascending: true }),
    supabase
      .from("academic_records")
      .select("student_id, cgpa, arrear_status, standing_arrears, students!inner(batch_id)")
      .eq("semester", semester)
      .eq("students.batch_id", batchId),
  ]);

  if (studentsRes.error || !studentsRes.data) {
    return [];
  }

  const recordByStudent = new Map<
    string,
    { cgpa: number | null; arrearStatus: string | null; standingArrears: number }
  >();
  for (const rec of recordsRes.data ?? []) {
    recordByStudent.set(rec.student_id, {
      cgpa: rec.cgpa,
      arrearStatus: rec.arrear_status,
      standingArrears: rec.standing_arrears ?? 0,
    });
  }

  return studentsRes.data.map((student) => {
    const baseAcademics = Array.isArray(student.student_academics)
      ? student.student_academics[0]
      : student.student_academics;
    const semRecord = recordByStudent.get(student.id);

    return {
      studentId: student.id,
      registerNo: student.register_no,
      rollNo: student.roll_no,
      name: student.name,
      section: student.section,
      gender: student.gender,
      tenthPercent: baseAcademics?.tenth_percent ?? null,
      twelfthPercent: baseAcademics?.twelfth_percent ?? null,
      diplomaPercent: baseAcademics?.diploma_percent ?? null,
      cgpa: semRecord?.cgpa ?? null,
      arrearStatus: semRecord?.arrearStatus ?? null,
      standingArrears: semRecord?.standingArrears ?? 0,
    };
  });
}

export async function upsertSemesterRecord(
  input: SemesterRecordInput,
  actorId: string
): Promise<{ cgpa: number | null; arrearStatus: string; standingArrears: number }> {
  const parsed = semesterRecordSchema.parse(input);
  const supabase = await createClient();

  const numericCgpa = parsed.cgpa !== "" ? Number(parsed.cgpa) : null;
  const standingArrears =
    parsed.standingArrears !== "" ? Number.parseInt(parsed.standingArrears, 10) : 0;
  const arrearStatus =
    parsed.arrearStatus || (standingArrears > 0 ? "Standing Arrear" : "No Arrear");

  const { error: rpcError } = await supabase.rpc("upsert_semester_record", {
    p_student_id: parsed.studentId,
    p_semester: parsed.semester,
    p_cgpa: numericCgpa,
    p_arrear_status: arrearStatus,
    p_standing_arrears: standingArrears,
    p_actor_id: actorId,
  });

  if (!rpcError) {
    return { cgpa: numericCgpa, arrearStatus, standingArrears };
  }

  if (!isMissingRpcError(rpcError)) {
    throw new UserFacingError("Unable to save semester academic record.");
  }

  const { error: recError } = await supabase.from("academic_records").upsert(
    {
      student_id: parsed.studentId,
      semester: parsed.semester,
      cgpa: numericCgpa,
      arrear_status: arrearStatus,
      standing_arrears: standingArrears,
      recorded_by: actorId,
    },
    { onConflict: "student_id,semester" }
  );

  if (recError) {
    throw new UserFacingError("Unable to save semester academic record.");
  }

  // Only update latest snapshot on student_academics if this semester is >= current cgpa_semester
  const { data: currentAcademics } = await supabase
    .from("student_academics")
    .select("cgpa_semester")
    .eq("student_id", parsed.studentId)
    .maybeSingle();

  const currentSem = currentAcademics?.cgpa_semester ?? 0;
  if (parsed.semester >= currentSem) {
    await supabase.from("student_academics").upsert(
      {
        student_id: parsed.studentId,
        cgpa: numericCgpa,
        cgpa_semester: parsed.semester,
        arrear_status: arrearStatus,
        standing_arrears: standingArrears,
      },
      { onConflict: "student_id" }
    );
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "academic.upsert_semester",
    entity_type: "academic_records",
    entity_id: parsed.studentId,
    details: {
      semester: parsed.semester,
      cgpa: numericCgpa,
      standing_arrears: standingArrears,
    },
  });

  return { cgpa: numericCgpa, arrearStatus, standingArrears };
}
