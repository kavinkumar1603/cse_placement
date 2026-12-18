import type { PlacementStatus, RoundResult } from "@/constants";
import {
  toMatrixOutcome,
  type CompanyRoundMatrix,
  type MatrixCell,
  type MatrixDrive,
  type MatrixStudent,
} from "@/lib/round-sheet-matrix";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";

export type { CompanyRoundMatrix } from "@/lib/round-sheet-matrix";

type RoundRef = { round_order: number } | Array<{ round_order: number }> | null;
const roundOrder = (ref: RoundRef): number | null =>
  (Array.isArray(ref) ? ref[0]?.round_order : ref?.round_order) ?? null;

export async function getCompanyRoundMatrix(batchId: string): Promise<CompanyRoundMatrix> {
  const supabase = await createClient();

  const [studentsRes, drivesRes] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from("students")
        .select("id, roll_no, register_no, name, section, gender, student_status ( status )")
        .eq("batch_id", batchId)
        .order("roll_no", { ascending: true, nullsFirst: false })
        .order("register_no", { ascending: true })
        .range(from, to)
    ),
    supabase
      .from("recruitment_drives")
      .select("id, title, status, created_at, companies ( name )")
      .eq("batch_id", batchId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (studentsRes.error || drivesRes.error) {
    return { drives: [], students: [], cells: [] };
  }

  const students: MatrixStudent[] = studentsRes.data.map((s) => {
    const st = Array.isArray(s.student_status) ? s.student_status[0] : s.student_status;
    return {
      id: s.id,
      rollNo: s.roll_no,
      registerNo: s.register_no,
      name: s.name,
      section: s.section,
      gender: s.gender,
      status: (st?.status ?? null) as PlacementStatus | null,
    };
  });

  const drives: MatrixDrive[] = (drivesRes.data ?? []).map((d) => {
    const company = Array.isArray(d.companies) ? d.companies[0] : d.companies;
    return { id: d.id, title: d.title, companyName: company?.name ?? d.title, status: d.status };
  });

  if (drives.length === 0 || students.length === 0) {
    return { drives, students, cells: [] };
  }

  const applicationsRes = await fetchAllRows((from, to) =>
    supabase
      .from("drive_applications")
      .select(
        `drive_id, student_id, current_result, remarks,
         recruitment_drives!inner ( batch_id ),
         current_round:recruitment_rounds!drive_applications_current_round_id_fkey ( round_order ),
         eliminated_round:recruitment_rounds!drive_applications_eliminated_round_id_fkey ( round_order )`
      )
      .eq("recruitment_drives.batch_id", batchId)
      .order("id", { ascending: true })
      .range(from, to)
  );
  // The generated types do not describe the round joins; shape them explicitly.
  const applications = applicationsRes.data as unknown as Array<{
    drive_id: string;
    student_id: string;
    current_result: RoundResult;
    remarks: string | null;
    current_round: RoundRef;
    eliminated_round: RoundRef;
  }>;

  const studentIndex = new Map(students.map((s, i) => [s.id, i]));
  const driveIndex = new Map(drives.map((d, i) => [d.id, i]));
  const cells: MatrixCell[] = [];
  for (const app of applications) {
    const si = studentIndex.get(app.student_id);
    const di = driveIndex.get(app.drive_id);
    if (si === undefined || di === undefined) continue;
    const { outcome, round } = toMatrixOutcome(
      app.current_result,
      app.remarks,
      roundOrder(app.current_round),
      roundOrder(app.eliminated_round)
    );
    cells.push([si, di, outcome, round]);
  }

  return { drives, students, cells };
}
