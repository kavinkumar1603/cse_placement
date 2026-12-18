"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STATUS_META } from "@/constants";
import type { PlacementOverviewData, SectionSummaryRow } from "@/services/dashboard.service";

interface PlacementChartsProps {
  sectionRows: SectionSummaryRow[];
  overview: PlacementOverviewData;
  percentage?: number;
  batchYear?: number;
}

export function PlacementCharts({
  sectionRows,
  overview,
  percentage = 0,
  batchYear = 2028,
}: PlacementChartsProps) {
  const areaData = sectionRows.map((row) => ({
    section: `Sec ${row.section}`,
    Placed: row.placed,
    "Total Strength": row.totalStrength,
  }));

  const pieData = [
    { name: STATUS_META.placed.label, value: overview.placedCount, color: STATUS_META.placed.chartColor },
    {
      name: STATUS_META.non_placed.label,
      value: overview.nonPlacedCount + overview.interestedCount,
      color: STATUS_META.non_placed.chartColor,
    },
    {
      name: STATUS_META.japanese_training.label,
      value: overview.japaneseTrainingCount,
      color: STATUS_META.japanese_training.chartColor,
    },
    {
      name: STATUS_META.not_interested.label,
      value: overview.notInterestedCount,
      color: STATUS_META.not_interested.chartColor,
    },
  ].filter((item) => item.value > 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <Card className="rounded-2xl border border-border bg-white shadow-xs lg:col-span-7">
        <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Section-wise Placement
            </CardTitle>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {percentage}%
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                {overview.placedCount} placed
              </span>
            </div>
          </div>
          <span className="rounded-xl border border-border bg-[#f8f9fc] px-3 py-1 text-xs font-medium text-muted-foreground">
            Batch {batchYear}
          </span>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={areaData} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="placedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f6" />
                <XAxis
                  dataKey="section"
                  tick={{ fontSize: 12, fill: "#6b7280" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#6b7280" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #eceef4",
                    boxShadow: "0 8px 24px -6px rgba(15, 23, 42, 0.12)",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Total Strength"
                  stroke="#cbd5e1"
                  strokeWidth={2}
                  fill="transparent"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="Placed"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#placedGradient)"
                  activeDot={{ r: 5, fill: "#22c55e", stroke: "#ffffff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border border-border bg-white shadow-xs lg:col-span-5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold tracking-tight">Overall Status Split</CardTitle>
          <CardDescription>Proportion of students in each placement category.</CardDescription>
        </CardHeader>
        <CardContent>
          {pieData.length === 0 ? (
            <div className="flex h-72 items-center justify-center">
              <EmptyState
                title="No status data yet"
                description="Import or add students to see the overall placement split."
              />
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #eceef4",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
