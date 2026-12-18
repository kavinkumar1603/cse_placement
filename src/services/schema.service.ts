import "server-only";

import { isSchemaOutdatedError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { PACKAGE_RULE_VERSION } from "@/services/company.service";

/** The newest migration whose objects the code depends on. */
export const REQUIRED_MIGRATION = "011_stipends_are_not_packages.sql";

// Once the database is confirmed up to date it stays so for this server process.
let confirmedUpToDate = false;

/**
 * Detects a database that is behind the code (a migration not applied yet),
 * so staff see one clear warning instead of failed saves on every page.
 * Uses cheap probes of objects changed by the newest migrations.
 */
export async function isDatabaseOutdated(): Promise<boolean> {
  if (confirmedUpToDate) return false;
  const supabase = await createClient();
  const [viewCheck, statsCheck] = await Promise.all([
    // Column added by migration 010.
    supabase.from("placement_overview").select("japanese_training_count").limit(0),
    // Migration 011 marks its package rule; an empty batch id returns no rows.
    supabase.rpc("get_company_statistics", {
      p_batch_id: "00000000-0000-0000-0000-000000000000",
    }),
  ]);
  if (viewCheck.error) return isSchemaOutdatedError(viewCheck.error);
  if (statsCheck.error) return isSchemaOutdatedError(statsCheck.error);
  const overview = (statsCheck.data as { overview?: { packageRuleVersion?: number } } | null)
    ?.overview;
  if (Number(overview?.packageRuleVersion ?? 0) < PACKAGE_RULE_VERSION) return true;
  confirmedUpToDate = true;
  return false;
}
