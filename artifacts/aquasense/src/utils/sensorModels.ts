import { MetricType } from "./thresholds";

// ─── Sensors ─────────────────────────────────────────────────────────────────

export const SENSORS = ["River Station A", "Treatment Plant B", "Distribution Point C"] as const;
export type SensorName = (typeof SENSORS)[number];

// ─── Metrics ─────────────────────────────────────────────────────────────────

export const METRICS: MetricType[] = ["pH", "Turbidity", "Temperature", "DO", "TDS"];

export const METRIC_UNITS: Record<MetricType, string> = {
  pH: "",
  Turbidity: " NTU",
  Temperature: "°C",
  DO: " mg/L",
  TDS: " ppm",
};

export const METRIC_LABELS: Record<MetricType, string> = {
  pH: "pH Level",
  Turbidity: "Turbidity",
  Temperature: "Temperature",
  DO: "Dissolved Oxygen",
  TDS: "TDS",
};

// ─── Baselines ───────────────────────────────────────────────────────────────

/** Sensor-independent baseline values. */
const BASE_VALUES: Record<MetricType, number> = {
  pH: 7.2,
  Turbidity: 2.5,
  Temperature: 20,
  DO: 8,
  TDS: 350,
};

/** Sensor-specific baseline drifts. */
export const BASELINE: Record<SensorName, Partial<Record<MetricType, number>>> = {
  "River Station A": { pH: -0.15, Turbidity: 0.8 },
  "Treatment Plant B": { TDS: 40, DO: 0.3 },
  "Distribution Point C": { Temperature: 1.2, pH: 0.1 },
};

export function getBaseline(sensor: SensorName, metric: MetricType): number {
  return BASE_VALUES[metric] + (BASELINE[sensor][metric] ?? 0);
}
