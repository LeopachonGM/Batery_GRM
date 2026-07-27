type Props = {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: "neutral" | "good" | "warn" | "critical" | "energy";
};

const toneClass: Record<NonNullable<Props["tone"]>, string> = {
  neutral: "text-[var(--ink)]",
  good: "text-[var(--good)]",
  warn: "text-[var(--warn)]",
  critical: "text-[var(--critical)]",
  energy: "text-[var(--accent)]",
};

export function MetricCard({
  label,
  value,
  unit,
  hint,
  tone = "neutral",
}: Props) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white/75 px-4 py-3 backdrop-blur-sm">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--muted)]">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={`font-mono text-2xl font-semibold tracking-tight ${toneClass[tone]}`}>
          {value}
        </span>
        {unit ? (
          <span className="text-xs font-medium text-[var(--muted)]">{unit}</span>
        ) : null}
      </div>
      {hint ? <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}
