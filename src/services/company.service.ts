import type { SupabaseClient } from "@supabase/supabase-js";
import { MIN_ANNUAL_PACKAGE_INR } from "@/lib/excel/normalizers";
import { isMissingRpcError, markRpcMissing, shouldSkipMissingRpc } from "@/lib/supabase/rpc";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { escapeLikePattern } from "@/lib/security/sanitize";
import { createClient } from "@/lib/supabase/server";
import { companySchema, type CompanyInput } from "@/lib/validations/company";
import type { Database } from "@/types/database";
import { dbFailure, UserFacingError } from "@/lib/errors";

export interface CompanyStatisticRow {
  companyId: string;
  companyName: string;
  totalOffers: number;
  uniqueStudents: number;
  highestPackageLpa: number | null;
  averagePackageLpa: number | null;
}

export interface StatisticsOverview {
  totalOffers: number;
  uniqueStudentsPlaced: number;
  companiesVisited: number;
  highestPackageLpa: number | null;
  lowestPackageLpa: number | null;
  averagePackageLpa: number | null;
  multiOfferStudents: number;
}

export interface CompanyStatisticsResult {
  companies: CompanyStatisticRow[];
  overview: StatisticsOverview;
}

export interface CompanyOfferStudentRow {
  offerId: string;
  studentId: string;
  registerNo: string;
  rollNo: string | null;
  studentName: string;
  section: string;
  packageAmount: number | null;
  packageUnit: string;
  packageRaw: string | null;
  roleTitle: string | null;
  offerDate: string | null;
}

/**
 * Converts an offer amount to LPA for package statistics. Monthly stipends
 * (unit "Stipend/mo") are not annual packages and are excluded; previously a
 * 25,000/month stipend was counted as a 25,000 LPA "highest package".
 * Kept in sync with `get_company_statistics` (migration 011).
 */
/** Bumped with get_company_statistics (migration 011) when the package rule changes. */
export const PACKAGE_RULE_VERSION = 2;

export function toLpa(amount: number | null, unit: string | null): number | null {
  if (amount === null || Number.isNaN(amount)) return null;
  const normalizedUnit = (unit ?? "LPA").trim().toUpperCase();
  if (normalizedUnit === "INR") {
    // Below one lakh rupees ("45000", "11k") it is a monthly stipend, not a package.
    if (amount >= MIN_ANNUAL_PACKAGE_INR) return Number((amount / 100000).toFixed(2));
    return amount > 1000 ? null : Number(amount.toFixed(2));
  }
  if (normalizedUnit === "LPA" || normalizedUnit === "") {
    return Number(amount.toFixed(2));
  }
  return null;
}

async function fetchCompanyStatisticsWithClient(
  supabase: SupabaseClient<Database>,
  batchId: string
): Promise<CompanyStatisticsResult> {
  const rpcName = "get_company_statistics";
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

  if (!rpcError && rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)) {
    const payload = rpcData as {
      companies?: CompanyStatisticRow[];
      overview?: StatisticsOverview;
    };
    // Databases without migration 011 run an older get_company_statistics that
    // counts monthly stipends as annual packages, e.g. a "1,10,000 per month"
    // internship became a 110000 LPA highest package. Only trust a function
    // that reports the current package rule; otherwise compute here (toLpa).
    const isCurrentFunction =
      payload.overview !== undefined &&
      Number((payload.overview as { packageRuleVersion?: number }).packageRuleVersion ?? 0) >=
        PACKAGE_RULE_VERSION;
    if (Array.isArray(payload.companies) && payload.overview && isCurrentFunction) {
      const lowestPackageLpa =
        payload.overview.lowestPackageLpa !== null &&
        payload.overview.lowestPackageLpa !== undefined
          ? Number(payload.overview.lowestPackageLpa)
          : null;

      return {
        companies: payload.companies.map((c) => ({
          companyId: c.companyId,
          companyName: c.companyName,
          totalOffers: Number(c.totalOffers ?? 0),
          uniqueStudents: Number(c.uniqueStudents ?? 0),
          highestPackageLpa:
            c.highestPackageLpa !== null && c.highestPackageLpa !== undefined
              ? Number(c.highestPackageLpa)
              : null,
          averagePackageLpa:
            c.averagePackageLpa !== null && c.averagePackageLpa !== undefined
              ? Number(c.averagePackageLpa)
              : null,
        })),
        overview: {
          totalOffers: Number(payload.overview.totalOffers ?? 0),
          uniqueStudentsPlaced: Number(payload.overview.uniqueStudentsPlaced ?? 0),
          companiesVisited: Number(payload.overview.companiesVisited ?? 0),
          highestPackageLpa:
            payload.overview.highestPackageLpa !== null &&
            payload.overview.highestPackageLpa !== undefined
              ? Number(payload.overview.highestPackageLpa)
              : null,
          lowestPackageLpa,
          averagePackageLpa:
            payload.overview.averagePackageLpa !== null &&
            payload.overview.averagePackageLpa !== undefined
              ? Number(payload.overview.averagePackageLpa)
              : null,
          multiOfferStudents: Number(payload.overview.multiOfferStudents ?? 0),
        },
      };
    }
  }

  if (rpcError && !isMissingRpcError(rpcError)) {
    // Fall through to standard queries
  }

  const [summaryRes, offersRes] = await Promise.all([
    supabase
      .from("company_offer_summary")
      .select("company_id, company_name, total_offers, distinct_students")
      .eq("batch_id", batchId)
      .order("total_offers", { ascending: false })
      .order("company_name", { ascending: true }),
    fetchAllRows((from, to) =>
      supabase
        .from("placement_offers")
        .select("company_id, student_id, package_amount, package_unit")
        .eq("batch_id", batchId)
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);

  const packagesByCompany = new Map<string, number[]>();
  const offersPerStudent = new Map<string, number>();
  const allPackages: number[] = [];

  if (!offersRes.error && offersRes.data) {
    for (const offer of offersRes.data) {
      offersPerStudent.set(
        offer.student_id,
        (offersPerStudent.get(offer.student_id) ?? 0) + 1
      );
      const lpa = toLpa(offer.package_amount, offer.package_unit);
      if (lpa !== null) {
        allPackages.push(lpa);
        const list = packagesByCompany.get(offer.company_id) ?? [];
        list.push(lpa);
        packagesByCompany.set(offer.company_id, list);
      }
    }
  }

  const companies: CompanyStatisticRow[] = [];
  if (!summaryRes.error && summaryRes.data) {
    for (const row of summaryRes.data) {
      if (!row.company_id || !row.company_name) continue;
      const pkgs = packagesByCompany.get(row.company_id) ?? [];
      const highest = pkgs.length > 0 ? Math.max(...pkgs) : null;
      const average =
        pkgs.length > 0
          ? Number((pkgs.reduce((sum, val) => sum + val, 0) / pkgs.length).toFixed(2))
          : null;

      companies.push({
        companyId: row.company_id,
        companyName: row.company_name,
        totalOffers: row.total_offers ?? 0,
        uniqueStudents: row.distinct_students ?? 0,
        highestPackageLpa: highest,
        averagePackageLpa: average,
      });
    }
  }

  companies.sort(
    (a, b) => b.totalOffers - a.totalOffers || a.companyName.localeCompare(b.companyName)
  );

  const totalOffers = offersRes.data?.length ?? 0;
  const uniqueStudentsPlaced = offersPerStudent.size;
  let multiOfferStudents = 0;
  for (const count of offersPerStudent.values()) {
    if (count >= 2) multiOfferStudents += 1;
  }

  const highestPackageLpa = allPackages.length > 0 ? Math.max(...allPackages) : null;
  const lowestPackageLpa = allPackages.length > 0 ? Math.min(...allPackages) : null;
  const averagePackageLpa =
    allPackages.length > 0
      ? Number(
          (allPackages.reduce((sum, val) => sum + val, 0) / allPackages.length).toFixed(2)
        )
      : null;

  return {
    companies,
    overview: {
      totalOffers,
      uniqueStudentsPlaced,
      companiesVisited: companies.length,
      highestPackageLpa,
      lowestPackageLpa,
      averagePackageLpa,
      multiOfferStudents,
    },
  };
}

export async function listCompanyStatistics(
  batchId: string
): Promise<CompanyStatisticsResult> {
  return fetchCompanyStatisticsWithClient(await createClient(), batchId);
}

export async function getCompanyOfferStudents(
  batchId: string,
  companyId: string
): Promise<CompanyOfferStudentRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("placement_offers")
    .select(
      "id, student_id, package_amount, package_unit, package_raw, role_title, offer_date, students!inner(register_no, roll_no, name, section)"
    )
    .eq("batch_id", batchId)
    .eq("company_id", companyId)
    .order("package_amount", { ascending: false, nullsFirst: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const student = Array.isArray(row.students) ? row.students[0] : row.students;
    return {
      offerId: row.id,
      studentId: row.student_id,
      registerNo: student?.register_no ?? "-",
      rollNo: student?.roll_no ?? null,
      studentName: student?.name ?? "-",
      section: student?.section ?? "-",
      packageAmount: row.package_amount,
      packageUnit: row.package_unit,
      packageRaw: row.package_raw,
      roleTitle: row.role_title,
      offerDate: row.offer_date,
    };
  });
}

export async function createCompany(
  input: CompanyInput,
  actorId: string
): Promise<{ id: string; name: string }> {
  const parsed = companySchema.parse(input);
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("companies")
    .select("id")
    .ilike("name", escapeLikePattern(parsed.name))
    .limit(1)
    .maybeSingle();

  if (existing) {
    throw new UserFacingError("A company with this name already exists.");
  }

  const { data, error } = await supabase
    .from("companies")
    .insert({
      name: parsed.name,
      industry: parsed.industry || null,
      website: parsed.website || null,
    })
    .select("id, name")
    .single();

  if (error || !data) {
    throw dbFailure(error, "Unable to create company.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "company.create",
    entity_type: "companies",
    entity_id: data.id,
    details: { name: data.name },
  });

  return data;
}

export async function updateCompany(
  companyId: string,
  input: CompanyInput,
  actorId: string
): Promise<{ id: string; name: string }> {
  const parsed = companySchema.parse(input);
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("companies")
    .select("id")
    .ilike("name", escapeLikePattern(parsed.name))
    .neq("id", companyId)
    .limit(1)
    .maybeSingle();

  if (existing) {
    throw new UserFacingError("Another company with this name already exists.");
  }

  const { data, error } = await supabase
    .from("companies")
    .update({
      name: parsed.name,
      industry: parsed.industry || null,
      website: parsed.website || null,
    })
    .eq("id", companyId)
    .select("id, name")
    .single();

  if (error || !data) {
    throw dbFailure(error, "Unable to update company.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "company.update",
    entity_type: "companies",
    entity_id: data.id,
    details: { name: data.name },
  });

  return data;
}
