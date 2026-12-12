import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SECTIONS, type Section } from "@/constants";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingRpcError, markRpcMissing, shouldSkipMissingRpc } from "@/lib/supabase/rpc";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export interface SectionSummaryRow {
  section: Section;
  placed: number;
  nonPlaced: number;
  interested: number;
  notInterested: number;
  totalStrength: number;
}

export interface SectionSummaryResult {
  rows: SectionSummaryRow[];
  totals: {
    placed: number;
    nonPlaced: number;
    interested: number;
    notInterested: number;
    totalStrength: number;
  };
}

export interface PlacementOverviewData {
  totalStudents: number;
  placedCount: number;
  nonPlacedCount: number;
  interestedCount: number;
  notInterestedCount: number;
  totalOffers: number;
  totalCompanies: number;
  missingStatus: number;
}

export interface PlacementPercentageData {
  placedCount: number;
  totalStrength: number;
  percentage: number;
}

export async function getSectionSummary(
  batchId: string,
  supabaseClient?: SupabaseClient<Database>
): Promise<SectionSummaryResult> {
  const supabase = supabaseClient ?? (await createClient());
  const { data, error } = await supabase
    .from("placement_section_summary")
    .select(
      "section, placed_count, non_placed_count, interested_count, not_interested_count, total_strength"
    )
    .eq("batch_id", batchId);

  const bySection = new Map<Section, SectionSummaryRow>();
  for (const section of SECTIONS) {
    bySection.set(section, {
      section,
      placed: 0,
      nonPlaced: 0,
      interested: 0,
      notInterested: 0,
      totalStrength: 0,
    });
  }

  if (!error && data) {
    for (const item of data) {
      if (!item.section) continue;
      bySection.set(item.section, {
        section: item.section,
        placed: item.placed_count ?? 0,
        nonPlaced: item.non_placed_count ?? 0,
        interested: item.interested_count ?? 0,
        notInterested: item.not_interested_count ?? 0,
        totalStrength: item.total_strength ?? 0,
      });
    }
  }

  const rows = SECTIONS.map((section) => bySection.get(section)!);
  const totals = rows.reduce(
    (acc, row) => ({
      placed: acc.placed + row.placed,
      nonPlaced: acc.nonPlaced + row.nonPlaced,
      interested: acc.interested + row.interested,
      notInterested: acc.notInterested + row.notInterested,
      totalStrength: acc.totalStrength + row.totalStrength,
    }),
    { placed: 0, nonPlaced: 0, interested: 0, notInterested: 0, totalStrength: 0 }
  );

  return { rows, totals };
}

export async function getOverview(
  batchId: string,
  supabaseClient?: SupabaseClient<Database>
): Promise<PlacementOverviewData> {
  const supabase = supabaseClient ?? (await createClient());
  const { data, error } = await supabase
    .from("placement_overview")
    .select(
      "total_students, placed_count, non_placed_count, interested_count, not_interested_count, total_offers, total_companies"
    )
    .eq("batch_id", batchId)
    .maybeSingle();

  if (error || !data) {
    return {
      totalStudents: 0,
      placedCount: 0,
      nonPlacedCount: 0,
      interestedCount: 0,
      notInterestedCount: 0,
      totalOffers: 0,
      totalCompanies: 0,
      missingStatus: 0,
    };
  }

  const totalStudents = data.total_students ?? 0;
  const placedCount = data.placed_count ?? 0;
  const nonPlacedCount = data.non_placed_count ?? 0;
  const interestedCount = data.interested_count ?? 0;
  const notInterestedCount = data.not_interested_count ?? 0;
  const accounted = placedCount + nonPlacedCount + interestedCount + notInterestedCount;

  return {
    totalStudents,
    placedCount,
    nonPlacedCount,
    interestedCount,
    notInterestedCount,
    totalOffers: data.total_offers ?? 0,
    totalCompanies: data.total_companies ?? 0,
    missingStatus: Math.max(0, totalStudents - accounted),
  };
}

export interface DashboardSummaryBundle {
  summary: SectionSummaryResult;
  overview: PlacementOverviewData;
  percentageData: PlacementPercentageData;
}

export function computePlacementPercentage(
  overview: Pick<PlacementOverviewData, "placedCount" | "totalStudents">
): PlacementPercentageData {
  const { placedCount, totalStudents } = overview;
  return {
    placedCount,
    totalStrength: totalStudents,
    percentage:
      totalStudents === 0 ? 0 : Number(((placedCount / totalStudents) * 100).toFixed(2)),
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
    const payload = data as {
      sections?: Array<{
        section?: Section;
        placed?: number;
        nonPlaced?: number;
        interested?: number;
        notInterested?: number;
        totalStrength?: number;
      }>;
      overview?: {
        totalStudents?: number;
        placedCount?: number;
        nonPlacedCount?: number;
        interestedCount?: number;
        notInterestedCount?: number;
        totalOffers?: number;
        totalCompanies?: number;
      };
    };

    const bySection = new Map<Section, SectionSummaryRow>();
    for (const section of SECTIONS) {
      bySection.set(section, {
        section,
        placed: 0,
        nonPlaced: 0,
        interested: 0,
        notInterested: 0,
        totalStrength: 0,
      });
    }

    for (const item of payload.sections ?? []) {
      if (!item.section) continue;
      bySection.set(item.section, {
        section: item.section,
        placed: Number(item.placed ?? 0),
        nonPlaced: Number(item.nonPlaced ?? 0),
        interested: Number(item.interested ?? 0),
        notInterested: Number(item.notInterested ?? 0),
        totalStrength: Number(item.totalStrength ?? 0),
      });
    }

    const rows = SECTIONS.map((section) => bySection.get(section)!);
    const totals = rows.reduce(
      (acc, row) => ({
        placed: acc.placed + row.placed,
        nonPlaced: acc.nonPlaced + row.nonPlaced,
        interested: acc.interested + row.interested,
        notInterested: acc.notInterested + row.notInterested,
        totalStrength: acc.totalStrength + row.totalStrength,
      }),
      { placed: 0, nonPlaced: 0, interested: 0, notInterested: 0, totalStrength: 0 }
    );

    const ov = payload.overview ?? {};
    const totalStudents = Number(ov.totalStudents ?? 0);
    const placedCount = Number(ov.placedCount ?? 0);
    const nonPlacedCount = Number(ov.nonPlacedCount ?? 0);
    const interestedCount = Number(ov.interestedCount ?? 0);
    const notInterestedCount = Number(ov.notInterestedCount ?? 0);
    const accounted = placedCount + nonPlacedCount + interestedCount + notInterestedCount;

    const overview: PlacementOverviewData = {
      totalStudents,
      placedCount,
      nonPlacedCount,
      interestedCount,
      notInterestedCount,
      totalOffers: Number(ov.totalOffers ?? 0),
      totalCompanies: Number(ov.totalCompanies ?? 0),
      missingStatus: Math.max(0, totalStudents - accounted),
    };

    return {
      summary: { rows, totals },
      overview,
      percentageData: computePlacementPercentage(overview),
    };
  }

  if (error && !isMissingRpcError(error)) {
    // Fall through to standard queries if unexpected RPC issue occurs
  }

  const [summary, overview] = await Promise.all([
    getSectionSummary(batchId, supabase),
    getOverview(batchId, supabase),
  ]);

  return {
    summary,
    overview,
    percentageData: computePlacementPercentage(overview),
  };
}

const getCachedDashboardSummary = unstable_cache(
  async (batchId: string) => fetchDashboardSummaryWithClient(createAdminClient(), batchId),
  ["dashboard-summary-v1"],
  { revalidate: 60, tags: [CACHE_TAGS.dashboard] }
);

export async function getDashboardSummary(
  batchId: string
): Promise<DashboardSummaryBundle> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      return await getCachedDashboardSummary(batchId);
    } catch {
      // Fall back to caller session client
    }
  }
  return fetchDashboardSummaryWithClient(await createClient(), batchId);
}

export async function getPercentage(batchId: string): Promise<PlacementPercentageData> {
  const overview = await getOverview(batchId);
  return computePlacementPercentage(overview);
}
