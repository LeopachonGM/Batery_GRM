"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapPinned,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
} from "lucide-react";
import type { GpsDocument } from "@/lib/types";
import { formatNumber, shortDateTime } from "@/lib/format";
import {
  DATA_CUTOFF_YMD,
  REALTIME_WINDOWS,
  defaultSelectableYmd,
  todayYmd,
  type RealtimeWindow,
} from "@/lib/time-range";
import { AppNav } from "@/components/AppNav";
import { MetricCard } from "./MetricCard";

type TrackPoint = {
  lat: number;
  lon: number;
  speed_kmh: number;
  timestamp_iso: string;
  timestamp_unix: number;
};

type TrackMode = "realtime" | "day";

export function MapDashboard() {
  const maxDate = useMemo(() => todayYmd(), []);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mapReady, setMapReady] = useState(false);

  const [devices, setDevices] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<TrackMode>("realtime");
  const [windowMin, setWindowMin] = useState<RealtimeWindow>(60);
  const [selectedDate, setSelectedDate] = useState(defaultSelectableYmd);

  const [route, setRoute] = useState<TrackPoint[]>([]);
  const [current, setCurrent] = useState<TrackPoint | null>(null);
  const [totalMatched, setTotalMatched] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/telemetry/latest", { cache: "no-store" });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error dispositivos");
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

  const pushToMap = useCallback(
    (nextRoute: TrackPoint[], nextCurrent: TrackPoint | null) => {
      const frame = iframeRef.current?.contentWindow;
      if (!frame) return;
      frame.postMessage(
        {
          type: "sentinel-map-update",
          lat: nextCurrent?.lat ?? null,
          lon: nextCurrent?.lon ?? null,
          trayecto: nextRoute.map((p) => ({ lat: p.lat, lon: p.lon })),
        },
        "*",
      );
    },
    [],
  );

  const loadTrack = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!selectedId) return;
      const silent = opts?.silent === true;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const params = new URLSearchParams({
          device_id: selectedId,
          mode,
          max: "900",
        });
        if (mode === "realtime") params.set("window", String(windowMin));
        else params.set("date", selectedDate);

        const res = await fetch(`/api/telemetry/track?${params}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error al cargar trayecto");

        const nextRoute = (json.route || []) as TrackPoint[];
        const nextCurrent = (json.current || null) as TrackPoint | null;
        setRoute(nextRoute);
        setCurrent(nextCurrent);
        setTotalMatched(Number(json.total_matched || 0));
        setFetchedAt(json.fetched_at);
        if (mapReady) pushToMap(nextRoute, nextCurrent);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error de conexión");
        if (!silent) {
          setRoute([]);
          setCurrent(null);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedId, mode, windowMin, selectedDate, mapReady, pushToMap],
  );

  useEffect(() => {
    void loadTrack();
  }, [loadTrack]);

  useEffect(() => {
    if (mode !== "realtime") return;
    const id = window.setInterval(
      () => void loadTrack({ silent: true }),
      3000,
    );
    return () => window.clearInterval(id);
  }, [mode, loadTrack]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.data?.type === "sentinel-map-ready") {
        setMapReady(true);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!mapReady) return;
    pushToMap(route, current);
  }, [mapReady, route, current, pushToMap]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
      <div className="pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(14,165,164,0.16),transparent_70%)] blur-2xl" />

      <div className="relative mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--accent)]">
              Fleet tracking
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
              Mapa de <span className="text-[var(--accent)]">recorrido</span>
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--muted)]">
              Trayecto histórico por coordenadas GPS y posición actual del bus
              (OpenLayers · assets de <span className="font-mono">/static</span>
              ).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AppNav />
            <button
              type="button"
              onClick={() => void loadTrack()}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/80 px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        </header>

        <section className="mb-4 rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                  Dispositivo
                </label>
                <select
                  value={selectedId ?? ""}
                  onChange={(e) => setSelectedId(e.target.value || null)}
                  className="mt-2 block rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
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
                  Modo
                </label>
                <div className="mt-2 inline-flex rounded-full border border-[var(--line)] bg-[var(--surface-soft)] p-1">
                  <button
                    type="button"
                    onClick={() => setMode("realtime")}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      mode === "realtime"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    En vivo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("day")}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      mode === "day"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    Por día
                  </button>
                </div>
              </div>

              {mode === "realtime" ? (
                <div>
                  <label className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                    Ventana
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {REALTIME_WINDOWS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setWindowMin(opt.value)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                          windowMin === opt.value
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--line)] text-[var(--muted)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    min={DATA_CUTOFF_YMD}
                    max={maxDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="mt-2 block rounded-lg border border-[var(--line)] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}
            </div>

            <p className="text-xs text-[var(--muted)]">
              {totalMatched.toLocaleString("es-CO")} pts GPS · mapa{" "}
              {route.length.toLocaleString("es-CO")} ·{" "}
              {fetchedAt ? shortDateTime(fetchedAt) : "—"}
            </p>
          </div>
        </section>

        {error ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Posición actual"
            value={
              current
                ? `${formatNumber(current.lat, 5)}`
                : "Sin fix"
            }
            unit={current ? ` / ${formatNumber(current.lon, 5)}` : undefined}
            hint={current ? shortDateTime(current.timestamp_iso) : "lat/lon = 0 filtrados"}
            tone="energy"
          />
          <MetricCard
            label="Velocidad"
            value={current ? formatNumber(current.speed_kmh, 1) : "—"}
            unit="km/h"
          />
          <MetricCard
            label="Puntos de ruta"
            value={String(route.length)}
            hint={`${totalMatched} válidos en filtro`}
          />
          <MetricCard
            label="Modo"
            value={mode === "realtime" ? "En vivo" : selectedDate}
            hint={mode === "realtime" ? `Últimos ${windowMin} min` : "00:00 → 23:59"}
          />
        </div>

        <section className="overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2 text-xs text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <MapPinned className="h-3.5 w-3.5 text-[var(--accent)]" />
              OpenLayers · `/map/mapa_trayecto.html`
            </span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <RouteIcon className="h-3.5 w-3.5" /> Recorrido
              </span>
              <span className="inline-flex items-center gap-1">
                <Navigation className="h-3.5 w-3.5" /> Bus actual
              </span>
            </span>
          </div>
          <div className="relative h-[62vh] min-h-[420px] w-full bg-slate-100">
            <iframe
              ref={iframeRef}
              title="Mapa de recorrido del bus"
              src="/map/mapa_trayecto.html"
              className="h-full w-full border-0"
            />
            {loading ? (
              <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-white/80 to-transparent px-4 py-3 text-center text-xs text-[var(--muted)]">
                Actualizando trayecto GPS…
              </div>
            ) : null}
            {!loading && !current && route.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-[var(--muted)]">
                No hay coordenadas válidas para este filtro (muchas llegan en
                0,0).
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
