import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { MetricType, StatusType, getStatus } from "../utils/thresholds";
import { play } from "tonette";
import {
  AnomalyEvent,
  AUTO_RESOLVE_SAFE_READINGS,
  checkAnomaly,
  resetConsecutiveCount,
} from "../utils/anomalyEngine";
import {
  getBaseline,
  METRIC_LABELS,
  METRICS,
  METRIC_UNITS,
  SENSORS,
  type SensorName,
} from "../utils/sensorModels";

// ─── Public types ────────────────────────────────────────────────────────────

export { SENSORS } from "../utils/sensorModels";
export type { SensorName } from "../utils/sensorModels";

export interface SensorReading {
  value: number;
  status: StatusType;
  unit: string;
  label: string;
}

export interface SensorSnapshot {
  pH: SensorReading;
  Turbidity: SensorReading;
  Temperature: SensorReading;
  DO: SensorReading;
  TDS: SensorReading;
  timestamp: Date;
  offline: boolean;
}

export type MetricHistory = Record<MetricType, number[]>;

export interface SensorDataContextValue {
  currentReadings: Record<SensorName, SensorSnapshot>;
  history: Record<SensorName, MetricHistory>;
  anomalies: AnomalyEvent[];
  lastUpdated: Date;
  selectedSensor: SensorName | null;
  rainEvent: { active: boolean; intensity: number };
  offlineSensor: SensorName | null;
  acknowledgeAnomaly: (id: string) => void;
  setSelectedSensor: (sensor: SensorName | null) => void;
  crisisEndTime: number | null;
  triggerCrisis: () => void;
}

// ─── Constants ───────────────────────────────────────────────────────────────

// (Sensors, metrics and baselines live in ../utils/sensorModels so the whole
// app — context, score, synthetic history — shares one source of truth.)

// ─── Physics state (mutable, held in a ref) ──────────────────────────────────

interface AcidSpike {
  active: boolean;
  recovering: boolean;
  target: number;
  ticksLeft: number;
}

interface RainEvent {
  phase: "idle" | "building" | "peak" | "recovering";
  bonus: number;        // current turbidity bonus (NTU above baseline)
  peakBonus: number;    // target peak during this event
  ticksLeft: number;    // general countdown
  nextIn: number;       // ticks until next event (only used in idle)
}

interface OfflineState {
  sensor: SensorName | null;
  ticksLeft: number;
  nextCheckIn: number;
}

interface RealReading {
  /** Timestamp reported by the source reading (falls back to receive time). */
  sourceTs: number;
  /** Local receive time; readings older than 15s fall back to the simulation. */
  receivedAt: number;
  data: Record<string, unknown>;
}

interface PhysicsState {
  values: Record<SensorName, Record<MetricType, number>>;
  pHVel: Record<SensorName, number>;
  acidSpike: Record<SensorName, AcidSpike>;
  rain: RainEvent;
  offline: OfflineState;
  consecutiveCounts: Record<string, number>;
  safeCounts: Record<string, number>;
  /** Set when an alert has fired; cleared only after the metric returns to SAFE. */
  alerted: Record<string, boolean>;
  realReadings: Record<string, RealReading>;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function initPhysics(): PhysicsState {
  const values: Partial<Record<SensorName, Record<MetricType, number>>> = {};
  const pHVel: Partial<Record<SensorName, number>> = {};
  const acidSpike: Partial<Record<SensorName, AcidSpike>> = {};

  for (const s of SENSORS) {
    const v: Partial<Record<MetricType, number>> = {};
    for (const m of METRICS) v[m] = getBaseline(s, m);
    values[s] = v as Record<MetricType, number>;
    pHVel[s] = 0;
    acidSpike[s] = { active: false, recovering: false, target: 7, ticksLeft: 0 };
  }

  return {
    values: values as Record<SensorName, Record<MetricType, number>>,
    pHVel: pHVel as Record<SensorName, number>,
    acidSpike: acidSpike as Record<SensorName, AcidSpike>,
    rain: { phase: "idle", bonus: 0, peakBonus: 0, ticksLeft: 0, nextIn: 20 + Math.floor(Math.random() * 20) },
    offline: { sensor: null, ticksLeft: 0, nextCheckIn: 60 + Math.floor(Math.random() * 30) },
    consecutiveCounts: {},
    safeCounts: {},
    alerted: {},
    realReadings: {},
  };
}

function initHistory(): Record<SensorName, MetricHistory> {
  const h: Partial<Record<SensorName, MetricHistory>> = {};
  const INIT_NOISE: Record<MetricType, number> = { pH: 0.05, Turbidity: 0.3, Temperature: 0.5, DO: 0.2, TDS: 15 };
  for (const s of SENSORS) {
    const mh: Partial<MetricHistory> = {};
    for (const m of METRICS) {
      const base = getBaseline(s, m);
      mh[m] = Array.from({ length: 60 }, () => base + (Math.random() - 0.5) * INIT_NOISE[m] * 2);
    }
    h[s] = mh as MetricHistory;
  }
  return h as Record<SensorName, MetricHistory>;
}

// ─── Per-tick physics update ─────────────────────────────────────────────────

function advanceRain(rain: RainEvent): void {
  switch (rain.phase) {
    case "idle":
      rain.nextIn--;
      if (rain.nextIn <= 0) {
        rain.phase = "building";
        rain.peakBonus = 7 + Math.random() * 10;  // 7–17 NTU spike
        rain.ticksLeft = 3 + Math.floor(Math.random() * 3); // 3-5 build ticks
      }
      break;

    case "building":
      // Ramp bonus toward peak
      rain.bonus += rain.peakBonus / (rain.ticksLeft + 1);
      rain.ticksLeft--;
      if (rain.ticksLeft <= 0) {
        rain.bonus = rain.peakBonus;
        rain.phase = "peak";
        rain.ticksLeft = 1 + Math.floor(Math.random() * 2);
      }
      break;

    case "peak":
      rain.ticksLeft--;
      if (rain.ticksLeft <= 0) {
        rain.phase = "recovering";
        rain.ticksLeft = 14 + Math.floor(Math.random() * 12); // 14-26 recovery ticks
      }
      break;

    case "recovering":
      rain.bonus *= 0.82; // exponential decay
      rain.ticksLeft--;
      if (rain.ticksLeft <= 0 || rain.bonus < 0.15) {
        rain.bonus = 0;
        rain.phase = "idle";
        rain.nextIn = 30 + Math.floor(Math.random() * 28);
      }
      break;
  }
}

function advanceOffline(offline: OfflineState): void {
  if (offline.sensor !== null) {
    offline.ticksLeft--;
    if (offline.ticksLeft <= 0) {
      offline.sensor = null;
    }
  } else {
    offline.nextCheckIn--;
    if (offline.nextCheckIn <= 0) {
      offline.nextCheckIn = 55 + Math.floor(Math.random() * 35);
      if (Math.random() < 0.28) {
        const idx = Math.floor(Math.random() * SENSORS.length);
        offline.sensor = SENSORS[idx];
        offline.ticksLeft = 10; // 30 seconds at 3s per tick
      }
    }
  }
}

function updateSensorPhysics(phys: PhysicsState, s: SensorName): void {
  if (phys.offline.sensor === s) return; // don't update offline sensor

  const v = phys.values[s];
  
  // ── Real Data Override ───────────────────────────────────────────────────
  const real = phys.realReadings[s];
  if (real && Date.now() - real.receivedAt < 15000) {
    // Only accept finite numbers; malformed payloads must never poison the
    // simulation state (NaN would propagate into history, scores and charts).
    const pH = finiteNumber(real.data.pH);
    const turbidity = finiteNumber(real.data.turbidity);
    const temperature = finiteNumber(real.data.temperature);
    const dissolvedOxygen = finiteNumber(real.data.do);
    const tds = finiteNumber(real.data.tds);

    if (pH !== undefined) v.pH = pH;
    if (turbidity !== undefined) v.Turbidity = turbidity;
    if (temperature !== undefined) v.Temperature = temperature;
    if (dissolvedOxygen !== undefined) v.DO = dissolvedOxygen;
    if (tds !== undefined) v.TDS = tds;

    phys.acidSpike[s].active = false;
    phys.acidSpike[s].recovering = false;
    phys.pHVel[s] = 0;
    return;
  }

  // ── pH: velocity-based slow drift ──────────────────────────────────────
  const pHBase = getBaseline(s, "pH");
  const spike = phys.acidSpike[s];

  if (!spike.active) {
    // Normal slow drift
    phys.pHVel[s] += (Math.random() - 0.5) * 0.012;
    phys.pHVel[s] *= 0.88; // strong damping → very slow drift
    phys.pHVel[s] = Math.max(-0.05, Math.min(0.05, phys.pHVel[s]));
    v.pH += phys.pHVel[s];
    v.pH = v.pH * 0.985 + pHBase * 0.015; // very gentle mean reversion

    // Trigger acid spike (0.4% chance per tick per sensor = ~every 20 minutes)
    if (Math.random() < 0.004) {
      spike.active = true;
      spike.recovering = false;
      spike.target = 4.9 + Math.random() * 0.7;  // 4.9–5.6
      spike.ticksLeft = 6 + Math.floor(Math.random() * 5);
    }
  } else if (!spike.recovering) {
    // Descending toward acid target
    phys.pHVel[s] = -0.07;
    v.pH += phys.pHVel[s];
    spike.ticksLeft--;
    if (v.pH <= spike.target || spike.ticksLeft <= 0) {
      spike.recovering = true;
      spike.ticksLeft = 10 + Math.floor(Math.random() * 8);
      phys.pHVel[s] = 0;
    }
  } else {
    // Recovering back toward baseline
    v.pH += (pHBase - v.pH) * 0.09;
    spike.ticksLeft--;
    if (spike.ticksLeft <= 0 || Math.abs(v.pH - pHBase) < 0.08) {
      spike.active = false;
      spike.recovering = false;
      phys.pHVel[s] = 0;
    }
  }
  v.pH = Math.max(3.5, Math.min(10.5, v.pH));

  // ── Temperature: slow random walk ──────────────────────────────────────
  const tempBase = getBaseline(s, "Temperature");
  v.Temperature += (Math.random() - 0.5) * 0.25;
  v.Temperature = v.Temperature * 0.975 + tempBase * 0.025;
  v.Temperature = Math.max(8, Math.min(40, v.Temperature));

  // ── DO: inversely correlated with temperature ──────────────────────────
  // Henry's law: DO saturation decreases ~0.2 mg/L per °C rise
  const doSetpoint = getBaseline(s, "DO") - 0.20 * (v.Temperature - 20);
  v.DO += (Math.random() - 0.5) * 0.10;
  v.DO = v.DO * 0.88 + doSetpoint * 0.12; // stronger pull toward correlated setpoint
  v.DO = Math.max(0.5, Math.min(14, v.DO));

  // ── Turbidity: driven by rain event ────────────────────────────────────
  const turbBase = getBaseline(s, "Turbidity");
  // River station gets hit harder by rain
  const sensorRainMultiplier = s === "River Station A" ? 1.4 : s === "Treatment Plant B" ? 0.7 : 1.0;
  const turbTarget = turbBase + phys.rain.bonus * sensorRainMultiplier;

  v.Turbidity += (Math.random() - 0.5) * 0.18;
  if (phys.rain.phase !== "idle") {
    // During rain: fast reversion toward elevated target
    v.Turbidity = v.Turbidity * 0.55 + turbTarget * 0.45;
  } else {
    // Dry: slow reversion toward baseline
    v.Turbidity = v.Turbidity * 0.90 + turbBase * 0.10;
  }
  v.Turbidity = Math.max(0.1, v.Turbidity);

  // ── TDS: slow walk + positive correlation with rain ────────────────────
  const tdsBase = getBaseline(s, "TDS");
  const tdsPush = phys.rain.bonus * 22; // rain washes minerals into water
  v.TDS += (Math.random() - 0.5) * 7;
  v.TDS = v.TDS * 0.93 + (tdsBase + tdsPush) * 0.07;
  v.TDS = Math.max(50, Math.min(1800, v.TDS));
}

// ─── Snapshot builder ────────────────────────────────────────────────────────

function buildSnapshot(
  values: Record<MetricType, number>,
  offline: boolean
): SensorSnapshot {
  const snap: Partial<SensorSnapshot> = { timestamp: new Date(), offline };
  for (const m of METRICS) {
    const value = values[m];
    snap[m] = {
      value,
      status: offline ? "SAFE" : getStatus(m, value),
      unit: METRIC_UNITS[m],
      label: METRIC_LABELS[m],
    };
  }
  return snap as SensorSnapshot;
}

// ─── Context ─────────────────────────────────────────────────────────────────

export const SensorDataContext = createContext<SensorDataContextValue | null>(null);

export function SensorDataProvider({ children }: { children: React.ReactNode }) {
  const physRef = useRef<PhysicsState>(initPhysics());
  const historyRef = useRef<Record<SensorName, MetricHistory>>(initHistory());
  const crisisEndTimeRef = useRef<number | null>(null);

  const [state, setState] = useState<Omit<SensorDataContextValue, "acknowledgeAnomaly" | "setSelectedSensor" | "triggerCrisis">>(() => {
    const p = physRef.current;
    const h = historyRef.current;
    const readings: Partial<Record<SensorName, SensorSnapshot>> = {};
    for (const s of SENSORS) {
      readings[s] = buildSnapshot(p.values[s], false);
    }
    return {
      currentReadings: readings as Record<SensorName, SensorSnapshot>,
      history: h,
      anomalies: [],
      lastUpdated: new Date(),
      selectedSensor: null,
      rainEvent: { active: false, intensity: 0 },
      offlineSensor: null,
      crisisEndTime: null,
    };
  });

  const tick = useCallback(() => {
    // Auto-clear expired crisis
    if (crisisEndTimeRef.current !== null && Date.now() >= crisisEndTimeRef.current) {
      crisisEndTimeRef.current = null;
    }
    const crisisActive = crisisEndTimeRef.current !== null;

    const phys = physRef.current;
    const h = historyRef.current;

    // 1. Advance global events
    advanceRain(phys.rain);
    advanceOffline(phys.offline);

    // 2. Update each sensor's physics
    for (const s of SENSORS) updateSensorPhysics(phys, s);

    // 2b. Crisis override — slam all online sensors to DANGER values
    if (crisisActive) {
      for (const s of SENSORS) {
        if (phys.offline.sensor === s) continue;
        const v = phys.values[s];
        v.pH = 5.0 + (Math.random() - 0.5) * 0.5;
        v.Turbidity = 15 + Math.random() * 5;
        v.Temperature = 37 + Math.random() * 1.5;
        v.DO = 3.0 + Math.random() * 0.7;
        v.TDS = 1100 + Math.random() * 250;
      }
    }

    // 3. Push to history
    for (const s of SENSORS) {
      if (phys.offline.sensor === s) continue;
      for (const m of METRICS) {
        h[s][m].push(phys.values[s][m]);
        if (h[s][m].length > 60) h[s][m].shift();
      }
    }

    // 4. Update React state
    setState((prev) => {
      const readings: Partial<Record<SensorName, SensorSnapshot>> = {};
      const anomalies = [...prev.anomalies];

      let newSeverity: "CRITICAL" | "HIGH" | null = null;
      for (const s of SENSORS) {
        const isOffline = phys.offline.sensor === s;
        readings[s] = buildSnapshot(phys.values[s], isOffline);

        if (isOffline) {
          // Reset consecutive counts so no anomalies fire while offline
          for (const m of METRICS) resetConsecutiveCount(s, m, phys.consecutiveCounts);
        } else {
          // Check for anomalies
          for (const m of METRICS) {
            const anomaly = checkAnomaly(
              s,
              m,
              phys.values[s][m],
              anomalies,
              phys.consecutiveCounts,
              phys.alerted,
            );
            if (anomaly) {
              anomalies.push(anomaly);
              if (anomaly.severity === "CRITICAL") newSeverity = "CRITICAL";
              else if (newSeverity !== "CRITICAL") newSeverity = "HIGH";
            }
          }
        }
      }

      if (newSeverity === "CRITICAL") {
        play("failure", { gain: 0.65 });
      } else if (newSeverity === "HIGH") {
        play("warning", { gain: 0.65 });
      }

      // 4b. Auto-resolve alerts once a metric has stayed SAFE for a few readings
      for (let i = 0; i < anomalies.length; i++) {
        const anomaly = anomalies[i];
        if (anomaly.resolved) continue;
        if (!(SENSORS as readonly string[]).includes(anomaly.sensor)) continue;

        const sensorName = anomaly.sensor as SensorName;
        const key = `${anomaly.sensor}-${anomaly.metric}`;

        if (phys.offline.sensor === sensorName) {
          // No fresh data — keep the alert as-is until the sensor is back.
          phys.safeCounts[key] = 0;
          continue;
        }

        const status = getStatus(anomaly.metric, phys.values[sensorName][anomaly.metric]);
        if (status === "SAFE") {
          phys.safeCounts[key] = (phys.safeCounts[key] ?? 0) + 1;
          if (phys.safeCounts[key] >= AUTO_RESOLVE_SAFE_READINGS) {
            anomalies[i] = { ...anomaly, resolved: true, resolvedAt: new Date() };
          }
        } else {
          phys.safeCounts[key] = 0;
        }
      }

      return {
        ...prev,
        currentReadings: readings as Record<SensorName, SensorSnapshot>,
        history: { ...h },
        anomalies,
        lastUpdated: new Date(),
        rainEvent: {
          active: phys.rain.phase !== "idle",
          intensity: phys.rain.bonus,
        },
        offlineSensor: phys.offline.sensor,
        crisisEndTime: crisisEndTimeRef.current,
      };
    });
  }, []);

  useEffect(() => {
    const id = setInterval(tick, 3000);
    return () => clearInterval(id);
  }, [tick]);

  // Poll for real readings pushed to /api/readings. Backs off (up to 60s) when
  // the endpoint is unavailable, e.g. static hosting without the Worker proxy.
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let failures = 0;

    const applyReadings = (data: unknown[]) => {
      const now = Date.now();
      for (const raw of data) {
        if (typeof raw !== "object" || raw === null) continue;
        const item = raw as Record<string, unknown>;
        const sensorName = item.sensor;
        if (typeof sensorName !== "string" || !(SENSORS as readonly string[]).includes(sensorName)) {
          continue;
        }

        const parsedTs = typeof item.received_at === "string" ? Date.parse(item.received_at) : NaN;
        const sourceTs = Number.isFinite(parsedTs) ? parsedTs : now;

        const existing = physRef.current.realReadings[sensorName];
        if (existing && sourceTs <= existing.sourceTs) continue; // stale reading

        physRef.current.realReadings[sensorName] = { sourceTs, receivedAt: now, data: item };
      }
    };

    const fetchRealData = async () => {
      let nextDelay = 3000;
      try {
        const res = await fetch("/api/readings", { headers: { Accept: "application/json" } });
        const contentType = res.headers.get("content-type") || "";
        if (res.ok && contentType.includes("application/json")) {
          const data = (await res.json()) as unknown;
          if (Array.isArray(data)) {
            failures = 0;
            applyReadings(data);
          } else {
            failures++;
          }
        } else {
          failures++;
        }
      } catch {
        failures++; // endpoint missing or offline — retry with backoff
      }

      if (failures > 0) {
        nextDelay = Math.min(3000 * 2 ** Math.min(failures, 5), 60_000);
      }
      if (!cancelled) timer = window.setTimeout(fetchRealData, nextDelay);
    };

    fetchRealData();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  const acknowledgeAnomaly = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      anomalies: prev.anomalies.map((a) => (a.id === id ? { ...a, resolved: true } : a)),
    }));
  }, []);

  const setSelectedSensor = useCallback((sensor: SensorName | null) => {
    setState((prev) => ({ ...prev, selectedSensor: sensor }));
  }, []);

  const triggerCrisis = useCallback(() => {
    crisisEndTimeRef.current = Date.now() + 30000;
    setState((prev) => ({ ...prev, crisisEndTime: crisisEndTimeRef.current }));
  }, []);

  return (
    <SensorDataContext.Provider value={{ ...state, acknowledgeAnomaly, setSelectedSensor, triggerCrisis }}>
      {children}
    </SensorDataContext.Provider>
  );
}

export function useSensorData(): SensorDataContextValue {
  const ctx = useContext(SensorDataContext);
  if (!ctx) throw new Error("useSensorData must be used inside <SensorDataProvider>");
  return ctx;
}
