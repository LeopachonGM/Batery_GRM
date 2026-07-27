"use client";

import type { GpsDocument } from "@/lib/types";
import { chargingLabel, formatNumber, socTone } from "@/lib/format";

type Props = {
  devices: GpsDocument[];
  selectedId: string | null;
  onSelect: (deviceId: string) => void;
};

export function DeviceRail({ devices, selectedId, onSelect }: Props) {
  if (!devices.length) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--line)] bg-white/50 px-4 py-6 text-center text-sm text-[var(--muted)]">
        No hay dispositivos con telemetría reciente.
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-1">
      {devices.map((device) => {
        const active = device.device_id === selectedId;
        const soc = device.telemetry_can.soc_percentage;
        const tone = socTone(soc);

        return (
          <button
            key={device.device_id}
            type="button"
            onClick={() => onSelect(device.device_id)}
            className={`min-w-[220px] shrink-0 rounded-xl border px-4 py-3 text-left transition-all duration-300 ${
              active
                ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[0_0_0_1px_var(--accent)]"
                : "border-[var(--line)] bg-white/70 hover:border-[var(--accent-muted)] hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-semibold tracking-tight text-[var(--ink)]">
                {device.device_id}
              </span>
              <span
                className={`h-2 w-2 rounded-full ${
                  tone === "good"
                    ? "bg-[var(--good)]"
                    : tone === "warn"
                      ? "bg-[var(--warn)]"
                      : "bg-[var(--critical)]"
                }`}
              />
            </div>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <p className="font-mono text-2xl font-semibold leading-none text-[var(--ink)]">
                  {soc}
                  <span className="ml-0.5 text-xs text-[var(--muted)]">%</span>
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
                  {chargingLabel(device.telemetry_can.charging_status)}
                </p>
              </div>
              <p className="font-mono text-sm text-[var(--muted)]">
                {formatNumber(device.telemetry_can.total_voltage_V, 0)} V
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
