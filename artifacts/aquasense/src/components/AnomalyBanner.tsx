import { AnomalyEvent } from "../utils/anomalyEngine";

interface AnomalyBannerProps {
  anomalies: AnomalyEvent[];
  onDismiss: (id: string) => void;
}

const SEVERITY_TONE: Record<
  AnomalyEvent["severity"],
  { bg: string; border: string; text: string }
> = {
  CRITICAL: {
    bg: "var(--danger-soft)",
    border: "color-mix(in srgb, var(--danger) 30%, transparent)",
    text: "var(--danger)",
  },
  HIGH: {
    bg: "var(--warning-soft)",
    border: "color-mix(in srgb, var(--warning) 30%, transparent)",
    text: "var(--warning)",
  },
  MEDIUM: {
    bg: "var(--warning-soft)",
    border: "color-mix(in srgb, var(--warning) 30%, transparent)",
    text: "var(--warning)",
  },
  LOW: {
    bg: "var(--accent-soft)",
    border: "color-mix(in srgb, var(--accent) 30%, transparent)",
    text: "var(--accent)",
  },
};

function formatTime(ts: Date | string): string {
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function AnomalyBanner({ anomalies, onDismiss }: AnomalyBannerProps) {
  const active = anomalies.filter((a) => !a.resolved);
  if (active.length === 0) return null;

  return (
    <div className="space-y-2" data-testid="anomaly-banners">
      {active.slice(0, 3).map((anomaly) => {
        const tone = SEVERITY_TONE[anomaly.severity] ?? SEVERITY_TONE.CRITICAL;
        const timeStr = formatTime(anomaly.timestamp);

        return (
          <div
            key={anomaly.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs"
            style={{ backgroundColor: tone.bg, borderColor: tone.border }}
            data-testid={`anomaly-banner-${anomaly.id}`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-mono font-semibold" style={{ color: tone.text }}>
                {anomaly.severity}
              </span>
              <span className="font-medium text-[var(--fg)]">{anomaly.sensor}</span>
              <span className="font-mono tabular-nums" style={{ color: tone.text }}>
                {anomaly.threshold}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {timeStr && (
                <span className="font-mono text-[11px] tabular-nums text-[var(--fg-muted)]">
                  {timeStr}
                </span>
              )}
              <button
                type="button"
                onClick={() => onDismiss(anomaly.id)}
                className="text-xs font-medium text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
                aria-label="Dismiss alert"
                data-testid={`dismiss-anomaly-${anomaly.id}`}
              >
                Dismiss
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
