/**
 * Returns true when PostgREST/Postgres reports that a newly introduced RPC
 * has not yet been applied in the connected database, allowing services to
 * fall back cleanly to standard table/view queries.
 */
export function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST202" || error.code === "42883") {
    return true;
  }
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("could not find the function") || msg.includes("does not exist");
}
