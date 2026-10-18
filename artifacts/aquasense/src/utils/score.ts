import { METRICS } from "./sensorModels";
import { MetricType } from "./thresholds";

/**
 * Single source of truth for the Water Quality Score, used by the Dashboard,
 * Analytics, Assistant and Copilot so every surface reports the same number.
 *
 * Formula: per-metric weights are fully awarded for SAFE readings, multiplied
 * by WARNING_FACTOR for WARNING readings, and zero for DANGER readings.
 */
export const SCORE_WEIGHTS: Record<MetricType, number> = {
  pH: 25,
  Turbidity: 20,
  Temperature: 15,
  DO: 25,
  TDS: 15,
};

const WARNING_FACTOR = 0.4;

/** Minimal shape needed to score a snapshot (avoids a context import cycle). */
export interface ScorableSnapshot {
  offline?: boolean;
  pH: { status: string };
  Turbidity: { status: string };
  Temperature: { status: string };
  DO: { status: string };
  TDS: { status: string };
}

export function scoreSnapshot(snap: ScorableSnapshot): number {
  if (snap.offline) return 0;
  let score = 0;
  for (const metric of METRICS) {
    const weight = SCORE_WEIGHTS[metric];
    const status = snap[metric].status;
    score += status === "SAFE" ? weight : status === "WARNING" ? weight * WARNING_FACTOR : 0;
  }
  return Math.round(score);
}

/** Average of all online sensors; 0 when every sensor is offline. */
export function overallScore(readings: Record<string, ScorableSnapshot | undefined>): number {
  const online = Object.values(readings).filter(
    (snap): snap is ScorableSnapshot => !!snap && !snap.offline,
  );
  if (online.length === 0) return 0;
  const total = online.reduce((sum, snap) => sum + scoreSnapshot(snap), 0);
  return Math.round(total / online.length);
}

export function scoreInfo(score: number): { label: string; color: string } {
  if (score >= 80) return { label: "Excellent", color: "#16a34a" };
  if (score >= 50) return { label: "Good", color: "#d97706" };
  if (score >= 25) return { label: "Poor", color: "#ea580c" };
  return { label: "Critical", color: "#dc2626" };
}
