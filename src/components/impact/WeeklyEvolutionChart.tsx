"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS } from "@/lib/chart-theme";
import { toWeeklyChartPoints } from "@/lib/dashboard";
import type { WeeklyPoint } from "@/lib/schemas";

interface WeeklyEvolutionChartProps {
  data: WeeklyPoint[];
}

const SERIES = [
  { key: "empathy", name: "Empatía (Contener)", color: CHART_COLORS.empathy },
  { key: "clarity", name: "Claridad (Hacer)", color: CHART_COLORS.clarity },
  {
    key: "deescalation",
    name: "Tensión (Reaccionar)",
    color: CHART_COLORS.deescalation,
  },
  {
    key: "resolution",
    name: "Resolución P2.9 (Solucionar)",
    color: CHART_COLORS.resolution,
  },
] as const;

export function WeeklyEvolutionChart({ data }: WeeklyEvolutionChartProps) {
  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          // Semanas sin prácticas → hueco en la línea, no puntaje 0.
          data={toWeeklyChartPoints(data)}
          margin={{ top: 8, right: 16, left: -16, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
            axisLine={{ stroke: CHART_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            domain={[1, 10]}
            tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: CHART_COLORS.surface,
              borderColor: CHART_COLORS.border,
              borderRadius: "10px",
              fontSize: "12px",
              boxShadow: "0 8px 24px rgba(16, 24, 40, 0.08)",
            }}
            labelStyle={{ color: CHART_COLORS.ink, fontWeight: 600 }}
          />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          {SERIES.map((series) => (
            <Line
              key={series.key}
              type="monotone"
              dataKey={series.key}
              name={series.name}
              stroke={series.color}
              strokeWidth={2}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
