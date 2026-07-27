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
import type { HistoryPoint } from "@/lib/types";
import { cellDeltaMv, formatNumber, shortTime } from "@/lib/format";
import type { TelemetryCan } from "@/lib/types";
import { CellBalancePanel } from "./CellBalancePanel";

type Props = {
  data: HistoryPoint[];
  startTelemetry: Pick<
    TelemetryCan,
    | "highest_cell_voltage_V"
    | "lowest_cell_voltage_V"
    | "highest_cell_index"
    | "lowest_cell_index"
  >;
  endTelemetry: Pick<
    TelemetryCan,
    | "highest_cell_voltage_V"
    | "lowest_cell_voltage_V"
    | "highest_cell_index"
    | "lowest_cell_index"
  >;
  deltaStartMv: number;
  deltaEndMv: number;
  deltaMaxMv: number;
  deltaAvgMv: number;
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
            {typeof item.value === "number"
              ? item.name?.includes("mV")
                ? item.value.toFixed(0)
                : item.name?.includes("°C")
                  ? item.value.toFixed(1)
                  : item.value.toFixed(3)
              : item.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export function CellBehaviorPanel({
  data,
  startTelemetry,
  endTelemetry,
  deltaStartMv,
  deltaEndMv,
  deltaMaxMv,
  deltaAvgMv,
}: Props) {
  const chartData = data.map((point) => ({
    time: shortTime(point.timestamp_iso),
    high: point.highest_cell_voltage_V,
    low: point.lowest_cell_voltage_V,
    delta_mV: cellDeltaMv(
      point.highest_cell_voltage_V,
      point.lowest_cell_voltage_V,
    ),
    temp_max: point.maximum_temp_value_C,
    temp_min: point.minimum_temp_value_C,
  }));

  const deltaTone =
    deltaMaxMv > 80 ? "critical" : deltaMaxMv > 40 ? "warn" : "good";
  const toneColor =
    deltaTone === "good"
      ? "var(--good)"
      : deltaTone === "warn"
        ? "var(--warn)"
        : "var(--critical)";

  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-[var(--ink)]">
          Comportamiento de celdas
        </h2>
        <p className="text-xs text-[var(--muted)]">
          Durante el ciclo CHARGING
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--line)] bg-white/75 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Δ inicio
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[var(--ink)]">
            {formatNumber(deltaStartMv, 0)}
            <span className="ml-1 text-xs text-[var(--muted)]">mV</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-white/75 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Δ fin
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[var(--ink)]">
            {formatNumber(deltaEndMv, 0)}
            <span className="ml-1 text-xs text-[var(--muted)]">mV</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-white/75 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Δ máximo
          </p>
          <p
            className="mt-1 font-mono text-2xl font-semibold"
            style={{ color: toneColor }}
          >
            {formatNumber(deltaMaxMv, 0)}
            <span className="ml-1 text-xs text-[var(--muted)]">mV</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-white/75 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Δ promedio
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[var(--ink)]">
            {formatNumber(deltaAvgMv, 0)}
            <span className="ml-1 text-xs text-[var(--muted)]">mV</span>
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Inicio de carga
          </p>
          <CellBalancePanel
            telemetry={{
              ...emptyTelemetry,
              ...startTelemetry,
            }}
          />
        </div>
        <div>
          <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Fin de carga
          </p>
          <CellBalancePanel
            telemetry={{
              ...emptyTelemetry,
              ...endTelemetry,
            }}
          />
        </div>
      </div>

      {chartData.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
                Voltaje máx / mín de celda
              </h3>
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                V
              </span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid
                    stroke="rgba(15, 23, 42, 0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: "#64748B", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    tick={{ fill: "#64748B", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend
                    wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                    iconType="circle"
                  />
                  <Line
                    type="monotone"
                    dataKey="high"
                    name="Celda máx (V)"
                    stroke="#0EA5A4"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="low"
                    name="Celda mín (V)"
                    stroke="#64748B"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
                Desbalance Δ (máx − mín)
              </h3>
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                mV
              </span>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-[var(--muted)]">
              Es la diferencia de voltaje entre la celda más alta y la más baja
              del pack, en milivoltios. Si Δ crece durante la carga, el pack se
              está desbalanceando (una celda se adelanta o se queda atrás) y
              conviene revisar equalización / BMS.
            </p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid
                    stroke="rgba(15, 23, 42, 0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: "#64748B", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                  />
                  <YAxis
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
                  <Line
                    type="monotone"
                    dataKey="delta_mV"
                    name="Δ celdas (mV)"
                    stroke="#D97706"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm lg:col-span-2">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
                Temperatura de celdas (probes)
              </h3>
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                °C
              </span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid
                    stroke="rgba(15, 23, 42, 0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: "#64748B", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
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
                  <Line
                    type="monotone"
                    dataKey="temp_max"
                    name="Temp. máx (°C)"
                    stroke="#E11D48"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="temp_min"
                    name="Temp. mín (°C)"
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

const emptyTelemetry: TelemetryCan = {
  total_voltage_V: 0,
  realtime_power_kW: 0,
  total_current_A: 0,
  cumulative_charge_kWh: 0,
  highest_cell_voltage_V: 0,
  highest_cell_index: 0,
  lowest_cell_voltage_V: 0,
  lowest_cell_index: 0,
  soc_percentage: 0,
  charging_status: "CHARGING",
  highest_temp_probe_index: 0,
  maximum_temp_value_C: 0,
  lowest_temp_probe_index: 0,
  minimum_temp_value_C: 0,
};
