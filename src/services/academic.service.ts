import type { Section } from "@/constants";
import { createClient } from "@/lib/supabase/server";
import { semesterRecordSchema, type SemesterRecordInput } from "@/lib/validations/academic";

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
      .select("student_id, cgpa, arrear_status, standing_arrears")
      .eq("semester", semester),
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
): Promise<void> {
  const parsed = semesterRecordSchema.parse(input);
  const supabase = await createClient();

  const numericCgpa = parsed.cgpa !== "" ? Number(parsed.cgpa) : null;
  const standingArrears =
    parsed.standingArrears !== "" ? Number.parseInt(parsed.standingArrears, 10) : 0;
  const arrearStatus =
    parsed.arrearStatus || (standingArrears > 0 ? "Standing Arrear" : "No Arrear");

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
    throw new Error("Unable to save semester academic record.");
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
}
