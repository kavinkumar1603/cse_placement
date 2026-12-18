import type { SupabaseClient } from "@supabase/supabase-js";
import { SECTIONS, type PlacementStatus, type Section } from "@/constants";
import { isMissingRpcError, markRpcMissing, shouldSkipMissingRpc } from "@/lib/supabase/rpc";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

/**
 * Mirrors the STATUS sheet of the placement workbook:
 *   Section | Placed | Non Placed | Interested | Japanese training | Not Interested | Strength
 * where Interested = Strength - Not Interested and
 *       Percentage = Placed / Interested.
 *
 * `nonPlaced` here is the raw `non_placed` status; students flagged
 * "interested" in the NON_PLACED sheet are reported separately in `interested`
 * and are shown together with non-placed students in the portal.
 */
export interface SectionSummaryRow {
  section: Section;
  placed: number;
  nonPlaced: number;
  interested: number;
  notInterested: number;
  japaneseTraining: number;
  totalStrength: number;
}

export interface SectionSummaryResult {
  rows: SectionSummaryRow[];
  totals: Omit<SectionSummaryRow, "section">;
}

/** STATUS sheet "CATEGORY" table: student category (A/B/C) by outcome. */
export interface CategorySummaryRow {
  category: string;
  placed: number;
  /** non_placed + interested */
  nonPlaced: number;
  japaneseTraining: number;
  notInterested: number;
  total: number;
}

export interface PlacementOverviewData {
  totalStudents: number;
  placedCount: number;
  nonPlacedCount: number;
  interestedCount: number;
  notInterestedCount: number;
  japaneseTrainingCount: number;
  totalOffers: number;
  totalCompanies: number;
  missingStatus: number;
}

export interface PlacementPercentageData {
  placedCount: number;
  totalStrength: number;
  /** Students who want placement: Strength - Not Interested ("Interested" in the STATUS sheet). */
  interestedPool: number;
  percentage: number;
}

export interface DashboardSummaryBundle {
  summary: SectionSummaryResult;
  overview: PlacementOverviewData;
  percentageData: PlacementPercentageData;
  categories: CategorySummaryRow[];
}

const EMPTY_TOTALS: SectionSummaryResult["totals"] = {
  placed: 0,
  nonPlaced: 0,
  interested: 0,
  notInterested: 0,
  japaneseTraining: 0,
  totalStrength: 0,
};

/** Placed / (Strength - Not Interested), as in the STATUS sheet. */
export function computePlacementPercentage(
  overview: Pick<PlacementOverviewData, "placedCount" | "totalStudents"> &
    Partial<Pick<PlacementOverviewData, "notInterestedCount">>
): PlacementPercentageData {
  const { placedCount, totalStudents } = overview;
  const interestedPool = Math.max(0, totalStudents - (overview.notInterestedCount ?? 0));
  return {
    placedCount,
    totalStrength: totalStudents,
    interestedPool,
    percentage:
      interestedPool === 0 ? 0 : Number(((placedCount / interestedPool) * 100).toFixed(2)),
  };
}

/**
 * Sections with students, in A-D order. When the batch is empty every
 * section is listed so the table is not blank.
 */
function buildSectionSummary(bySection: Map<Section, SectionSummaryRow>): SectionSummaryResult {
  const all = SECTIONS.map(
    (section) => bySection.get(section) ?? { section, ...EMPTY_TOTALS }
  );
  const populated = all.filter((row) => row.totalStrength > 0);
  const rows = populated.length > 0 ? populated : all;
  const totals = rows.reduce(
    (acc, row) => ({
      placed: acc.placed + row.placed,
      nonPlaced: acc.nonPlaced + row.nonPlaced,
      interested: acc.interested + row.interested,
      notInterested: acc.notInterested + row.notInterested,
      japaneseTraining: acc.japaneseTraining + row.japaneseTraining,
      totalStrength: acc.totalStrength + row.totalStrength,
    }),
    { ...EMPTY_TOTALS }
  );
  return { rows, totals };
}

function buildOverview(counts: {
  totalStudents: number;
  placedCount: number;
  nonPlacedCount: number;
  interestedCount: number;
  notInterestedCount: number;
  japaneseTrainingCount: number;
  totalOffers: number;
  totalCompanies: number;
}): PlacementOverviewData {
  const accounted =
    counts.placedCount +
    counts.nonPlacedCount +
    counts.interestedCount +
    counts.notInterestedCount +
    counts.japaneseTrainingCount;
  return { ...counts, missingStatus: Math.max(0, counts.totalStudents - accounted) };
}

function sortCategories(rows: CategorySummaryRow[]): CategorySummaryRow[] {
  return [...rows].sort((a, b) => {
    if (a.category === "Unspecified") return 1;
    if (b.category === "Unspecified") return -1;
    return a.category.localeCompare(b.category);
  });
}

export async function getSectionSummary(
  batchId: string,
  supabaseClient?: SupabaseClient<Database>
): Promise<SectionSummaryResult> {
  const supabase = supabaseClient ?? (await createClient());
  const { data, error } = await supabase
    .from("placement_section_summary")
    .select("*")
    .eq("batch_id", batchId);

  const bySection = new Map<Section, SectionSummaryRow>();
  if (!error && data) {
    for (const item of data) {
      if (!item.section) continue;
      bySection.set(item.section, {
        section: item.section,
        placed: item.placed_count ?? 0,
        nonPlaced: item.non_placed_count ?? 0,
        interested: item.interested_count ?? 0,
        notInterested: item.not_interested_count ?? 0,
        japaneseTraining: item.japanese_training_count ?? 0,
        totalStrength: item.total_strength ?? 0,
      });
    }
  }
  return buildSectionSummary(bySection);
}

export async function getOverview(
  batchId: string,
  supabaseClient?: SupabaseClient<Database>
): Promise<PlacementOverviewData> {
  const supabase = supabaseClient ?? (await createClient());
  const { data, error } = await supabase
    .from("placement_overview")
    .select("*")
    .eq("batch_id", batchId)
    .maybeSingle();

  return buildOverview({
    totalStudents: (!error && data?.total_students) || 0,
    placedCount: (!error && data?.placed_count) || 0,
    nonPlacedCount: (!error && data?.non_placed_count) || 0,
    interestedCount: (!error && data?.interested_count) || 0,
    notInterestedCount: (!error && data?.not_interested_count) || 0,
    japaneseTrainingCount: (!error && data?.japanese_training_count) || 0,
    totalOffers: (!error && data?.total_offers) || 0,
    totalCompanies: (!error && data?.total_companies) || 0,
  });
}

/** Category breakdown computed directly (used when the summary RPC predates migration 010). */
export async function getCategorySummary(
  batchId: string,
  supabaseClient?: SupabaseClient<Database>
): Promise<CategorySummaryRow[]> {
  const supabase = supabaseClient ?? (await createClient());
  const { data, error } = await supabase
    .from("students")
    .select("category, student_status(status)")
    .eq("batch_id", batchId);
  if (error || !data) return [];

  const byCategory = new Map<string, CategorySummaryRow>();
  for (const row of data) {
    const category = row.category?.trim().toUpperCase() || "Unspecified";
    const st = Array.isArray(row.student_status) ? row.student_status[0] : row.student_status;
    const status = (st?.status ?? null) as PlacementStatus | null;
    const entry =
      byCategory.get(category) ??
      { category, placed: 0, nonPlaced: 0, japaneseTraining: 0, notInterested: 0, total: 0 };
    entry.total += 1;
    if (status === "placed") entry.placed += 1;
    else if (status === "non_placed" || status === "interested") entry.nonPlaced += 1;
    else if (status === "japanese_training") entry.japaneseTraining += 1;
    else if (status === "not_interested") entry.notInterested += 1;
    byCategory.set(category, entry);
  }
  return sortCategories(Array.from(byCategory.values()));
}

interface DashboardRpcPayload {
  sections?: Array<{
    section?: Section;
    placed?: number;
    nonPlaced?: number;
    interested?: number;
    notInterested?: number;
    japaneseTraining?: number;
    totalStrength?: number;
  }>;
  categories?: Array<{
    category?: string;
    placed?: number;
    nonPlaced?: number;
    japaneseTraining?: number;
    notInterested?: number;
    total?: number;
  }>;
  overview?: {
    totalStudents?: number;
    placedCount?: number;
    nonPlacedCount?: number;
    interestedCount?: number;
    notInterestedCount?: number;
    japaneseTrainingCount?: number;
    totalOffers?: number;
    totalCompanies?: number;
  };
}

async function fetchDashboardSummaryWithClient(
  supabase: SupabaseClient<Database>,
  batchId: string
): Promise<DashboardSummaryBundle> {
  const rpcName = "get_dashboard_summary";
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
    const payload = data as DashboardRpcPayload;

    const bySection = new Map<Section, SectionSummaryRow>();
    for (const item of payload.sections ?? []) {
      if (!item.section) continue;
      bySection.set(item.section, {
        section: item.section,
        placed: Number(item.placed ?? 0),
        nonPlaced: Number(item.nonPlaced ?? 0),
        interested: Number(item.interested ?? 0),
        notInterested: Number(item.notInterested ?? 0),
        japaneseTraining: Number(item.japaneseTraining ?? 0),
        totalStrength: Number(item.totalStrength ?? 0),
      });
    }

    const ov = payload.overview ?? {};
    const overview = buildOverview({
      totalStudents: Number(ov.totalStudents ?? 0),
      placedCount: Number(ov.placedCount ?? 0),
      nonPlacedCount: Number(ov.nonPlacedCount ?? 0),
      interestedCount: Number(ov.interestedCount ?? 0),
      notInterestedCount: Number(ov.notInterestedCount ?? 0),
      japaneseTrainingCount: Number(ov.japaneseTrainingCount ?? 0),
      totalOffers: Number(ov.totalOffers ?? 0),
      totalCompanies: Number(ov.totalCompanies ?? 0),
    });

    const categories = payload.categories
      ? sortCategories(
          payload.categories.map((c) => ({
            category: c.category || "Unspecified",
            placed: Number(c.placed ?? 0),
            nonPlaced: Number(c.nonPlaced ?? 0),
            japaneseTraining: Number(c.japaneseTraining ?? 0),
            notInterested: Number(c.notInterested ?? 0),
            total: Number(c.total ?? 0),
          }))
        )
      : await getCategorySummary(batchId, supabase);

    return {
      summary: buildSectionSummary(bySection),
      overview,
      percentageData: computePlacementPercentage(overview),
      categories,
    };
  }

  const [summary, overview, categories] = await Promise.all([
    getSectionSummary(batchId, supabase),
    getOverview(batchId, supabase),
    getCategorySummary(batchId, supabase),
  ]);

  return {
    summary,
    overview,
    percentageData: computePlacementPercentage(overview),
    categories,
  };
}

export async function getDashboardSummary(
  batchId: string
): Promise<DashboardSummaryBundle> {
  return fetchDashboardSummaryWithClient(await createClient(), batchId);
}

export async function getPercentage(batchId: string): Promise<PlacementPercentageData> {
  const overview = await getOverview(batchId);
  return computePlacementPercentage(overview);
}
