"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HistoryPoint } from "@/lib/types";
import { shortTime } from "@/lib/format";
import type { ViewMode } from "@/lib/time-range";

type Props = {
  data: HistoryPoint[];
  loading?: boolean;
  mode?: ViewMode;
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--line)] bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <p className="mb-1 font-mono text-[var(--muted)]">{label}</p>
      {payload.map((item) => (
        <p key={item.name} style={{ color: item.color }} className="font-medium">
          {item.name}:{" "}
          <span className="font-mono">
            {typeof item.value === "number" ? item.value.toFixed(1) : item.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export function TelemetryCharts({ data, loading = false, mode = "realtime" }: Props) {
  const chartData = data.map((point) => ({
    ...point,
    time: shortTime(point.timestamp_iso),
  }));

  if (loading && !chartData.length) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex h-64 items-center justify-center rounded-xl border border-[var(--line)] bg-white/50 text-sm text-[var(--muted)]"
          >
            Cargando serie temporal…
          </div>
        ))}
      </div>
    );
  }

  if (!chartData.length) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex h-64 items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-white/50 text-sm text-[var(--muted)]"
          >
            Sin historial suficiente para graficar
          </div>
        ))}
      </div>
    );
  }

  const rangeLabel =
    mode === "day" ? "Primer → último registro" : "Ventana en vivo";

  return (
    <div className={`grid gap-4 lg:grid-cols-2 ${loading ? "opacity-70" : ""}`}>
      <section className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
            Potencia y corriente
          </h3>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            {rangeLabel}
          </span>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0EA5A4" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#0EA5A4" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(15, 23, 42, 0.06)" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                minTickGap={28}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                iconType="circle"
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="realtime_power_kW"
                name="Potencia (kW)"
                stroke="#0EA5A4"
                fill="url(#powerFill)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="total_current_A"
                name="Corriente (A)"
                stroke="#F59E0B"
                strokeWidth={2}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
            Voltaje pack y SOC
          </h3>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            {rangeLabel}
          </span>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid stroke="rgba(15, 23, 42, 0.06)" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                minTickGap={28}
              />
              <YAxis
                yAxisId="v"
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={42}
                domain={["auto", "auto"]}
              />
              <YAxis
                yAxisId="soc"
                orientation="right"
                domain={[0, 100]}
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                iconType="circle"
              />
              <Line
                yAxisId="v"
                type="monotone"
                dataKey="total_voltage_V"
                name="Voltaje (V)"
                stroke="#2563EB"
                strokeWidth={2}
                dot={false}
              />
              <Line
                yAxisId="soc"
                type="monotone"
                dataKey="soc_percentage"
                name="SOC (%)"
                stroke="#16A34A"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
