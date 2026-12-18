/**
 * Server environment validation. Called once at server start from
 * `src/instrumentation.ts` so a misconfigured deployment fails immediately
 * and loudly instead of serving broken pages.
 */
export interface EnvCheckResult {
  ok: boolean;
  missing: string[];
  problems: string[];
}

export function checkServerEnv(env: NodeJS.ProcessEnv = process.env): EnvCheckResult {
  const missing: string[] = [];
  const problems: string[] = [];

  const url = env.NEXT_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url) missing.push("NEXT_SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)");
  if (!anonKey) missing.push("NEXT_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)");
  if (!env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && env.NODE_ENV === "production") {
        problems.push("Supabase URL must use https:// in production.");
      }
    } catch {
      problems.push("Supabase URL is not a valid URL.");
    }
  }

  // The service-role key bypasses Row-Level Security. It must never be
  // exposed through a NEXT_PUBLIC_* variable (those are sent to browsers).
  for (const [name, value] of Object.entries(env)) {
    if (
      name.startsWith("NEXT_PUBLIC_") &&
      value &&
      env.SUPABASE_SERVICE_ROLE_KEY &&
      value === env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      problems.push(`${name} contains the service-role key; it would be exposed to browsers.`);
    }
  }
  if (anonKey && env.SUPABASE_SERVICE_ROLE_KEY && anonKey === env.SUPABASE_SERVICE_ROLE_KEY) {
    problems.push("The anon key is set to the service-role key; it would be exposed to browsers.");
  }

  return { ok: missing.length === 0 && problems.length === 0, missing, problems };
}
