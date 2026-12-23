interface WaterQualityGaugeProps {
  score: number;
  sensorName: string;
  offline?: boolean;
}

function getScoreMeta(score: number, offline: boolean): { label: string; color: string } {
  if (offline) return { label: "Offline", color: "var(--fg-muted)" };
  if (score >= 75) return { label: "Excellent", color: "var(--safe)" };
  if (score >= 45) return { label: "Good", color: "var(--warning)" };
  if (score >= 20) return { label: "Poor", color: "var(--warning)" };
  return { label: "Critical", color: "var(--danger)" };
}

export function WaterQualityGauge({
  score,
  sensorName,
  offline = false,
}: WaterQualityGaugeProps) {
  const clamped = offline ? 0 : Math.max(0, Math.min(100, Math.round(score)));
  const meta = getScoreMeta(clamped, offline);

  return (
    <div
      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
      data-testid="water-quality-gauge"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--fg)]">{sensorName}</span>
          <span className="text-xs text-[var(--fg-muted)]">
            {offline ? "Offline" : "Live"}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-sm tabular-nums">
          <span className="font-semibold text-[var(--fg)]">
            {offline ? "—" : clamped}
            <span className="font-normal text-[var(--fg-muted)]"> / 100</span>
          </span>
          <span className="text-[var(--fg-muted)]">·</span>
          <span className="font-medium" style={{ color: meta.color }}>
            {meta.label}
          </span>
        </div>
      </div>

      <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{
            width: `${clamped}%`,
            backgroundColor: meta.color,
          }}
        />
      </div>
    </div>
  );
}
