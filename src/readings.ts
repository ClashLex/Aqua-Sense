// Shared helpers for the readings API, used by both the Cloudflare Worker
// (src/worker.ts) and the Vite dev middleware (artifacts/aquasense/vite.config.ts)
// so the two implementations cannot drift apart (or from the docs in the Guide).

export interface ReadingPayload {
  sensor: string;
  pH?: number;
  turbidity?: number;
  temperature?: number;
  do?: number;
  tds?: number;
  timestamp?: number;
  received_at?: string;
  [key: string]: unknown;
}

export type ReadingValidation =
  | { ok: true; reading: ReadingPayload }
  | { ok: false; status: number; error: string };

/** Field names the client understands, with accepted ingest ranges. */
const READING_FIELDS: Array<{ field: keyof ReadingPayload & string; min: number; max: number }> = [
  { field: "pH", min: 0, max: 14 },
  { field: "turbidity", min: 0, max: 1000 },
  { field: "temperature", min: -10, max: 60 },
  { field: "do", min: 0, max: 20 },
  { field: "tds", min: 0, max: 10000 },
];

export function validateReading(body: unknown): ReadingValidation {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object" };
  }

  const record = body as Record<string, unknown>;

  if (typeof record.sensor !== "string" || record.sensor.trim() === "") {
    return { ok: false, status: 422, error: "Missing required field: sensor" };
  }

  for (const { field, min, max } of READING_FIELDS) {
    const value = record[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      return { ok: false, status: 400, error: `${field} must be a number between ${min} and ${max}` };
    }
  }

  return { ok: true, reading: record as ReadingPayload };
}

/**
 * Returns the most recent reading per sensor, optionally filtered by sensor and
 * capped by `limit`, sorted by `received_at` descending.
 */
export function queryReadings<T extends { sensor?: string; received_at?: string }>(
  readings: T[],
  params: { sensor?: string | null; limit?: string | null },
): T[] {
  const limit = clampLimit(params.limit);
  let result = readings;
  if (params.sensor) {
    result = result.filter((reading) => reading.sensor === params.sensor);
  }
  return [...result]
    .sort(
      (a, b) =>
        (Date.parse(b.received_at ?? "") || 0) - (Date.parse(a.received_at ?? "") || 0),
    )
    .slice(0, limit);
}

function clampLimit(raw: string | null | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 100;
  return Math.min(parsed, 500);
}
