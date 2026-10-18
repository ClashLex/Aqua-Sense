import { getBaseline, METRICS, SensorName } from "./sensorModels";
import { MetricType } from "./thresholds";

/**
 * Deterministic synthetic history for the Analytics time-range selector.
 * The live 3-second buffer only covers ~3 minutes, so longer ranges are
 * generated from each sensor's baseline using a seeded random walk plus a
 * realistic "event" bump. Seeding on (sensor, metric, resolution) keeps the
 * shape stable across re-renders and only changes when the user switches
 * sensor or range.
 */

export const TIME_RANGES = ["1h", "6h", "24h", "7d"] as const;
export type TimeRange = (typeof TIME_RANGES)[number];

export const RANGE_CONFIG: Record<
  TimeRange,
  { spanMs: number; bucketMs: number; bucketLabel: string }
> = {
  "1h": { spanMs: 60 * 60_000, bucketMs: 60_000, bucketLabel: "1m" },
  "6h": { spanMs: 6 * 60 * 60_000, bucketMs: 5 * 60_000, bucketLabel: "5m" },
  "24h": { spanMs: 24 * 60 * 60_000, bucketMs: 10 * 60_000, bucketLabel: "10m" },
  "7d": { spanMs: 7 * 24 * 60 * 60_000, bucketMs: 30 * 60_000, bucketLabel: "30m" },
};

/** Number of buckets in a range (60, 72, 144, 336). */
export function bucketCount(range: TimeRange): number {
  const cfg = RANGE_CONFIG[range];
  return Math.round(cfg.spanMs / cfg.bucketMs);
}

/** Forecast horizon: up to 2 hours, capped at half the visible span. */
export function forecastBuckets(range: TimeRange): number {
  const cfg = RANGE_CONFIG[range];
  const horizonMs = Math.min(2 * 60 * 60_000, cfg.spanMs / 2);
  return Math.max(4, Math.round(horizonMs / cfg.bucketMs));
}

export type SeriesRecord = Record<MetricType, number[]>;

const NOISE: Record<MetricType, number> = {
  pH: 0.05,
  Turbidity: 0.35,
  Temperature: 0.5,
  DO: 0.2,
  TDS: 14,
};

/** One "event" bump per series: magnitude and time span. */
const EVENT_SHAPES: Record<MetricType, { magnitude: number; durationMs: number }> = {
  pH: { magnitude: -1.4, durationMs: 30 * 60_000 },
  Turbidity: { magnitude: 9, durationMs: 45 * 60_000 },
  Temperature: { magnitude: 4.5, durationMs: 3 * 60 * 60_000 },
  DO: { magnitude: -2.6, durationMs: 40 * 60_000 },
  TDS: { magnitude: 260, durationMs: 2 * 60 * 60_000 },
};

const CLAMPS: Record<MetricType, [number, number]> = {
  pH: [5.5, 8.8],
  Turbidity: [0.5, 25],
  Temperature: [10, 40],
  DO: [2, 12],
  TDS: [80, 1400],
};

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(metric: MetricType, value: number): number {
  const [min, max] = CLAMPS[metric];
  return Math.max(min, Math.min(max, value));
}

function round(metric: MetricType, value: number): number {
  return Number(value.toFixed(metric === "TDS" ? 0 : 2));
}

export function generateHistory(
  sensor: SensorName,
  count: number,
  bucketMs: number,
): SeriesRecord {
  const series: Partial<SeriesRecord> = {};

  for (const metric of METRICS) {
    const rng = mulberry32(hashString(`${sensor}|${metric}|${count}|${bucketMs}`));
    const base = getBaseline(sensor, metric);
    const noise = NOISE[metric];
    const shape = EVENT_SHAPES[metric];

    const eventBuckets = Math.max(1, Math.round(shape.durationMs / bucketMs));
    const hasEvent = rng() < 0.75 && count > eventBuckets + 2;
    const eventStart = hasEvent
      ? Math.floor(rng() * Math.max(1, count - eventBuckets - 1))
      : -1;

    const values: number[] = [];
    let value = base + (rng() - 0.5) * noise * 4;

    for (let i = 0; i < count; i++) {
      value += (rng() - 0.5) * noise;
      value += (base - value) * 0.06; // gentle mean reversion

      let sample = value;
      if (hasEvent && i >= eventStart && i < eventStart + eventBuckets) {
        const progress = (i - eventStart) / eventBuckets;
        sample += Math.sin(progress * Math.PI) * shape.magnitude;
      }
      values.push(round(metric, clamp(metric, sample)));
    }

    series[metric] = values;
  }

  return series as SeriesRecord;
}
