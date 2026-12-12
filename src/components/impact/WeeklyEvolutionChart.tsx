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
import type { WeeklyPoint } from "@/lib/schemas";

interface WeeklyEvolutionChartProps {
  data: WeeklyPoint[];
}

export function WeeklyEvolutionChart({ data }: WeeklyEvolutionChartProps) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 12, fill: "#475569" }}
            axisLine={{ stroke: "#E2E8F0" }}
          />
          <YAxis
            domain={[1, 10]}
            tick={{ fontSize: 12, fill: "#475569" }}
            axisLine={{ stroke: "#E2E8F0" }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E2E8F0",
              borderRadius: "6px",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Line
            type="monotone"
            dataKey="empathy"
            name="Empatía (Contener)"
            stroke="#1E3A8A"
            strokeWidth={2}
            dot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="clarity"
            name="Claridad (Hacer)"
            stroke="#059669"
            strokeWidth={2}
            dot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="deescalation"
            name="Tensión (Reaccionar)"
            stroke="#D97706"
            strokeWidth={2}
            dot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="resolution"
            name="Resolución P2.9 (Solucionar)"
            stroke="#0F172A"
            strokeWidth={2}
            dot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
