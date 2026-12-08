import { SECTIONS, type Section } from "@/constants";
import { createClient } from "@/lib/supabase/server";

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

export async function getSectionSummary(batchId: string): Promise<SectionSummaryResult> {
  const supabase = await createClient();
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

export async function getOverview(batchId: string): Promise<PlacementOverviewData> {
  const supabase = await createClient();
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

export async function getPercentage(batchId: string): Promise<PlacementPercentageData> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("placement_percentage")
    .select("placed_count, total_strength, placement_percentage")
    .eq("batch_id", batchId)
    .maybeSingle();

  if (error || !data) {
    return {
      placedCount: 0,
      totalStrength: 0,
      percentage: 0,
    };
  }

  return {
    placedCount: data.placed_count ?? 0,
    totalStrength: data.total_strength ?? 0,
    percentage: Number(data.placement_percentage ?? 0),
  };
}
