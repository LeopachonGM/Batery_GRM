import type { TelemetryCan } from "@/lib/types";
import { cellDeltaMv, formatNumber } from "@/lib/format";

type Props = {
  telemetry: TelemetryCan;
};

export function CellBalancePanel({ telemetry }: Props) {
  const delta = cellDeltaMv(
    telemetry.highest_cell_voltage_V,
    telemetry.lowest_cell_voltage_V,
  );
  const tone =
    delta > 80 ? "critical" : delta > 40 ? "warn" : "good";
  const toneColor =
    tone === "good"
      ? "var(--good)"
      : tone === "warn"
        ? "var(--warn)"
        : "var(--critical)";

  return (
    <section className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
          Balance de celdas
        </h3>
        <span
          className="font-mono text-sm font-semibold"
          style={{ color: toneColor }}
        >
          Δ {formatNumber(delta, 0)} mV
        </span>
      </div>

      <div className="space-y-4">
        <div>
          <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
            <span>
              Máx · celda #{telemetry.highest_cell_index}
            </span>
            <span className="font-mono text-[var(--ink)]">
              {formatNumber(telemetry.highest_cell_voltage_V, 3)} V
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--track)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
              style={{
                width: `${Math.min(100, (telemetry.highest_cell_voltage_V / 3.65) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
            <span>
              Mín · celda #{telemetry.lowest_cell_index}
            </span>
            <span className="font-mono text-[var(--ink)]">
              {formatNumber(telemetry.lowest_cell_voltage_V, 3)} V
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--track)]">
            <div
              className="h-full rounded-full bg-slate-400 transition-all duration-500"
              style={{
                width: `${Math.min(100, (telemetry.lowest_cell_voltage_V / 3.65) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
        Diferencia entre celda más alta y más baja. Un Δ elevado indica
        desbalance que conviene revisar en mantenimiento.
      </p>
    </section>
  );
}
