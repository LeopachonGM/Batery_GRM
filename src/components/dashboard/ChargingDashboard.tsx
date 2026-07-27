"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BatteryCharging,
  Clock3,
  RefreshCw,
  Thermometer,
  Zap,
} from "lucide-react";
import type { GpsDocument } from "@/lib/types";
import type {
  ChargingSessionDetail,
  ChargingSessionSummary,
} from "@/lib/charging";
import {
  formatInteger,
  formatNumber,
  shortDateTime,
  shortTime,
} from "@/lib/format";
import { DATA_CUTOFF_YMD, todayYmd } from "@/lib/time-range";
import { AppNav } from "@/components/AppNav";
import { MetricCard } from "./MetricCard";
import { TelemetryCharts } from "./TelemetryCharts";
import { CellBehaviorPanel } from "./CellBehaviorPanel";

export function ChargingDashboard() {
  const maxDate = useMemo(() => todayYmd(), []);
  const [devices, setDevices] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState("");
  const [sessions, setSessions] = useState<ChargingSessionSummary[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const [detail, setDetail] = useState<ChargingSessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalPoints, setTotalPoints] = useState(0);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/telemetry/latest", { cache: "no-store" });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error al listar dispositivos");
        const ids = (json.data as GpsDocument[]).map((d) => d.device_id);
        setDevices(ids);
        setSelectedId((prev) =>
          prev && ids.includes(prev) ? prev : (ids[0] ?? null),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error de dispositivos");
        setLoading(false);
      }
    })();
  }, []);

  const loadSessions = useCallback(async () => {
    if (!selectedId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        device_id: selectedId,
        limit: "40",
      });
      if (dateFilter) params.set("date", dateFilter);

      const res = await fetch(`/api/telemetry/charging?${params}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error al cargar cargas");

      const list = json.sessions as ChargingSessionSummary[];
      setSessions(list);
      setTotalPoints(Number(json.total_points || 0));
      setSelectedSessionId((prev) => {
        if (prev && list.some((s) => s.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
      if (!list.length) setDetail(null);
      else if (json.selected) setDetail(json.selected as ChargingSessionDetail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión");
      setSessions([]);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [selectedId, dateFilter]);

  const loadSessionDetail = useCallback(async () => {
    if (!selectedId || !selectedSessionId) return;
    try {
      const params = new URLSearchParams({
        device_id: selectedId,
        session_id: selectedSessionId,
        limit: "40",
      });
      if (dateFilter) params.set("date", dateFilter);
      const res = await fetch(`/api/telemetry/charging?${params}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error al cargar sesión");
      setDetail(json.selected as ChargingSessionDetail | null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de sesión");
    }
  }, [selectedId, selectedSessionId, dateFilter]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!selectedSessionId) return;
    // Si el detalle ya corresponde a la sesión, no refetch
    if (detail?.id === selectedSessionId) return;
    void loadSessionDetail();
  }, [selectedSessionId, loadSessionDetail, detail?.id]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
      <div className="pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.16),transparent_70%)] blur-2xl" />
      <div className="pointer-events-none absolute right-0 top-32 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(14,165,164,0.14),transparent_70%)] blur-2xl" />

      <div className="relative mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-600">
              Charging analysis
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
              Ciclos de <span className="text-amber-600">carga</span>
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--muted)]">
              Comportamiento mientras{" "}
              <span className="font-mono text-[var(--ink)]">
                charging_status = CHARGING
              </span>{" "}
              (en la DB no existe el valor CHARGER).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AppNav />
            <button
              type="button"
              onClick={() => void loadSessions()}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/80 px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition hover:border-amber-500 hover:text-amber-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        </header>

        <section className="mb-5 rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                  Dispositivo
                </label>
                <select
                  value={selectedId ?? ""}
                  onChange={(e) => {
                    setSelectedSessionId(null);
                    setDetail(null);
                    setSelectedId(e.target.value || null);
                  }}
                  className="mt-2 block rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-amber-500"
                >
                  {devices.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                  Filtrar por día (opcional)
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="date"
                    value={dateFilter}
                    min={DATA_CUTOFF_YMD}
                    max={maxDate}
                    onChange={(e) => {
                      setSelectedSessionId(null);
                      setDetail(null);
                      setDateFilter(e.target.value);
                    }}
                    className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-amber-500"
                  />
                  {dateFilter ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSessionId(null);
                        setDetail(null);
                        setDateFilter("");
                      }}
                      className="text-xs text-[var(--muted)] underline"
                    >
                      Limpiar
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {totalPoints.toLocaleString("es-CO")} puntos CHARGING ·{" "}
              {sessions.length} ciclos detectados
            </p>
          </div>
        </section>

        {error ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <aside className="max-h-[70vh] space-y-2 overflow-y-auto rounded-xl border border-[var(--line)] bg-white/75 p-3 backdrop-blur-sm">
            <p className="mb-2 px-1 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
              Sesiones de carga
            </p>
            {loading && !sessions.length ? (
              <p className="px-2 py-8 text-center text-sm text-[var(--muted)]">
                Buscando ciclos CHARGING…
              </p>
            ) : null}
            {!loading && !sessions.length ? (
              <p className="px-2 py-8 text-center text-sm text-[var(--muted)]">
                No hay ciclos de carga para este filtro.
              </p>
            ) : null}
            {sessions.map((s) => {
              const active = s.id === selectedSessionId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSessionId(s.id)}
                  className={`w-full rounded-lg border px-3 py-3 text-left transition ${
                    active
                      ? "border-amber-400 bg-amber-50"
                      : "border-[var(--line)] bg-white hover:border-amber-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[var(--muted)]">
                      {shortDateTime(s.start_iso)}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      +{formatNumber(s.soc_delta, 0)}% SOC
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
                    {shortTime(s.start_iso)} → {shortTime(s.end_iso)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {formatNumber(s.duration_min, 0)} min ·{" "}
                    {formatNumber(s.energy_kwh_est, 1)} kWh est.
                  </p>
                </button>
              );
            })}
          </aside>

          <div className="space-y-4">
            {detail ? (
              <>
                <div className="rounded-xl border border-[var(--line)] bg-white/80 p-4 backdrop-blur-sm">
                  <div className="mb-4 flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                      <BatteryCharging className="h-3.5 w-3.5" />
                      CHARGING
                    </div>
                    <p className="font-mono text-sm text-[var(--ink)]">
                      {shortDateTime(detail.start_iso)} →{" "}
                      {shortDateTime(detail.end_iso)}
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                      label="Duración"
                      value={formatNumber(detail.duration_min, 1)}
                      unit="min"
                      hint={`${formatInteger(detail.points)} muestras`}
                    />
                    <MetricCard
                      label="Δ SOC"
                      value={`${formatInteger(detail.soc_start)}→${formatInteger(detail.soc_end)}`}
                      unit={`+${formatNumber(detail.soc_delta, 0)}%`}
                      tone="good"
                    />
                    <MetricCard
                      label="Energía est."
                      value={formatNumber(detail.energy_kwh_est, 2)}
                      unit="kWh"
                      hint="Integración |P|·Δt"
                      tone="energy"
                    />
                    <MetricCard
                      label="Voltaje medio"
                      value={formatNumber(detail.voltage_avg, 1)}
                      unit="V"
                    />
                    <MetricCard
                      label="Temp. celda máx"
                      value={formatNumber(detail.temp_max, 1)}
                      unit="°C"
                      hint={`Probe #${detail.temp_high_probe}`}
                      tone={detail.temp_max >= 38 ? "warn" : "good"}
                    />
                    <MetricCard
                      label="Temp. celda mín"
                      value={formatNumber(detail.temp_min, 1)}
                      unit="°C"
                      hint={`Probe #${detail.temp_low_probe}`}
                    />
                    <MetricCard
                      label="Δ térmica"
                      value={formatNumber(detail.temp_max - detail.temp_min, 1)}
                      unit="°C"
                      hint="Máx − mín en el ciclo"
                    />
                    <MetricCard
                      label="Dispositivo"
                      value={detail.device_id.replace("Sentinel_", "")}
                      hint={detail.device_id}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--line)] bg-white/70 px-4 py-3">
                    <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                      <Clock3 className="h-3.5 w-3.5" /> Inicio / fin
                    </div>
                    <p className="font-mono text-sm text-[var(--ink)]">
                      {shortTime(detail.start_iso)} · {shortTime(detail.end_iso)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--line)] bg-white/70 px-4 py-3">
                    <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                      <Zap className="h-3.5 w-3.5" /> Ganancia SOC
                    </div>
                    <p className="font-mono text-sm text-[var(--ink)]">
                      +{formatNumber(detail.soc_delta, 1)} puntos porcentuales
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--line)] bg-white/70 px-4 py-3">
                    <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                      <Thermometer className="h-3.5 w-3.5" /> Estrés térmico
                    </div>
                    <p className="font-mono text-sm text-[var(--ink)]">
                      Δ {formatNumber(detail.temp_max - detail.temp_min, 1)} °C
                      en el ciclo
                    </p>
                  </div>
                </div>

                <CellBehaviorPanel
                  data={detail.series}
                  startTelemetry={{
                    highest_cell_voltage_V: detail.cell_high_start_V,
                    lowest_cell_voltage_V: detail.cell_low_start_V,
                    highest_cell_index: detail.series[0]?.highest_cell_index ?? 0,
                    lowest_cell_index: detail.series[0]?.lowest_cell_index ?? 0,
                  }}
                  endTelemetry={{
                    highest_cell_voltage_V: detail.cell_high_end_V,
                    lowest_cell_voltage_V: detail.cell_low_end_V,
                    highest_cell_index: detail.cell_high_index_end,
                    lowest_cell_index: detail.cell_low_index_end,
                  }}
                  deltaStartMv={detail.cell_delta_start_mV}
                  deltaEndMv={detail.cell_delta_end_mV}
                  deltaMaxMv={detail.cell_delta_max_mV}
                  deltaAvgMv={detail.cell_delta_avg_mV}
                />

                <TelemetryCharts
                  data={detail.series}
                  loading={loading}
                  mode="day"
                />
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--line)] bg-white/50 px-6 py-20 text-center text-sm text-[var(--muted)]">
                {loading
                  ? "Cargando comportamiento de carga…"
                  : "Selecciona un ciclo de carga para ver el detalle."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
