"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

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

/**
 * Recruitment funnel drawn as a 3D-style funnel: every stage is a tapering band with a
 * lighter elliptical rim on top and a solid body in the chart palette, the stage name inside. The shape is
 * fixed (it does not shrink with the counts), so stages with zero candidates stay visible.
 * Each band shows its stage name and count; hovering adds the share of the first stage.
 */
export function FunnelViz({ data, height = 320 }: { data: { name: string; value: number }[]; height?: number }) {
  if (!data.length || !data[0]!.value) return <Empty />;

  const W = 420, cx = 210, topHalf = 200, bottomHalf = 80, band = 40, ry = 9, top = ry + 2;
  const n = data.length;
  const halfAt = (i: number) => topHalf - ((topHalf - bottomHalf) * i) / n;
  const H = top + n * band + ry + 4;
  const first = data[0]!.value;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxHeight: height }} role="img" aria-label="Recruitment funnel">
      {data.map((d, i) => {
        const color = PALETTE[i % PALETTE.length];
        const yt = top + i * band, yb = yt + band;
        const wt = halfAt(i), wb = halfAt(i + 1);
        // Body: front edge of the top rim, down the sides, round the front edge of the bottom.
        const body = `M ${cx - wt} ${yt} L ${cx - wb} ${yb} A ${wb} ${ry} 0 0 0 ${cx + wb} ${yb} L ${cx + wt} ${yt} A ${wt} ${ry} 0 0 1 ${cx - wt} ${yt} Z`;
        const pct = Math.round((d.value / first) * 100);
        const ty = yt + band / 2 + ry / 2 + 1;
        return (
          <g key={d.name} className="transition-opacity hover:opacity-85">
            <title>{`${d.name}: ${d.value.toLocaleString()} ${d.value === 1 ? "candidate" : "candidates"} (${pct}% of ${data[0]!.name.toLowerCase()})`}</title>
            <path d={body} fill={color} />
            {/* Rim: the same colour lightened, so each band reads as the open top of the funnel. */}
            <ellipse cx={cx} cy={yt} rx={wt} ry={ry} fill={color} />
            <ellipse cx={cx} cy={yt} rx={wt} ry={ry} fill="#fff" fillOpacity={0.3} />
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
