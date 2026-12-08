"use client";

import {
  Bar,
  BarChart,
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
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STATUS_META } from "@/constants";
import type { PlacementOverviewData, SectionSummaryRow } from "@/services/dashboard.service";

interface PlacementChartsProps {
  sectionRows: SectionSummaryRow[];
  overview: PlacementOverviewData;
}

export function PlacementCharts({ sectionRows, overview }: PlacementChartsProps) {
  const barData = sectionRows.map((row) => ({
    section: `Sec ${row.section}`,
    Placed: row.placed,
    "Non Placed": row.nonPlaced,
    Interested: row.interested,
    "Not Interested": row.notInterested,
  }));

  const pieData = [
    { name: STATUS_META.placed.label, value: overview.placedCount, color: STATUS_META.placed.chartColor },
    {
      name: STATUS_META.non_placed.label,
      value: overview.nonPlacedCount,
      color: STATUS_META.non_placed.chartColor,
    },
    {
      name: STATUS_META.interested.label,
      value: overview.interestedCount,
      color: STATUS_META.interested.chartColor,
    },
    {
      name: STATUS_META.not_interested.label,
      value: overview.notInterestedCount,
      color: STATUS_META.not_interested.chartColor,
    },
  ].filter((item) => item.value > 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="rounded-xl border shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Placed vs Others by Section</CardTitle>
          <CardDescription>Student distribution across CSE sections A–D.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="section" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Placed" fill={STATUS_META.placed.chartColor} radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="Non Placed"
                  fill={STATUS_META.non_placed.chartColor}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Interested"
                  fill={STATUS_META.interested.chartColor}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Not Interested"
                  fill={STATUS_META.not_interested.chartColor}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Overall Status Split</CardTitle>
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
                    innerRadius={60}
                    outerRadius={96}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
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
