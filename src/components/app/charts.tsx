"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Funnel, FunnelChart, LabelList, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const PALETTE = ["#0a47b9", "#029583", "#16a34a", "#ca8a04", "#9333ea", "#dc2626", "#64748b", "#0d9488", "#ea580c"];
const axis = { fontSize: 11, fill: "hsl(220 9% 46%)" };

function Empty() {
  return <div className="flex h-full min-h-[200px] items-center justify-center text-sm text-muted-foreground">No data for this period</div>;
}

export function TrendChart({ data, xKey = "date", series, height = 260 }: { data: any[]; xKey?: string; series: { key: string; label: string }[]; height?: number }) {
  if (!data.length) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220 13% 91%)" />
        <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={PALETTE[i]} fill={PALETTE[i]} fillOpacity={0.12} strokeWidth={2} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({ data, xKey = "name", series, height = 260, horizontal }: { data: any[]; xKey?: string; series: { key: string; label: string }[]; height?: number; horizontal?: boolean }) {
  if (!data.length) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 10 : -20, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={!!horizontal} horizontal={!horizontal} stroke="hsl(220 13% 91%)" />
        {horizontal ? (
          <>
            <XAxis type="number" allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey={xKey} tick={axis} tickLine={false} axisLine={false} width={110} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} interval={0} />
            <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
          </>
        )}
        <Tooltip />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={PALETTE[i]} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={40} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 240 }: { data: { name: string; value: number }[]; height?: number }) {
  const rows = data.filter((d) => d.value > 0);
  if (!rows.length) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="80%" paddingAngle={2}>
          {rows.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function FunnelViz({ data, height = 280 }: { data: { name: string; value: number }[]; height?: number }) {
  if (!data.length || !data[0]!.value) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <FunnelChart>
        <Tooltip />
        <Funnel dataKey="value" data={data.map((d, i) => ({ ...d, fill: PALETTE[i % PALETTE.length] }))} isAnimationActive>
          <LabelList position="right" fill="hsl(222 47% 20%)" stroke="none" dataKey="name" fontSize={11} />
          <LabelList position="center" fill="#fff" stroke="none" dataKey="value" fontSize={12} />
        </Funnel>
      </FunnelChart>
    </ResponsiveContainer>
  );
}
