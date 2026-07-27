"use client";

type Props = {
  value: number;
  size?: number;
};

export function SocGauge({ value, size = 220 }: Props) {
  const clamped = Math.max(0, Math.min(100, value));
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (clamped / 100) * circumference;
  const offset = circumference - progress;

  const color =
    clamped >= 40 ? "var(--good)" : clamped >= 20 ? "var(--warn)" : "var(--critical)";

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">
          SOC
        </p>
        <p className="font-mono text-5xl font-semibold leading-none tracking-tight text-[var(--ink)]">
          {Math.round(clamped)}
          <span className="text-xl text-[var(--muted)]">%</span>
        </p>
        <p className="mt-2 text-xs text-[var(--muted)]">Estado de carga</p>
      </div>
    </div>
  );
}
