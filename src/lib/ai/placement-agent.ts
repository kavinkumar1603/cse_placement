import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { ToolLoopAgent, gateway, stepCountIs, tool } from "ai";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  PLACEMENT_STATUSES,
  ROUND_RESULTS,
  SECTIONS,
  SELECTABLE_PLACEMENT_STATUSES,
} from "@/constants";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { createClient } from "@/lib/supabase/server";
import { getDashboardSummary } from "@/services/dashboard.service";
import {
  addStudentsToDrive,
  getRecruitmentDriveDetail,
  listRecruitmentDrives,
  updateDriveRoundResults,
} from "@/services/recruitment.service";
import { listStudents, updateStudentStatus } from "@/services/student.service";
import type { StaffRole } from "@/types/auth";

export interface PlacementAgentContext {
  batchId: string;
  batchYear: number;
  actorId: string;
  role: StaffRole;
  currentPath?: string;
}

export function hasConfiguredAiKey(): boolean {
  return Boolean(
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.AI_GATEWAY_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN
  );
}

function resolveModel() {
  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    return google("gemini-3.5-flash-lite");
  }
  return gateway("google/gemini-3.5-flash-lite");
}

export function revalidateAllPlacementViews(driveId?: string) {
  revalidatePlacementCaches([
    CACHE_TAGS.recruitment,
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
  ]);
  revalidatePath("/dashboard");
  revalidatePath("/master-data");
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
  revalidatePath("/placed");
  revalidatePath("/non-placed");
  revalidatePath("/not-interested");
  revalidatePath("/japanese-training");
  if (driveId) {
    revalidatePath(`/recruitment/${driveId}`);
  }
}

export function createPlacementAgent(ctx: PlacementAgentContext) {
  const driveMatch = ctx.currentPath?.match(/^\/recruitment\/([0-9a-f-]+)/i);
  const currentDriveHint = driveMatch
    ? `The user is currently viewing recruitment drive ID "${driveMatch[1]}".`
    : ctx.currentPath
      ? `The user is currently on page "${ctx.currentPath}".`
      : "";

  return new ToolLoopAgent({
    model: resolveModel(),
    stopWhen: stepCountIs(8),
    instructions: [
      `You are the CSE Placement Portal Voice & Action Assistant for Batch ${ctx.batchYear} (staff role: ${ctx.role}).`,
      currentDriveHint,
      "The user often speaks via microphone, so transcripts may have minor spelling variations or missing punctuation. Match student names, roll numbers, register numbers, and company names flexibly using the search tools.",
      "Always look up real IDs with read tools (searchStudents, listDrives, getDriveDetails) before calling any mutation tool.",
      "Never guess UUIDs. If multiple students or drives match ambiguously, list the candidates concisely and ask which one they mean.",
      "For mutation tools (addStudentsToDrive, updateRoundResults, updateStudentStatus), the system will automatically pause and show a confirmation card to the user before executing. If a tool execution is denied with 'Modify as requested: ...', immediately look up any needed IDs and propose an updated tool call matching the user's modification. If it is simply cancelled or denied without a modification request, acknowledge the cancellation and do not retry.",
      "Keep replies concise, clear, and easy to scan or listen to aloud.",
    ]
      .filter(Boolean)
      .join(" "),
    tools: {
      searchStudents: tool({
        description:
          "Search students in the active batch by name, roll number, register number, section, placement status, or minimum CGPA.",
        inputSchema: z.object({
          query: z
            .string()
            .optional()
            .describe("Name, roll no, register no, or email substring"),
          section: z.enum(["ALL", ...SECTIONS]).optional(),
          status: z.enum(PLACEMENT_STATUSES).optional(),
          minCgpa: z.number().min(0).max(10).optional(),
          limit: z.number().int().min(1).max(30).default(15),
        }),
        execute: async ({ query, section, status, minCgpa, limit }) => {
          const students = await listStudents(ctx.batchId, {
            section: section ?? "ALL",
            statuses: status ? [status] : undefined,
            search: query,
          });
          const filtered =
            minCgpa !== undefined
              ? students.filter((s) => (s.cgpa ?? 0) >= minCgpa)
              : students;
          return {
            totalMatched: filtered.length,
            students: filtered.slice(0, limit).map((s) => ({
              id: s.id,
              name: s.name,
              rollNo: s.rollNo,
              registerNo: s.registerNo,
              section: s.section,
              cgpa: s.cgpa,
              standingArrears: s.standingArrears,
              status: s.status,
            })),
          };
        },
      }),

      listDrives: tool({
        description:
          "List recruitment drives in the active batch, optionally filtering by company name or drive title.",
        inputSchema: z.object({
          query: z
            .string()
            .optional()
            .describe("Company name or drive title substring"),
        }),
        execute: async ({ query }) => {
          const drives = await listRecruitmentDrives(ctx.batchId);
          const q = query?.trim().toLowerCase();
          const filtered = q
            ? drives.filter(
                (d) =>
                  d.companyName.toLowerCase().includes(q) ||
                  d.title.toLowerCase().includes(q) ||
                  (d.jobRole ?? "").toLowerCase().includes(q)
              )
            : drives;
          return {
            totalMatched: filtered.length,
            drives: filtered.slice(0, 20).map((d) => ({
              id: d.id,
              companyName: d.companyName,
              title: d.title,
              jobRole: d.jobRole,
              status: d.status,
              driveDate: d.driveDate,
              roundCount: d.roundsCount,
              applicantCount: d.applicantsCount,
            })),
          };
        },
      }),

      getDriveDetails: tool({
        description:
          "Get rounds and current student applications for a specific recruitment drive.",
        inputSchema: z.object({
          driveId: z.string().uuid(),
          studentQuery: z
            .string()
            .optional()
            .describe("Optional filter for applicant name or roll no"),
        }),
        execute: async ({ driveId, studentQuery }) => {
          const detail = await getRecruitmentDriveDetail(driveId);
          if (!detail) {
            return { found: false as const, error: "Drive not found." };
          }
          const roundNameMap = new Map(
            detail.rounds.map((r) => [r.id, `R${r.roundOrder}: ${r.name}`])
          );
          const q = studentQuery?.trim().toLowerCase();
          const apps = q
            ? detail.applications.filter(
                (a) =>
                  a.studentName.toLowerCase().includes(q) ||
                  (a.rollNo ?? "").toLowerCase().includes(q) ||
                  a.registerNo.toLowerCase().includes(q)
              )
            : detail.applications;

          return {
            found: true as const,
            drive: {
              id: detail.id,
              companyName: detail.companyName,
              title: detail.title,
              status: detail.status,
            },
            rounds: detail.rounds.map((r) => ({
              id: r.id,
              order: r.roundOrder,
              name: r.name,
            })),
            totalApplications: apps.length,
            applications: apps.slice(0, 40).map((a) => ({
              applicationId: a.id,
              studentId: a.studentId,
              studentName: a.studentName,
              rollNo: a.rollNo,
              registerNo: a.registerNo,
              section: a.section,
              currentRoundId: a.currentRoundId,
              currentRoundName: a.currentRoundId
                ? roundNameMap.get(a.currentRoundId) ?? "Unknown"
                : null,
              currentResult: a.currentResult,
            })),
          };
        },
      }),

      getPlacementSummary: tool({
        description:
          "Get overall placement statistics and section-wise breakdown for the active batch.",
        inputSchema: z.object({}),
        execute: async () => {
          const summary = await getDashboardSummary(ctx.batchId);
          return {
            batchYear: ctx.batchYear,
            overview: summary.overview,
            percentageData: summary.percentageData,
            sections: summary.summary,
          };
        },
      }),

      navigateToPage: tool({
        description:
          "Navigate the user's browser to a portal page (dashboard, master-data, recruitment, specific drive, company-round-sheet, domains, placed, non-placed, not-interested, japanese-training, cgpa, imports).",
        inputSchema: z.object({
          path: z.string().describe("Relative app path starting with /"),
          label: z.string().describe("Human-readable page name"),
        }),
        execute: async ({ path, label }) => {
          const safePath = path.startsWith("/") ? path : `/${path}`;
          return { navigateTo: safePath, label };
        },
      }),

      addStudentsToDrive: tool({
        description:
          "Add one or more students to a recruitment drive. Requires user confirmation before saving.",
        inputSchema: z.object({
          driveId: z.string().uuid(),
          driveName: z.string().describe("Company / drive name for confirmation"),
          studentIds: z.array(z.string().uuid()).min(1),
          studentNames: z
            .array(z.string())
            .min(1)
            .describe("Readable student names + roll numbers for confirmation"),
          allowPlaced: z.boolean().default(false),
        }),
        execute: async ({ driveId, studentIds, allowPlaced }) => {
          const supabase = await createClient();
          const { data: beforeApps } = await supabase
            .from("drive_applications")
            .select("student_id")
            .eq("drive_id", driveId)
            .in("student_id", studentIds);
          const beforeSet = new Set((beforeApps ?? []).map((r) => r.student_id));

          const res = await addStudentsToDrive(
            { driveId, studentIds, allowPlaced },
            ctx.actorId
          );
          if (!res.success) {
            return res;
          }

          const { data: afterApps } = await supabase
            .from("drive_applications")
            .select("id, student_id")
            .eq("drive_id", driveId)
            .in("student_id", studentIds);
          const addedApplicationIds = (afterApps ?? [])
            .filter((r) => !beforeSet.has(r.student_id))
            .map((r) => r.id);

          revalidateAllPlacementViews(driveId);
          return {
            ...res,
            undoPayload:
              addedApplicationIds.length > 0
                ? {
                    type: "removeDriveStudents" as const,
                    driveId,
                    applicationIds: addedApplicationIds,
                  }
                : undefined,
          };
        },
      }),

      updateRoundResults: tool({
        description:
          "Update recruitment round results (SHORTLISTED, CLEARED, ELIMINATED, ON_HOLD, WITHDRAWN, FINALLY_SELECTED, PENDING) for drive applicants. Requires user confirmation before saving.",
        inputSchema: z.object({
          driveId: z.string().uuid(),
          driveName: z.string(),
          roundId: z.string().uuid(),
          roundName: z.string(),
          applicationIds: z.array(z.string().uuid()).min(1),
          studentNames: z
            .array(z.string())
            .min(1)
            .describe("Readable student names for confirmation"),
          result: z.enum(ROUND_RESULTS),
          advanceToNext: z.boolean().default(true),
          eliminateUnselected: z.boolean().default(false),
          remarks: z.string().optional(),
        }),
        execute: async ({
          driveId,
          roundId,
          applicationIds,
          result,
          advanceToNext,
          eliminateUnselected,
          remarks,
        }) => {
          const res = await updateDriveRoundResults(
            {
              driveId,
              roundId,
              applicationIds,
              result,
              advanceToNext,
              eliminateUnselected,
              remarks: remarks ?? "",
            },
            ctx.actorId
          );
          if (res.success) {
            revalidateAllPlacementViews(driveId);
          }
          return {
            ...res,
            undoPayload:
              res.success && res.undoSnapshots && res.undoSnapshots.length > 0
                ? {
                    type: "undoRoundResults" as const,
                    driveId,
                    snapshots: res.undoSnapshots,
                  }
                : undefined,
          };
        },
      }),

      updateStudentStatus: tool({
        description:
          "Change a student's placement status (placed, non_placed, japanese_training, not_interested). Requires user confirmation before saving.",
        inputSchema: z.object({
          studentId: z.string().uuid(),
          studentName: z.string(),
          status: z.enum(SELECTABLE_PLACEMENT_STATUSES),
          remarks: z.string().optional(),
        }),
        execute: async ({ studentId, status, remarks }) => {
          const supabase = await createClient();
          const { data: prev } = await supabase
            .from("student_status")
            .select("status, remarks")
            .eq("student_id", studentId)
            .maybeSingle();

          await updateStudentStatus(
            { studentId, status, remarks: remarks ?? "" },
            ctx.actorId
          );
          revalidateAllPlacementViews();
          return {
            success: true,
            studentId,
            status,
            undoPayload: prev?.status
              ? {
                  type: "restoreStudentStatus" as const,
                  studentId,
                  status: prev.status,
                  remarks: prev.remarks ?? "",
                }
              : undefined,
          };
        },
      }),
    },
    toolApproval: {
      addStudentsToDrive: "user-approval",
      updateRoundResults: "user-approval",
      updateStudentStatus: "user-approval",
    },
  });
}
