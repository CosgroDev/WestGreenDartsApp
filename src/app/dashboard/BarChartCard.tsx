"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

type Props = {
  title: string;
  subtitle?: string;
  data: { label: string; value: number }[];
  color?: string;
  /** Append to values in the tooltip, e.g. "%" */
  suffix?: string;
};

export function BarChartCard({ title, subtitle, data, color = "rgb(var(--c-accent-700))", suffix = "" }: Props) {
  return (
    <div className="card">
      <h3 className="text-lg font-semibold">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500 mb-2">{subtitle}</p>}
      <div style={{ width: "100%", height: 220 }} className={subtitle ? "" : "mt-2"}>
        <ResponsiveContainer>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-slate-200))" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 12 }} stroke="rgb(var(--c-slate-300))" />
            <YAxis tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 12 }} stroke="rgb(var(--c-slate-300))" width={36} />
            <Tooltip
              cursor={{ fill: "rgb(var(--c-slate-200) / 0.4)" }}
              formatter={(value) => [`${value ?? 0}${suffix}`, title]}
              contentStyle={{
                background: "rgb(var(--c-raised))",
                border: "1px solid rgb(var(--c-slate-300))",
                borderRadius: 12,
                padding: "10px 14px",
                boxShadow: "0 8px 24px rgb(0 0 0 / var(--shadow))",
                color: "rgb(var(--c-slate-800))"
              }}
              labelStyle={{ color: "rgb(var(--c-slate-900))", fontWeight: 700, fontSize: 14, marginBottom: 4 }}
              itemStyle={{ color: "rgb(var(--c-slate-800))", fontWeight: 600, fontSize: 13, padding: 0 }}
            />
            <Bar dataKey="value" radius={[8, 8, 0, 0]}>
              {data.map((_, i) => (
                <Cell key={i} fill={color} fillOpacity={i === 0 ? 1 : 0.65} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
