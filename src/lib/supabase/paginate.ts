/**
 * PostgREST caps every response at `db-max-rows` (1000 on Supabase by default)
 * and silently truncates anything beyond it. Use this helper for queries whose
 * result can legitimately exceed that limit (e.g. applications across every
 * recruitment drive of a batch). The query must have a deterministic order so
 * pages do not overlap or skip rows.
 */
export const POSTGREST_PAGE_SIZE = 1000;

export async function fetchAllRows<T>(
  buildPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message?: string } | null }>,
  options: { pageSize?: number; maxRows?: number } = {}
): Promise<{ data: T[]; error: { message?: string } | null }> {
  const pageSize = options.pageSize ?? POSTGREST_PAGE_SIZE;
  const maxRows = options.maxRows ?? 50_000;
  const all: T[] = [];

  for (let from = 0; from < maxRows; from += pageSize) {
    const { data, error } = await buildPage(from, from + pageSize - 1);
    if (error) {
      return { data: all, error };
    }
    const page = data ?? [];
    all.push(...page);
    if (page.length < pageSize) break;
  }

  return { data: all, error: null };
}

/** Splits a list into chunks, e.g. to keep `.in()` filters within URL limits. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}
