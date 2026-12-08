"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Funnel, FunnelChart, LabelList, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Logixa navy and teal first, then supporting colours. */
const PALETTE = ["#0a2a7a", "#029583", "#4c7ce0", "#e0a10b", "#7c5cdb", "#e2464f", "#64748b", "#62c9bb", "#ea580c"];
const tooltip = { contentStyle: { borderRadius: 16, border: "none", boxShadow: "0 12px 32px -12px rgba(15,23,42,0.25)", fontSize: 12, padding: "8px 12px" }, cursor: { fill: "hsl(220 24% 95%)" } };
const axis = { fontSize: 11, fill: "hsl(220 9% 46%)" };

function Empty() {
  return <div className="flex h-full min-h-[200px] items-center justify-center text-sm text-muted-foreground">No data for this period</div>;
}

export function TrendChart({ data, xKey = "date", series, height = 260 }: { data: any[]; xKey?: string; series: { key: string; label: string }[]; height?: number }) {
  if (!data.length) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220 20% 91%)" />
        <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
        <Tooltip {...tooltip} />
        {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={PALETTE[i]} fill={PALETTE[i]} fillOpacity={0.1} strokeWidth={2.5} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({ data, xKey = "name", series, height = 260, horizontal }: { data: any[]; xKey?: string; series: { key: string; label: string }[]; height?: number; horizontal?: boolean }) {
  if (!data.length) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 10 : -20, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={!!horizontal} horizontal={!horizontal} stroke="hsl(220 20% 91%)" />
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
        <Tooltip {...tooltip} />
        {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={PALETTE[i]} radius={horizontal ? [0, 10, 10, 0] : [10, 10, 10, 10]} maxBarSize={34} />)}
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
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3} cornerRadius={6}>
          {rows.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip {...tooltip} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Funnel tooltip: the stage name as the heading, then its candidate count, read straight from the hovered stage. */
function FunnelTooltip({ active, payload }: { active?: boolean; payload?: { payload?: { name?: string; value?: number; fill?: string } }[] }) {
  const stage = active ? payload?.[0]?.payload : undefined;
  if (!stage) return null;
  return (
    <div style={tooltip.contentStyle} className="bg-white">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: stage.fill }} />
        {stage.name}
      </div>
      <div className="mt-0.5 text-slate-600">{(stage.value ?? 0).toLocaleString()} {stage.value === 1 ? "candidate" : "candidates"}</div>
    </div>
  );
}

export function FunnelViz({ data, height = 280 }: { data: { name: string; value: number }[]; height?: number }) {
  if (!data.length || !data[0]!.value) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {/* Side margins narrow the funnel so the stage names on its right fit inside the card. */}
      <FunnelChart margin={{ top: 5, right: 130, bottom: 5, left: 30 }}>
        <Tooltip content={<FunnelTooltip />} />
        <Funnel dataKey="value" nameKey="name" data={data.map((d, i) => ({ ...d, fill: PALETTE[i % PALETTE.length] }))} isAnimationActive>
          <LabelList position="right" fill="hsl(222 47% 20%)" stroke="none" dataKey="name" fontSize={11} />
          <LabelList position="center" fill="#fff" stroke="none" dataKey="value" fontSize={12} />
        </Funnel>
      </FunnelChart>
    </ResponsiveContainer>
  );
}
