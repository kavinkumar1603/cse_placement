import "server-only";

import { isSchemaOutdatedError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

/** The newest migration whose objects the code depends on. */
export const REQUIRED_MIGRATION = "010_full_workbook_support.sql";

// Once the database is confirmed up to date it stays so for this server process.
let confirmedUpToDate = false;

/**
 * Detects a database that is behind the code (a migration not applied yet),
 * so staff see one clear warning instead of failed saves on every page.
 * Uses a zero-row query on a column added by the newest migration.
 */
export async function isDatabaseOutdated(): Promise<boolean> {
  if (confirmedUpToDate) return false;
  const supabase = await createClient();
  const { error } = await supabase
    .from("placement_overview")
    .select("japanese_training_count")
    .limit(0);
  if (!error) {
    confirmedUpToDate = true;
    return false;
  }
  return isSchemaOutdatedError(error);
}
