import type { TelemetryCan } from "@/lib/types";
import { formatNumber, tempTone } from "@/lib/format";

type Props = {
  telemetry: TelemetryCan;
};

export function ThermalPanel({ telemetry }: Props) {
  const maxTone = tempTone(telemetry.maximum_temp_value_C);
  const minTone = tempTone(telemetry.minimum_temp_value_C);
  const spread =
    telemetry.maximum_temp_value_C - telemetry.minimum_temp_value_C;

  const toneColor = (tone: ReturnType<typeof tempTone>) =>
    tone === "good"
      ? "var(--good)"
      : tone === "warn"
        ? "var(--warn)"
        : "var(--critical)";

  return (
    <section className="rounded-xl border border-[var(--line)] bg-white/75 p-4 backdrop-blur-sm">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
          Térmica del pack
        </h3>
        <span className="font-mono text-sm text-[var(--muted)]">
          Δ {formatNumber(spread, 1)} °C
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-[var(--surface-soft)] px-3 py-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Máxima
          </p>
          <p
            className="mt-1 font-mono text-3xl font-semibold"
            style={{ color: toneColor(maxTone) }}
          >
            {formatNumber(telemetry.maximum_temp_value_C, 0)}
            <span className="text-sm text-[var(--muted)]"> °C</span>
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Probe #{telemetry.highest_temp_probe_index}
          </p>
        </div>
        <div className="rounded-lg bg-[var(--surface-soft)] px-3 py-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Mínima
          </p>
          <p
            className="mt-1 font-mono text-3xl font-semibold"
            style={{ color: toneColor(minTone) }}
          >
            {formatNumber(telemetry.minimum_temp_value_C, 0)}
            <span className="text-sm text-[var(--muted)]"> °C</span>
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Probe #{telemetry.lowest_temp_probe_index}
          </p>
        </div>
      </div>
    </section>
  );
}
