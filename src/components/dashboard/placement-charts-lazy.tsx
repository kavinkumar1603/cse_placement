"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { PlacementOverviewData, SectionSummaryRow } from "@/services/dashboard.service";

const PlacementCharts = dynamic(
  () => import("@/components/dashboard/placement-charts").then((m) => m.PlacementCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-[340px] rounded-2xl lg:col-span-7" />
        <Skeleton className="h-[340px] rounded-2xl lg:col-span-5" />
      </div>
    ),
  }
);

interface PlacementChartsLazyProps {
  sectionRows: SectionSummaryRow[];
  overview: PlacementOverviewData;
  percentage?: number;
  batchYear?: number;
}

export function PlacementChartsLazy(props: PlacementChartsLazyProps) {
  return <PlacementCharts {...props} />;
}
