import { revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  batch: "active-batch",
  dashboard: "dashboard-summary",
  statistics: "company-statistics",
  domains: "domains-list",
  recruitment: "recruitment-overview",
} as const;

export type PlacementCacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

export function revalidatePlacementCaches(tags: PlacementCacheTag[]): void {
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
}
