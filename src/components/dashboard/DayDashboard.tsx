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
import { DATA_CUTOFF_YMD, defaultSelectableYmd, todayYmd } from "@/lib/time-range";
import { AppNav } from "@/components/AppNav";
import { DeviceRail } from "./DeviceRail";
import { SocGauge } from "./SocGauge";
import { MetricCard } from "./MetricCard";
import { TelemetryCharts } from "./TelemetryCharts";
import { CellBalancePanel } from "./CellBalancePanel";
import { ThermalPanel } from "./ThermalPanel";

function dayStats(history: HistoryPoint[]) {
  if (!history.length) {
    return {
      socMin: 0,
      socMax: 0,
      powerAvg: 0,
      powerMax: 0,
      currentAvg: 0,
      tempMax: 0,
    };
  }
  let socMin = Infinity;
  let socMax = -Infinity;
  let powerSum = 0;
  let powerMax = -Infinity;
  let currentSum = 0;
  let tempMax = -Infinity;
  for (const p of history) {
    socMin = Math.min(socMin, p.soc_percentage);
    socMax = Math.max(socMax, p.soc_percentage);
    powerSum += p.realtime_power_kW;
    powerMax = Math.max(powerMax, p.realtime_power_kW);
    currentSum += p.total_current_A;
    tempMax = Math.max(tempMax, p.maximum_temp_value_C);
  }
  const n = history.length;
  return {
    socMin,
    socMax,
    powerAvg: powerSum / n,
    powerMax,
    currentAvg: currentSum / n,
    tempMax,
  };
}

export function DayDashboard() {
  const maxDate = useMemo(() => todayYmd(), []);
  const [selectedDate, setSelectedDate] = useState(defaultSelectableYmd);
  const [devices, setDevices] = useState<GpsDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [dataStart, setDataStart] = useState<string | null>(null);
  const [dataEnd, setDataEnd] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  const selected = useMemo(
    () => devices.find((d) => d.device_id === selectedId) ?? null,
    [devices, selectedId],
  );

  const stats = useMemo(() => dayStats(history), [history]);

  const loadLatest = useCallback(async () => {
    const res = await fetch(
      `/api/telemetry/latest?date=${encodeURIComponent(selectedDate)}`,
      { cache: "no-store" },
    );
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
  }, [selectedDate]);

  const loadHistory = useCallback(
    async (deviceId: string) => {
      setHistoryLoading(true);
      try {
        const params = new URLSearchParams({
          device_id: deviceId,
          mode: "day",
          date: selectedDate,
        });
        const res = await fetch(`/api/telemetry/history?${params}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error al cargar historial");
        const points = json.data as HistoryPoint[];
        setHistory(points);
        setHistoryTotal(Number(json.total_matched ?? json.count ?? 0));
        setDataStart(
          (json.data_start as string | null) ||
            points[0]?.timestamp_iso ||
            null,
        );
        setDataEnd(
          (json.data_end as string | null) ||
            points[points.length - 1]?.timestamp_iso ||
            null,
        );
      } finally {
        setHistoryLoading(false);
      }
    },
    [selectedDate],
  );

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      await loadLatest();
    } catch (err) {
      setLive(false);
      setError(err instanceof Error ? err.message : "Error de conexión");
    } finally {
      setLoading(false);
    }
  }, [loadLatest]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!selectedId) {
      setHistory([]);
      setHistoryTotal(0);
      setDataStart(null);
      setDataEnd(null);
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
              Sentinel Fleet HV Telemetry
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
              Sentinel<span className="text-[var(--accent)]">HV</span>
            </h1>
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
              {live ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {live ? "Conectado" : "Sin enlace"}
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <label className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                Selecciona el día
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <input
                  type="date"
                  value={selectedDate}
                  min={DATA_CUTOFF_YMD}
                  max={maxDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 font-mono text-sm text-[var(--ink)] outline-none transition focus:border-[var(--accent)]"
                />
                <p className="font-mono text-sm text-[var(--ink)]">
                  {dataStart && dataEnd ? (
                    <>
                      <span className="text-[var(--muted)]">
                        {shortDateTime(dataStart)}
                      </span>
                      <span className="mx-2 text-[var(--muted)]">→</span>
                      <span className="text-[var(--muted)]">
                        {shortDateTime(dataEnd)}
                      </span>
                    </>
                  ) : (
                    <>
                      {selectedDate}{" "}
                      <span className="text-[var(--muted)]">primer registro</span>
                      <span className="mx-2 text-[var(--muted)]">→</span>
                      {selectedDate}{" "}
                      <span className="text-[var(--muted)]">último registro</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-[var(--muted)]">
              <p>{historyTotal.toLocaleString("es-CO")} registros en el día</p>
              <p className="font-mono">{fetchedAt ? shortDateTime(fetchedAt) : "—"}</p>
            </div>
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
          {!loading && devices.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--muted)]">
              No hay telemetría para el {selectedDate}.
            </p>
          ) : null}
        </section>

        {loading && !selected ? (
          <div className="rounded-xl border border-[var(--line)] bg-white/70 px-6 py-16 text-center text-sm text-[var(--muted)]">
            Cargando datos del día…
          </div>
        ) : null}

        {selected && t ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="SOC mín / máx"
                value={`${formatInteger(stats.socMin)}–${formatInteger(stats.socMax)}`}
                unit="%"
                hint="Rango del día"
                tone="energy"
              />
              <MetricCard
                label="Potencia media"
                value={formatNumber(stats.powerAvg, 1)}
                unit="kW"
                hint={`Pico ${formatNumber(stats.powerMax, 1)} kW`}
              />
              <MetricCard
                label="Corriente media"
                value={formatNumber(stats.currentAvg, 1)}
                unit="A"
              />
              <MetricCard
                label="Temp. máxima"
                value={formatNumber(stats.tempMax, 0)}
                unit="°C"
                tone={stats.tempMax >= 38 ? "warn" : "good"}
              />
            </div>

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
                    Último del día · {shortDateTime(selected.timestamp_iso)}
                  </div>
                </div>
              </section>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard
                  label="Voltaje (cierre)"
                  value={formatNumber(t.total_voltage_V, 1)}
                  unit="V"
                  tone="energy"
                />
                <MetricCard
                  label="Corriente (cierre)"
                  value={formatNumber(t.total_current_A, 1)}
                  unit="A"
                />
                <MetricCard
                  label="Potencia (cierre)"
                  value={formatNumber(t.realtime_power_kW, 1)}
                  unit="kW"
                />
                <MetricCard
                  label="Carga acumulada"
                  value={formatInteger(t.cumulative_charge_kWh)}
                  unit="kWh"
                />
                <MetricCard
                  label="Velocidad"
                  value={formatNumber(selected.location.speed_kmh, 1)}
                  unit="km/h"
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

            <TelemetryCharts data={history} loading={historyLoading} mode="day" />

            <section className="rounded-xl border border-[var(--line)] bg-white/70 px-4 py-3 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Bolt className="h-3.5 w-3.5 text-[var(--accent)]" />
                {dataStart && dataEnd
                  ? `Datos del día: ${dataStart} → ${dataEnd}`
                  : `Sin registros aún para ${selectedDate} (se muestran desde el primer dato hasta el último disponible)`}
              </span>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
