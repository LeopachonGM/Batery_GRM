"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BatteryCharging,
  Bolt,
  MapPin,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { GpsDocument, HistoryPoint } from "@/lib/types";
import {
  chargingLabel,
  formatInteger,
  formatNumber,
  shortDateTime,
} from "@/lib/format";
import {
  REALTIME_WINDOWS,
  type RealtimeWindow,
} from "@/lib/time-range";
import { AppNav } from "@/components/AppNav";
import { DeviceRail } from "./DeviceRail";
import { SocGauge } from "./SocGauge";
import { MetricCard } from "./MetricCard";
import { TelemetryCharts } from "./TelemetryCharts";
import { CellBalancePanel } from "./CellBalancePanel";
import { ThermalPanel } from "./ThermalPanel";

const REFRESH_MS = 8000;

export function RealtimeDashboard() {
  const [windowMin, setWindowMin] = useState<RealtimeWindow>(60);
  const [devices, setDevices] = useState<GpsDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  const selected = useMemo(
    () => devices.find((d) => d.device_id === selectedId) ?? null,
    [devices, selectedId],
  );

  const loadLatest = useCallback(async () => {
    const res = await fetch("/api/telemetry/latest", { cache: "no-store" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Error al cargar telemetría");
    const data = json.data as GpsDocument[];
    setDevices(data);
    setFetchedAt(json.fetched_at);
    setSelectedId((prev) => {
      if (prev && data.some((d) => d.device_id === prev)) return prev;
      return data[0]?.device_id ?? null;
    });
    setLive(true);
  }, []);

  const loadHistory = useCallback(
    async (deviceId: string) => {
      setHistoryLoading(true);
      try {
        const params = new URLSearchParams({
          device_id: deviceId,
          mode: "realtime",
          window: String(windowMin),
          limit: "300",
        });
        const res = await fetch(`/api/telemetry/history?${params}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error al cargar historial");
        setHistory(json.data as HistoryPoint[]);
      } finally {
        setHistoryLoading(false);
      }
    },
    [windowMin],
  );

  const refresh = useCallback(async () => {
    try {
      setError(null);
      await loadLatest();
    } catch (err) {
      setLive(false);
      setError(err instanceof Error ? err.message : "Error de conexión");
    } finally {
      setLoading(false);
    }
  }, [loadLatest]);

  useEffect(() => {
    setLoading(true);
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const id = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    if (!selectedId) {
      setHistory([]);
      return;
    }
    void loadHistory(selectedId).catch((err) => {
      setError(err instanceof Error ? err.message : "Error de historial");
    });
  }, [selectedId, loadHistory, fetchedAt]);

  const t = selected?.telemetry_can;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
      <div className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(14,165,164,0.18),transparent_70%)] blur-2xl" />
      <div className="pointer-events-none absolute right-0 top-40 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.12),transparent_70%)] blur-2xl" />

      <div className="relative mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--accent)]">
              Sentinel Live telemetry
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
              Tiempo <span className="text-[var(--accent)]">real</span>
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--muted)]">
              Última telemetría del pack HV con auto-refresh cada{" "}
              {REFRESH_MS / 1000}s.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AppNav />
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                live
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {live ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {live ? "En vivo" : "Sin enlace"}
            </div>
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/80 px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading || historyLoading ? "animate-spin" : ""}`}
              />
              Actualizar
            </button>
          </div>
        </header>

        <section className="mb-5 rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                Ventana
              </span>
              {REALTIME_WINDOWS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setWindowMin(option.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    windowMin === option.value
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--line)] bg-white text-[var(--muted)] hover:border-[var(--accent-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="font-mono text-xs text-[var(--muted)]">
              {fetchedAt ? shortDateTime(fetchedAt) : "—"}
            </p>
          </div>
        </section>

        {error ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <section className="mb-5">
          <DeviceRail
            devices={devices}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </section>

        {loading && !selected ? (
          <div className="rounded-xl border border-[var(--line)] bg-white/70 px-6 py-16 text-center text-sm text-[var(--muted)]">
            Conectando y leyendo telemetría en vivo…
          </div>
        ) : null}

        {selected && t ? (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
              <section className="rounded-xl border border-[var(--line)] bg-white/80 p-5 backdrop-blur-sm">
                <SocGauge value={t.soc_percentage} />
                <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-4">
                  <div className="flex items-center gap-2 text-sm text-[var(--ink)]">
                    <BatteryCharging className="h-4 w-4 text-[var(--accent)]" />
                    {chargingLabel(t.charging_status)}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
                    <MapPin className="h-4 w-4" />
                    {selected.status_gps || "Sin estado GPS"}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
                    <Activity className="h-4 w-4" />
                    {shortDateTime(selected.timestamp_iso)}
                  </div>
                </div>
              </section>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard
                  label="Voltaje total"
                  value={formatNumber(t.total_voltage_V, 1)}
                  unit="V"
                  hint="Pack HV"
                  tone="energy"
                />
                <MetricCard
                  label="Corriente"
                  value={formatNumber(t.total_current_A, 1)}
                  unit="A"
                  hint={
                    t.total_current_A < 0
                      ? "Descarga / regeneración"
                      : "Carga / tracción"
                  }
                  tone={t.total_current_A < 0 ? "warn" : "good"}
                />
                <MetricCard
                  label="Potencia"
                  value={formatNumber(t.realtime_power_kW, 1)}
                  unit="kW"
                  hint="Tiempo real"
                  tone="energy"
                />
                <MetricCard
                  label="Carga acumulada"
                  value={formatInteger(t.cumulative_charge_kWh)}
                  unit="kWh"
                />
                <MetricCard
                  label="Temp. máx / mín"
                  value={`${formatNumber(t.maximum_temp_value_C, 0)}/${formatNumber(t.minimum_temp_value_C, 0)}`}
                  unit="°C"
                  tone={t.maximum_temp_value_C >= 38 ? "warn" : "good"}
                />
                <MetricCard
                  label="Dispositivo"
                  value={selected.device_id.replace("Sentinel_", "")}
                  hint={selected.device_id}
                />
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <CellBalancePanel telemetry={t} />
              <ThermalPanel telemetry={t} />
            </div>

            <TelemetryCharts
              data={history}
              loading={historyLoading}
              mode="realtime"
            />

            <section className="rounded-xl border border-[var(--line)] bg-white/70 px-4 py-3 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Bolt className="h-3.5 w-3.5 text-[var(--accent)]" />
                Ventana {windowMin} min · refresh cada {REFRESH_MS / 1000}s
              </span>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
