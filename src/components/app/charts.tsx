"use client";
import * as React from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Logixa navy and teal first, then supporting colours. */
const PALETTE = ["#0a2a7a", "#029583", "#4c7ce0", "#e0a10b", "#7c5cdb", "#e2464f", "#64748b", "#62c9bb", "#ea580c"];
const tooltip = { contentStyle: { borderRadius: 16, border: "none", boxShadow: "0 12px 32px -12px rgba(15,23,42,0.25)", fontSize: 12, padding: "8px 12px" }, cursor: { fill: "hsl(220 24% 95%)" } };
const axis = { fontSize: 11, fill: "hsl(220 9% 46%)" };

function Empty() {
  return <div className="flex h-full min-h-[200px] items-center justify-center text-sm text-muted-foreground">No data for this period</div>;
}

export function TrendChart({ data, xKey = "date", series, height = 260, maxTicks = 7 }: { data: any[]; xKey?: string; series: { key: string; label: string }[]; height?: number; maxTicks?: number }) {
  if (!data.length) return <Empty />;
  // Days with nothing recorded carry no key at all; treat them as 0 so the line doesn't break.
  const rows = data.map((d) => ({ ...d, ...Object.fromEntries(series.map((s) => [s.key, Number(d[s.key] ?? 0)])) }));
  // About maxTicks evenly spaced date labels (seven by default), whatever the range.
  const interval = Math.max(0, Math.ceil(rows.length / maxTicks) - 1);
  return (
    <ResponsiveContainer className="overflow-x-clip" width="100%" height={height}>
      <AreaChart data={rows} margin={{ left: -20, right: 12, top: 8 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`trend-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PALETTE[i]} stopOpacity={0.22} />
              <stop offset="100%" stopColor={PALETTE[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220 20% 91%)" />
        <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} interval={interval} tickMargin={8} />
        <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} domain={[0, (max: number) => Math.max(4, max)]} />
        <Tooltip {...tooltip} cursor={{ stroke: "hsl(220 20% 85%)", strokeDasharray: "4 4" }} />
        {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />}
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={PALETTE[i]} fill={`url(#trend-${s.key})`} strokeWidth={2.5} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Whether the names under upright bars would run into each other in a chart this wide (about 6px a letter, plus a gap). */
function namesCollide(names: string[], width: number) {
  const slot = (width - 48) / names.length;
  return names.some((n, i) => i > 0 && ((n.length + names[i - 1]!.length) / 2) * 6 + 8 > slot);
}

/** Bars, upright unless `horizontal`. Where the names don't fit under upright bars (phones), the bars lie down with the names beside them. */
export function BarsChart({ data, xKey = "name", series, height: baseHeight = 260, horizontal: lying }: { data: any[]; xKey?: string; series: { key: string; label: string }[]; height?: number; horizontal?: boolean }) {
  const [width, setWidth] = React.useState(0);
  if (!data.length) return <Empty />;
  // Over eight upright bars, wider charts skip some names instead; a phone would skip most of them.
  const turned = !lying && width > 0 && (data.length <= 8 || width < 480) && namesCollide(data.map((d) => String(d[xKey] ?? "")), width);
  const horizontal = lying || turned;
  const height = turned ? Math.max(baseHeight, data.length * 36 + 40) : baseHeight;
  return (
    <ResponsiveContainer className="overflow-x-clip" width="100%" height={height} onResize={(w) => setWidth(w)}>
      {/* Keyed: Recharts keeps drawing the bars the old way round when the layout of a mounted chart changes. */}
      <BarChart key={turned ? "turned" : "as-asked"} data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 10 : -20, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={!!horizontal} horizontal={!horizontal} stroke="hsl(220 20% 91%)" />
        {/* The axes must be direct children: Recharts doesn't find them inside a fragment. */}
        {horizontal
          ? <XAxis type="number" allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
          : <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} interval={data.length > 8 ? "preserveStartEnd" : 0} />}
        {horizontal
          ? <YAxis type="category" dataKey={xKey} tick={axis} tickLine={false} axisLine={false} width={110} />
          : <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />}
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
    <ResponsiveContainer className="overflow-x-clip" width="100%" height={height}>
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

/**
 * Recruitment funnel drawn as a flat funnel: every stage is a solid tapering band (a
 * trapezoid) in the chart palette, separated by a thin gap. The shape is fixed (it does not
 * shrink with the counts), so stages with zero candidates stay visible.
 * Each band shows its stage name and count; hovering adds the share of the first stage.
 */
export function FunnelViz({ data, height = 320 }: { data: { name: string; value: number }[]; height?: number }) {
  if (!data.length || !data[0]!.value) return <Empty />;

  const W = 420, cx = 210, topHalf = 200, bottomHalf = 80, band = 40, gap = 3;
  const n = data.length;
  const halfAt = (i: number) => topHalf - ((topHalf - bottomHalf) * i) / n;
  const H = n * band;
  const first = data[0]!.value;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxHeight: height }} role="img" aria-label="Recruitment funnel">
      {data.map((d, i) => {
        const color = PALETTE[i % PALETTE.length];
        const yt = i * band, yb = yt + band - (i < n - 1 ? gap : 0);
        // Sides follow one straight line from top to bottom, so the gaps don't break the taper.
        const wt = halfAt(i), wb = topHalf - ((topHalf - bottomHalf) * (yb / band)) / n;
        const body = `M ${cx - wt} ${yt} L ${cx + wt} ${yt} L ${cx + wb} ${yb} L ${cx - wb} ${yb} Z`;
        const pct = Math.round((d.value / first) * 100);
        const ty = (yt + yb) / 2 + 1;
        return (
          <g key={d.name} className="transition-opacity hover:opacity-85">
            <title>{`${d.name}: ${d.value.toLocaleString()} ${d.value === 1 ? "candidate" : "candidates"} (${pct}% of ${data[0]!.name.toLowerCase()})`}</title>
            <path d={body} fill={color} />
            <text x={cx} y={ty} textAnchor="middle" dominantBaseline="middle" fill="#fff">
              <tspan fontSize={13} fontWeight={600}>{d.name}</tspan>
              <tspan dx={8} fontSize={15} fontWeight={800}>{d.value.toLocaleString()}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}
