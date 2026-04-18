"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

const TYPE_LABELS: Record<string, string> = {
  FGTS: "FGTS",
  NF: "NF-e",
  ICMS: "ICMS",
  CERT: "Certidão",
  OUTROS: "Outros",
};

interface ChartDatum {
  documentType: string;
  _count: { _all: number };
}

interface DocumentsChartProps {
  data: ChartDatum[];
}

export function DocumentsChart({ data }: DocumentsChartProps) {
  const chartData = data.map((d) => ({
    name: TYPE_LABELS[d.documentType] ?? d.documentType,
    value: d._count._all,
  }));

  return (
    <div style={{ width: "100%", height: 220 }}>
      <ResponsiveContainer>
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
        >
          <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={64}
            tick={{ fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(0,255,65,0.05)" }}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={24}>
            {chartData.map((_, index) => (
              <Cell key={index} fill="#00FF41" fillOpacity={0.8} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
