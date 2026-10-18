import { MetricType, StatusType, getStatus } from "./thresholds";

export interface AnomalyEvent {
  id: string;
  sensor: string;
  metric: MetricType;
  value: number;
  threshold: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  timestamp: Date;
  resolved: boolean;
  resolvedAt?: Date;
}

/** Consecutive unsafe readings required before an alert is raised. */
export const CONSECUTIVE_UNSAFE_READINGS = 3;

/** Consecutive safe readings required before an active alert auto-resolves. */
export const AUTO_RESOLVE_SAFE_READINGS = 3;

function getSeverity(status: StatusType): "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" {
  if (status === "DANGER") return "CRITICAL";
  return "HIGH";
}

const METRIC_UNITS: Record<MetricType, string> = {
  pH: "",
  Turbidity: " NTU",
  Temperature: "°C",
  DO: " mg/L",
  TDS: " ppm",
};

/**
 * Checks a single metric reading against its thresholds.
 *
 * Alerting rules:
 * - Requires CONSECUTIVE_UNSAFE_READINGS unsafe readings in a row.
 * - Once an alert has fired for a metric, `alerted` stays set until the metric
 *   returns to SAFE. This prevents acknowledged alerts from instantly
 *   re-appearing while the unsafe condition persists (including after the user
 *   acknowledges them).
 */
export function checkAnomaly(
  sensor: string,
  metric: MetricType,
  value: number,
  existingAnomalies: AnomalyEvent[],
  consecutiveCounts: Record<string, number>,
  alerted: Record<string, boolean>,
): AnomalyEvent | null {
  const key = `${sensor}-${metric}`;
  const status = getStatus(metric, value);

  if (status === "SAFE") {
    consecutiveCounts[key] = 0;
    alerted[key] = false;
    return null;
  }

  if (alerted[key]) {
    // Already alerted for this condition; wait for it to clear first.
    consecutiveCounts[key] = 0;
    return null;
  }

  consecutiveCounts[key] = (consecutiveCounts[key] ?? 0) + 1;

  if (consecutiveCounts[key] < CONSECUTIVE_UNSAFE_READINGS) return null;

  const alreadyActive = existingAnomalies.some(
    (a) => a.sensor === sensor && a.metric === metric && !a.resolved,
  );

  consecutiveCounts[key] = 0;
  alerted[key] = true;

  // An unresolved alert already exists (e.g. restored from persistence);
  // suppress duplicates but keep the metric disarmed until it clears.
  if (alreadyActive) return null;

  return {
    id: `${key}-${Date.now()}`,
    sensor,
    metric,
    value,
    threshold: `${metric}: ${value.toFixed(2)}${METRIC_UNITS[metric]} — ${status}`,
    severity: getSeverity(status),
    timestamp: new Date(),
    resolved: false,
  };
}

export function resetConsecutiveCount(
  sensor: string,
  metric: MetricType,
  consecutiveCounts: Record<string, number>,
): void {
  consecutiveCounts[`${sensor}-${metric}`] = 0;
}
