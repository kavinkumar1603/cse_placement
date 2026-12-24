import { createClient } from "@/lib/supabase/server";
import { getDashboardSummary } from "@/services/dashboard.service";
import {
  getStudentRecruitmentHistory,
  listRecruitmentDrives,
} from "@/services/recruitment.service";
import { listStudents, type StudentListItem } from "@/services/student.service";

export interface CoachCategory {
  id: string;
  label: string;
  keywords: string[];
  actions: string[];
}

export const IMPROVEMENT_CATEGORIES: CoachCategory[] = [
  {
    id: "aptitude",
    label: "Aptitude & Speed",
    keywords: [
      "aptitude",
      "quant",
      "quantitative",
      "logical",
      "reasoning",
      "verbal",
      "time",
      "speed",
      "cutoff",
      "score",
      "online test",
      "assessment",
      "mcq",
      "puzzle",
      "math",
    ],
    actions: [
      "Practice 20–25 timed aptitude questions daily (percentages, ratios, probability, seating arrangement).",
      "Take 2 full timed mock online assessments per week to build speed and accuracy under pressure.",
      "Review wrong answers immediately and maintain a short formula/shortcut notebook.",
    ],
  },
  {
    id: "dsa",
    label: "DSA & Coding",
    keywords: [
      "dsa",
      "coding",
      "code",
      "algorithm",
      "algo",
      "logic",
      "problem solving",
      "array",
      "string",
      "dp",
      "dynamic programming",
      "tree",
      "graph",
      "recursion",
      "leetcode",
      "syntax",
      "runtime",
      "time complexity",
      "edge case",
      "brute force",
      "test case",
      "debug",
    ],
    actions: [
      "Solve 2–3 structured coding problems daily (arrays, strings, hashmaps, two pointers, recursion first).",
      "Practice explaining your approach and time/space complexity out loud before writing code.",
      "Test edge cases (empty input, duplicates, large values) before submitting.",
    ],
  },
  {
    id: "core_cs",
    label: "Core CS & Fundamentals (SQL / DBMS / OS / OOP)",
    keywords: [
      "sql",
      "dbms",
      "database",
      "query",
      "join",
      "normalization",
      "oop",
      "oops",
      "object oriented",
      "polymorphism",
      "inheritance",
      "os",
      "operating system",
      "deadlock",
      "cn",
      "network",
      "computer network",
      "basics",
      "fundamental",
      "core",
      "theory",
      "concept",
      "weak basics",
    ],
    actions: [
      "Revise top 50 interview questions for OOP, DBMS/SQL (joins, indexing, normalization), OS, and CN.",
      "Practice writing SQL queries by hand (GROUP BY, HAVING, subqueries, INNER/LEFT joins).",
      "Prepare crisp 30-second definitions with one real-world example for each core concept.",
    ],
  },
  {
    id: "communication",
    label: "Communication & Confidence",
    keywords: [
      "communication",
      "english",
      "grammar",
      "fluency",
      "confidence",
      "confident",
      "nervous",
      "hesitat",
      "shy",
      "eye contact",
      "body language",
      "clarity",
      "articulate",
      "speak",
      "hr",
      "attitude",
      "soft skill",
      "presentation",
    ],
    actions: [
      "Do 2 mock HR/technical interviews per week (with peers or staff) and record 1-minute answers.",
      "Practice a clear 60-second self-introduction (background, 2 key skills, 1 project, career goal).",
      "Use the STAR method (Situation, Task, Action, Result) for behavioral questions.",
    ],
  },
  {
    id: "projects",
    label: "Projects & Resume Depth",
    keywords: [
      "project",
      "resume",
      "cv",
      "depth",
      "explain",
      "architecture",
      "stack",
      "framework",
      "github",
      "portfolio",
      "internship",
      "real world",
      "hands on",
      "practical",
      "deploy",
    ],
    actions: [
      "Be ready to explain 1–2 main projects end-to-end: problem statement, tech stack, your exact role, challenges, and trade-offs.",
      "Remove any skill or tool from your resume that you cannot defend with a basic example.",
      "Prepare a quick live walkthrough or architecture diagram for your top project.",
    ],
  },
  {
    id: "discipline",
    label: "Attendance, Discipline & Eligibility",
    keywords: [
      "absent",
      "late",
      "attend",
      "discipline",
      "not prepared",
      "unprepared",
      "arrear",
      "cgpa",
      "backlog",
      "eligib",
      "dress",
      "late entry",
      "copy",
      "malpractice",
    ],
    actions: [
      "Arrive early and complete mock readiness checks (resume, laptop/charger, stable internet) the day before each drive.",
      "Prioritize clearing any standing arrears and protecting CGPA above company cutoff thresholds.",
      "Review the company JD and round format at least 24 hours before attending.",
    ],
  },
];

function classifyStageFromRound(roundName: string | null): string {
  if (!roundName) return "Unspecified Round";
  const lower = roundName.toLowerCase();
  if (/shortlist|resume|profile|screen/.test(lower)) return "Profile Shortlisting";
  if (/apti|online|assess|oa|mcq|written|test/.test(lower))
    return "Online Assessment / Aptitude";
  if (/cod|dsa|hack|program|machine/.test(lower)) return "Coding / DSA Round";
  if (/hr|manager|culture|behav|group|gd/.test(lower)) return "HR / Group Discussion";
  if (/tech|interview|l1|l2|system|round\s*[23]/.test(lower))
    return "Technical Interview";
  return roundName;
}

function matchCategoriesFromText(
  text: string | null | undefined,
  roundName?: string | null
): CoachCategory[] {
  const combined = `${text ?? ""}`.toLowerCase();
  const matched: CoachCategory[] = [];
  if (combined.trim()) {
    for (const cat of IMPROVEMENT_CATEGORIES) {
      if (cat.keywords.some((kw) => combined.includes(kw))) {
        matched.push(cat);
      }
    }
  }
  // If no remark keywords matched, infer a sensible fallback from round stage
  if (matched.length === 0 && roundName) {
    const stage = classifyStageFromRound(roundName);
    const fallbackId =
      stage === "Online Assessment / Aptitude"
        ? "aptitude"
        : stage === "Coding / DSA Round"
          ? "dsa"
          : stage === "Technical Interview"
            ? "core_cs"
            : stage === "HR / Group Discussion"
              ? "communication"
              : stage === "Profile Shortlisting"
                ? "projects"
                : null;
    if (fallbackId) {
      const cat = IMPROVEMENT_CATEGORIES.find((c) => c.id === fallbackId);
      if (cat) matched.push(cat);
    }
  }
  return matched;
}

function buildImprovementPlan(
  categoryCounts: Map<string, number>,
  limit = 3
): string[] {
  const sorted = [...categoryCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  if (sorted.length === 0) {
    return [
      "Add brief elimination remarks (e.g., 'weak SQL joins', 'time ran out in aptitude', 'low confidence in HR') when recording round results so the coach can give sharper recommendations.",
      "Schedule a quick 1-on-1 diagnostic mock interview covering aptitude, core CS, and project explanation.",
    ];
  }

  const lines: string[] = [];
  for (const [catId, count] of sorted) {
    const cat = IMPROVEMENT_CATEGORIES.find((c) => c.id === catId);
    if (!cat) continue;
    lines.push(`${cat.label} (flagged ${count}×)`);
    for (const action of cat.actions) {
      lines.push(`  • ${action}`);
    }
  }
  return lines;
}

function findMatchingStudent(
  query: string,
  students: StudentListItem[]
): StudentListItem | null {
  const q = query.toLowerCase();

  // 1. Exact register number or roll number mention
  const regMatch = students.find(
    (s) =>
      s.registerNo.length >= 4 && q.includes(s.registerNo.toLowerCase())
  );
  if (regMatch) return regMatch;

  const rollMatch = students.find(
    (s) => s.rollNo && s.rollNo.length >= 4 && q.includes(s.rollNo.toLowerCase())
  );
  if (rollMatch) return rollMatch;

  // 2. Full name match (longest name first to avoid partial shadowing)
  const byLength = [...students].sort((a, b) => b.name.length - a.name.length);
  const fullMatch = byLength.find(
    (s) => s.name.trim().length >= 3 && q.includes(s.name.toLowerCase())
  );
  if (fullMatch) return fullMatch;

  // 3. Unique first-name or token match (ignore common words)
  const stopWords = new Set([
    "why",
    "what",
    "how",
    "show",
    "list",
    "find",
    "help",
    "who",
    "the",
    "and",
    "for",
    "with",
    "most",
    "are",
    "not",
    "was",
    "got",
    "get",
    "all",
    "from",
    "this",
    "that",
    "student",
    "students",
    "company",
    "companies",
    "drive",
    "drives",
    "round",
    "rounds",
    "remark",
    "remarks",
    "reason",
    "reasons",
    "eliminated",
    "elimination",
    "eliminations",
    "improve",
    "improvement",
    "analyze",
    "analysis",
    "placed",
    "non",
    "summary",
    "active",
    "cgpa",
    "above",
    "below",
    "tell",
    "about",
    "need",
    "needs",
    "should",
    "plan",
    "coach",
  ]);
  const tokens = q
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));

  for (const token of tokens) {
    const matches = students.filter((s) =>
      s.name
        .toLowerCase()
        .split(/\s+/)
        .some((part) => part === token)
    );
    if (matches.length === 1) return matches[0];
  }

  return null;
}

interface BatchEliminationRow {
  student_id: string;
  current_result: string;
  remarks: string | null;
  eliminated_round_id: string | null;
  current_round_id: string | null;
  students:
    | {
        id: string;
        name: string;
        register_no: string;
        cgpa: number | null;
        status: string;
        standing_arrears: number;
      }
    | Array<{
        id: string;
        name: string;
        register_no: string;
        cgpa: number | null;
        status: string;
        standing_arrears: number;
      }>
    | null;
  recruitment_drives:
    | {
        id: string;
        batch_id: string;
        title: string;
        companies: { name: string } | Array<{ name: string }> | null;
        recruitment_rounds: Array<{ id: string; name: string }> | null;
      }
    | Array<{
        id: string;
        batch_id: string;
        title: string;
        companies: { name: string } | Array<{ name: string }> | null;
        recruitment_rounds: Array<{ id: string; name: string }> | null;
      }>
    | null;
}

async function fetchBatchEliminations(batchId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("drive_applications")
    .select(
      `
      student_id,
      current_result,
      remarks,
      eliminated_round_id,
      current_round_id,
      students!inner (
        id,
        name,
        register_no,
        cgpa,
        status,
        standing_arrears
      ),
      recruitment_drives!inner (
        id,
        batch_id,
        title,
        companies ( name ),
        recruitment_rounds ( id, name )
      )
    `
    )
    .eq("recruitment_drives.batch_id", batchId)
    .eq("current_result", "ELIMINATED");

  if (error || !data) return [];

  return (data as unknown as BatchEliminationRow[]).map((row) => {
    const student = Array.isArray(row.students)
      ? row.students[0]
      : row.students;
    const drive = Array.isArray(row.recruitment_drives)
      ? row.recruitment_drives[0]
      : row.recruitment_drives;
    const company = drive?.companies
      ? Array.isArray(drive.companies)
        ? drive.companies[0]
        : drive.companies
      : null;
    const rounds = Array.isArray(drive?.recruitment_rounds)
      ? drive.recruitment_rounds
      : [];
    const roundId = row.eliminated_round_id ?? row.current_round_id;
    const roundName = roundId
      ? (rounds.find((r) => r.id === roundId)?.name ?? null)
      : null;

    return {
      studentId: row.student_id,
      studentName: student?.name ?? "Unknown",
      registerNo: student?.register_no ?? "",
      cgpa: student?.cgpa ?? null,
      status: student?.status ?? "",
      standingArrears: student?.standing_arrears ?? 0,
      companyName: company?.name ?? drive?.title ?? "Company",
      roundName,
      remarks: row.remarks?.trim() || null,
    };
  });
}

async function analyzeSingleStudent(student: StudentListItem): Promise<string> {
  const history = await getStudentRecruitmentHistory(student.id);
  const lines: string[] = [
    `Improvement Analysis: ${student.name} (${student.registerNo})`,
    `CGPA: ${student.cgpa ?? "N/A"} | Standing Arrears: ${student.standingArrears} | Status: ${student.status}`,
    "",
  ];

  if (history.totalCompaniesAttended === 0) {
    lines.push(
      "No recruitment drive participations are recorded for this student yet."
    );
    if (student.remarks) {
      lines.push("", `Profile remark: ${student.remarks}`);
    }
    return lines.join("\n");
  }

  lines.push(
    `Across companies: ${history.totalCompaniesAttended} attended • ${history.eliminatedCount} eliminated • ${history.inProgressCount} in progress • ${history.finalSelectionsCount} selected`,
    ""
  );

  const stageCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const evidenceLines: string[] = [];

  for (const p of history.participations) {
    const eliminatedEntries = p.roundHistory.filter(
      (h) => h.result === "ELIMINATED"
    );
    const isEliminated =
      p.finalResult === "ELIMINATED" || eliminatedEntries.length > 0;

    if (!isEliminated) continue;

    const roundLabel =
      p.eliminatedRoundName ??
      eliminatedEntries[eliminatedEntries.length - 1]?.roundName ??
      p.currentRoundName ??
      "Unspecified Round";
    const stage = classifyStageFromRound(roundLabel);
    stageCounts.set(stage, (stageCounts.get(stage) ?? 0) + 1);

    const allRemarkTexts = [
      p.remarks,
      ...eliminatedEntries.map((h) => h.remarks),
    ]
      .filter((r): r is string => Boolean(r && r.trim()))
      .map((r) => r.trim());
    const uniqueRemarks = [...new Set(allRemarkTexts)];
    const combinedRemark = uniqueRemarks.join(" | ");

    const matched = matchCategoriesFromText(combinedRemark, roundLabel);
    for (const cat of matched) {
      categoryCounts.set(cat.id, (categoryCounts.get(cat.id) ?? 0) + 1);
    }

    evidenceLines.push(
      `• ${p.companyName} (${roundLabel})${
        uniqueRemarks.length > 0
          ? ` — "${uniqueRemarks.join("; ")}"`
          : " — (no remark recorded)"
      }`
    );
  }

  if (evidenceLines.length === 0) {
    lines.push(
      "Great news — this student has 0 recorded eliminations across attended drives."
    );
    return lines.join("\n");
  }

  const topStages = [...stageCounts.entries()].sort((a, b) => b[1] - a[1]);
  lines.push(
    `Main elimination stage: ${topStages
      .map(([stage, count]) => `${stage} (${count}×)`)
      .join(", ")}`,
    "",
    "Elimination history & remarks:",
    ...evidenceLines,
    "",
    "What to improve (free coaching plan):",
    ...buildImprovementPlan(categoryCounts, 3)
  );

  if (student.remarks && student.remarks.trim()) {
    lines.push("", `Overall profile remark: "${student.remarks.trim()}"`);
  }

  return lines.join("\n");
}

async function analyzeAtRiskStudents(batchId: string): Promise<string> {
  const rows = await fetchBatchEliminations(batchId);
  if (rows.length === 0) {
    return "No eliminations are recorded yet for the active batch.";
  }

  const byStudent = new Map<
    string,
    {
      name: string;
      registerNo: string;
      cgpa: number | null;
      status: string;
      count: number;
      companies: string[];
      stages: Map<string, number>;
      categories: Map<string, number>;
      sampleRemarks: string[];
    }
  >();

  for (const r of rows) {
    // Focus on students who are not yet placed
    if (r.status === "placed") continue;
    let entry = byStudent.get(r.studentId);
    if (!entry) {
      entry = {
        name: r.studentName,
        registerNo: r.registerNo,
        cgpa: r.cgpa,
        status: r.status,
        count: 0,
        companies: [],
        stages: new Map(),
        categories: new Map(),
        sampleRemarks: [],
      };
      byStudent.set(r.studentId, entry);
    }
    entry.count += 1;
    entry.companies.push(r.companyName);
    const stage = classifyStageFromRound(r.roundName);
    entry.stages.set(stage, (entry.stages.get(stage) ?? 0) + 1);
    for (const cat of matchCategoriesFromText(r.remarks, r.roundName)) {
      entry.categories.set(cat.id, (entry.categories.get(cat.id) ?? 0) + 1);
    }
    if (r.remarks && entry.sampleRemarks.length < 2) {
      entry.sampleRemarks.push(r.remarks);
    }
  }

  const ranked = [...byStudent.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  if (ranked.length === 0) {
    return "All eliminated students in this batch have already been placed!";
  }

  const lines: string[] = [
    `Repeatedly Eliminated Students (Non-Placed, Top ${ranked.length})`,
    `Ask me "Analyze <Student Name>" for a full personalized improvement plan.`,
    "",
  ];

  for (const s of ranked) {
    const topStage = [...s.stages.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCats = [...s.categories.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(
        ([id]) =>
          IMPROVEMENT_CATEGORIES.find((c) => c.id === id)?.label ?? id
      );
    lines.push(
      `• ${s.name} (${s.registerNo}, CGPA ${s.cgpa ?? "N/A"}) — ${s.count} eliminations | Main stage: ${topStage?.[0] ?? "N/A"} | Focus: ${
        topCats.length > 0 ? topCats.join(", ") : "General prep"
      }${
        s.sampleRemarks.length > 0
          ? ` | Remarks: "${s.sampleRemarks.join("; ")}"`
          : ""
      }`
    );
  }

  return lines.join("\n");
}

async function analyzeBatchReasons(batchId: string): Promise<string> {
  const rows = await fetchBatchEliminations(batchId);
  if (rows.length === 0) {
    return "No eliminations are recorded yet for the active batch.";
  }

  const stageCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  let withRemarks = 0;

  for (const r of rows) {
    const stage = classifyStageFromRound(r.roundName);
    stageCounts.set(stage, (stageCounts.get(stage) ?? 0) + 1);
    if (r.remarks) withRemarks += 1;
    for (const cat of matchCategoriesFromText(r.remarks, r.roundName)) {
      categoryCounts.set(cat.id, (categoryCounts.get(cat.id) ?? 0) + 1);
    }
  }

  const topStages = [...stageCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const lines: string[] = [
    `Batch Elimination & Training Analysis`,
    `Total eliminations analyzed: ${rows.length} (${withRemarks} with written remarks)`,
    "",
    "Top elimination stages:",
    ...topStages.map(([stage, count]) => `• ${stage}: ${count}`),
    "",
    "Recommended batch training focus:",
    ...buildImprovementPlan(categoryCounts, 4),
  ];

  return lines.join("\n");
}

export async function runLocalPlacementCoach(
  userQuery: string,
  batchId: string,
  batchYear: number
): Promise<string> {
  const query = userQuery.trim();
  const q = query.toLowerCase();

  if (!query) {
    return getLocalCoachHelp(batchYear);
  }

  // 1. Placement summary
  if (
    q.includes("placement summary") ||
    (q.includes("summary") && !q.includes("eliminat") && !q.includes("remark"))
  ) {
    const bundle = await getDashboardSummary(batchId);
    const { overview, percentageData } = bundle;
    return [
      `Placement Summary (Batch ${batchYear})`,
      `• Total students: ${overview.totalStudents}`,
      `• Placed: ${overview.placedCount} (${percentageData.percentage.toFixed(1)}% of ${percentageData.interestedPool} interested)`,
      `• Non-placed: ${overview.nonPlacedCount} (plus ${overview.interestedCount} interested)`,
      `• Japanese training: ${overview.japaneseTrainingCount}`,
      `• Not interested: ${overview.notInterestedCount}`,
      `• Total offers: ${overview.totalOffers} across ${overview.totalCompanies} companies`,
      "",
      "(Running in free local mode — no API key needed.)",
    ].join("\n");
  }

  // 2. Active recruitment drives
  if (q.includes("drive") && (q.includes("list") || q.includes("active") || q.includes("show"))) {
    const drives = await listRecruitmentDrives(batchId);
    if (drives.length === 0) {
      return `No recruitment drives found for Batch ${batchYear}.`;
    }
    const lines = [
      `Recruitment Drives (Batch ${batchYear})`,
      ...drives.slice(0, 12).map(
        (d) =>
          `• ${d.companyName} — ${d.jobRole} (${d.status}) • ${d.applicantsCount} applicants, ${d.selectedCount} selected, ${d.eliminatedCount} eliminated`
      ),
    ];
    return lines.join("\n");
  }

  // 3. Non-placed students with CGPA filter
  const cgpaMatch = q.match(/cgpa\s*(?:above|>|>=|greater than|over)\s*(\d+(?:\.\d+)?)/);
  if (cgpaMatch) {
    const minCgpa = Number(cgpaMatch[1]);
    const students = await listStudents(batchId, {
      statuses:
        q.includes("non-placed") ||
        q.includes("non placed") ||
        q.includes("unplaced")
          ? ["non_placed", "interested"]
          : undefined,
      minCgpa,
    });
    if (students.length === 0) {
      return `No matching students found with CGPA ≥ ${minCgpa}.`;
    }
    return [
      `Students with CGPA ≥ ${minCgpa} (${students.length} found)`,
      ...students
        .slice(0, 15)
        .map(
          (s) =>
            `• ${s.name} (${s.registerNo}, Sec ${s.section}) — CGPA ${s.cgpa ?? "N/A"} • ${s.status}`
        ),
      students.length > 15 ? `\n…and ${students.length - 15} more.` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  // 4. Try matching a specific student by name or register/roll number
  const allStudents = await listStudents(batchId);
  const matchedStudent = findMatchingStudent(query, allStudents);
  if (matchedStudent) {
    return analyzeSingleStudent(matchedStudent);
  }

  // 5. Batch-wide reasons / remarks / training plan
  if (
    q.includes("batch") ||
    q.includes("reason") ||
    q.includes("workshop") ||
    q.includes("training") ||
    q.includes("top") ||
    q.includes("common")
  ) {
    return analyzeBatchReasons(batchId);
  }

  // 6. Repeatedly eliminated / at-risk students
  if (
    q.includes("eliminat") ||
    q.includes("remark") ||
    q.includes("improve") ||
    q.includes("at-risk") ||
    q.includes("at risk") ||
    q.includes("weak") ||
    q.includes("most compan") ||
    q.includes("help")
  ) {
    return analyzeAtRiskStudents(batchId);
  }

  return getLocalCoachHelp(batchYear);
}

function getLocalCoachHelp(batchYear: number): string {
  return [
    `Free Placement Coach (No API Key Required) — Batch ${batchYear}`,
    "I analyzed your message locally using your Supabase placement data at zero cost.",
    "",
    "Try asking:",
    '• "Analyze <Student Name or Reg No>" — Cross-company elimination history, remarks & personalized improvement plan',
    '• "Who is eliminated in most companies?" — Ranked list of non-placed students with repeated eliminations',
    '• "Top elimination reasons" — Batch-wide weak areas & recommended training workshops',
    '• "Show placement summary" — Key batch placement KPIs',
    '• "List active recruitment drives" — Drives with applicant/selected/eliminated counts',
    '• "Find non-placed students with CGPA above 8" — Filtered student list',
  ].join("\n");
}
