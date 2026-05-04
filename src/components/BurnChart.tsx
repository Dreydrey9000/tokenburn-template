"use client";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface Row {
  day: string;
  cost_usd: number;
}

export function BurnChart({ data }: { data: Row[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <defs>
            <linearGradient id="burn" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF6B1A" stopOpacity={0.6} />
              <stop offset="100%" stopColor="#FF6B1A" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="day"
            tickFormatter={(s) => s.slice(5)}
            stroke="rgba(245,241,234,0.3)"
            tick={{ fontSize: 11, fontFamily: "ui-monospace" }}
          />
          <YAxis
            stroke="rgba(245,241,234,0.3)"
            tick={{ fontSize: 11, fontFamily: "ui-monospace" }}
            tickFormatter={(v) => `$${v.toFixed(0)}`}
          />
          <Tooltip
            contentStyle={{ background: "#1A1A1C", border: "1px solid rgba(245,241,234,0.1)", fontFamily: "ui-monospace" }}
            labelStyle={{ color: "#F5F1EA" }}
            formatter={(v: number | string | undefined) => {
              const n = typeof v === "number" ? v : Number(v ?? 0);
              return [`$${n.toFixed(2)}`, "burn"];
            }}
          />
          <Area type="monotone" dataKey="cost_usd" stroke="#FF6B1A" strokeWidth={2} fill="url(#burn)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
