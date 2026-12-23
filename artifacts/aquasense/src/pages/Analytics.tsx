import { useState, useMemo } from "react";
import {
  ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, ReferenceArea,
} from "recharts";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useSensorData, SENSORS, SensorName } from "../hooks/useSensorData";
import { MetricType, THRESHOLDS } from "../utils/thresholds";
import { predictNext } from "../utils/linearRegression";
import { METRICS } from "../utils/sensorModels";
import { overallScore, scoreInfo, scoreSnapshot } from "../utils/score";
import {
  bucketCount, forecastBuckets, generateHistory, RANGE_CONFIG, TIME_RANGES,
  type SeriesRecord, type TimeRange,
} from "../utils/syntheticHistory";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

const METRIC_COLORS: Record<MetricType, string> = {
  pH: "#0369a1", Turbidity: "#0d9488", Temperature: "#d97706", DO: "#e11d48", TDS: "#0891b2",
};
const METRIC_UNITS: Record<MetricType, string> = {
  pH: "", Turbidity: " NTU", Temperature: "°C", DO: " mg/L", TDS: " ppm",
};
const METRIC_LABELS: Record<MetricType, string> = {
  pH: "pH", Turbidity: "Turbidity", Temperature: "Temp", DO: "DO", TDS: "TDS",
};
const SEVERITY_RANK: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
type SortKey = "timestamp" | "sensor" | "metric" | "value" | "severity" | "status";
type SortDir = "asc" | "desc";

function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 90) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 90) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h}h` : `${Math.round(h / 24)}d`;
}

function relativeTime(d: Date): string {
  const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

function statusColor(status: string): string {
  return status === "SAFE" ? "var(--safe)" : status === "WARNING" ? "var(--warning)" : "var(--danger)";
}

function ChartTooltip({
  active, payload, label, actualCount, bucketMs, predMetric,
}: {
  active?: boolean;
  payload?: { dataKey: string; value: number }[];
  label?: number;
  actualCount: number;
  bucketMs: number;
  predMetric: MetricType;
}) {
  if (!active || !payload?.length) return null;
  const idx = Number(label);
  const isForecast = idx >= actualCount;
  const entries = payload.filter((p) => p.value != null && (isForecast ? p.dataKey === "pred" : p.dataKey !== "pred"));
  if (!entries.length) return null;
  const timeLabel = isForecast
    ? `Forecast +${formatDuration((idx - actualCount + 1) * bucketMs)}`
    : idx === actualCount - 1 ? "Now" : `-${formatDuration((actualCount - 1 - idx) * bucketMs)}`;

  return (
    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-md px-3 py-2 text-xs min-w-[144px]">
      <div className="font-mono tabular-nums text-[11px] text-[var(--fg-muted)] mb-1">{timeLabel}</div>
      {entries.map((entry) => {
        const isPred = entry.dataKey === "pred";
        const m = (isPred ? predMetric : entry.dataKey) as MetricType;
        return (
          <div key={entry.dataKey} className="flex items-center justify-between gap-3 py-0.5">
            <span className="flex items-center gap-1.5 text-[var(--fg-secondary)]">
              <span className="w-2 h-2 rounded-full" style={{ background: isPred ? "var(--accent)" : METRIC_COLORS[m] }} />
              {isPred ? `${METRIC_LABELS[m]} (est)` : METRIC_LABELS[m]}
            </span>
            <span className="font-mono tabular-nums font-medium text-[var(--fg)]">
              {Number(entry.value).toFixed(m === "TDS" ? 0 : 2)}{METRIC_UNITS[m]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Analytics() {
  const { currentReadings, anomalies } = useSensorData();
  const [range, setRange] = useState<TimeRange>("1h");
  const [sensor, setSensor] = useState<SensorName>(SENSORS[0]);
  const [visible, setVisible] = useState<Record<MetricType, boolean>>({
    pH: true, Turbidity: false, Temperature: false, DO: false, TDS: false,
  });
  const [sortKey, setSortKey] = useState<SortKey>("timestamp");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const snap = currentReadings[sensor];
  const fleetScore = overallScore(currentReadings);
  const { color: fleetColor } = scoreInfo(fleetScore);
  const onlineCount = useMemo(() => SENSORS.filter((s) => !currentReadings[s].offline).length, [currentReadings]);
  const activeAlerts = useMemo(() => anomalies.filter((a) => !a.resolved).length, [anomalies]);

  const rangeConfig = RANGE_CONFIG[range];
  const actualLen = bucketCount(range);
  const forecastLen = forecastBuckets(range);
  const pivot = actualLen - 1;
  const totalLen = actualLen + forecastLen;
  const forecastHorizonLabel = formatDuration(forecastLen * rangeConfig.bucketMs);

  const series = useMemo<SeriesRecord>(
    () => generateHistory(sensor, actualLen, rangeConfig.bucketMs),
    [sensor, actualLen, rangeConfig.bucketMs],
  );
  const liveSeries = useMemo<SeriesRecord>(() => {
    const out = {} as SeriesRecord;
    for (const m of METRICS) {
      const vals = [...series[m]];
      vals[vals.length - 1] = snap[m].value;
      out[m] = vals;
    }
    return out;
  }, [series, snap]);

  const activeMetrics = useMemo(() => METRICS.filter((m) => visible[m]), [visible]);
  const predMetric = (activeMetrics[0] ?? "pH") as MetricType;
  const isSingleMetric = activeMetrics.length === 1;
  const predValues = useMemo(() => predictNext(liveSeries[predMetric], forecastLen), [liveSeries, predMetric, forecastLen]);

  const chartData = useMemo(() => {
    const rows = Array.from({ length: totalLen }, (_, i) => {
      const pt: Record<string, number | null> = { t: i };
      if (i < actualLen) {
        for (const m of METRICS) pt[m] = Number(liveSeries[m][i]?.toFixed(3) ?? 0);
        pt.pred = null;
      } else {
        for (const m of METRICS) pt[m] = null;
        pt.pred = Number(predValues[i - actualLen]?.toFixed(3) ?? 0);
      }
      return pt;
    });
    if (rows[pivot]) rows[pivot].pred = rows[pivot][predMetric];
    return rows;
  }, [totalLen, actualLen, liveSeries, predValues, pivot, predMetric]);

  const toggleMetric = (m: MetricType) => {
    setVisible((prev) => {
      const next = { ...prev, [m]: !prev[m] };
      return METRICS.some((k) => next[k]) ? next : { ...prev, [m]: true };
    });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir(key === "timestamp" || key === "severity" || key === "value" ? "desc" : "asc"); }
  };

  const sortedAnomalies = useMemo(() => {
    return [...anomalies].sort((a, b) => {
      const cmp =
        sortKey === "timestamp" ? a.timestamp.getTime() - b.timestamp.getTime()
        : sortKey === "sensor" ? a.sensor.localeCompare(b.sensor)
        : sortKey === "metric" ? a.metric.localeCompare(b.metric)
        : sortKey === "value" ? a.value - b.value
        : sortKey === "severity" ? (SEVERITY_RANK[a.severity] ?? 0) - (SEVERITY_RANK[b.severity] ?? 0)
        : Number(a.resolved) - Number(b.resolved);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [anomalies, sortKey, sortDir]);

  const activeThreshold = THRESHOLDS[predMetric];

  return (
    <div className="space-y-4" data-testid="analytics-page">
      {/* Compact toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)] border border-[var(--line)] rounded-lg px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] p-0.5">
            {SENSORS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSensor(s)}
                data-testid={`sensor-tab-${s.replace(/\s+/g, "-").toLowerCase()}`}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors border ${
                  s === sensor ? "bg-[var(--surface)] text-[var(--fg)] border-[var(--line)]" : "text-[var(--fg-muted)] hover:text-[var(--fg)] border-transparent"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: currentReadings[s].offline ? "var(--danger)" : "var(--safe)" }} />
                {s}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] p-0.5">
            {TIME_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                data-testid={`time-range-${r}`}
                className={`rounded px-2 py-1 font-mono tabular-nums text-xs font-medium transition-colors border ${
                  range === r ? "bg-[var(--surface)] text-[var(--fg)] border-[var(--line)]" : "text-[var(--fg-muted)] hover:text-[var(--fg)] border-transparent"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs" data-testid="summary-stats">
          <span className="text-[var(--fg-muted)]">Overall WQI <strong className="font-mono tabular-nums ml-1" style={{ color: fleetColor }}>{fleetScore}</strong></span>
          <span className="text-[var(--fg-muted)]">Online <strong className="font-mono tabular-nums text-[var(--fg)] ml-1">{onlineCount}/{SENSORS.length}</strong></span>
          <span className="text-[var(--fg-muted)]">Active alerts <strong className="font-mono tabular-nums ml-1" style={{ color: activeAlerts > 0 ? "var(--danger)" : "var(--fg)" }}>{activeAlerts}</strong></span>
        </div>
      </div>

      {/* Main Trend & 2h forecast panel */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-3" data-testid="main-chart-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-sm font-semibold text-[var(--fg)]">Trend &amp; 2h forecast</h2>
            <span className="font-mono tabular-nums text-xs text-[var(--fg-muted)]">
              {rangeConfig.bucketLabel} buckets · {forecastHorizonLabel} forecast
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {METRICS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => toggleMetric(m)}
                data-testid={`toggle-metric-${m.toLowerCase()}`}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  visible[m] ? "bg-[var(--surface-subtle)] text-[var(--fg)] border-[var(--line-strong)]" : "text-[var(--fg-muted)] border-[var(--line)] hover:text-[var(--fg)]"
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: visible[m] ? METRIC_COLORS[m] : "var(--line-strong)" }} />
                {METRIC_LABELS[m]}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="t"
                tick={{ fill: "var(--fg-muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
                tickLine={false}
                axisLine={false}
                interval={Math.max(1, Math.round(totalLen / 6))}
                tickFormatter={(v) => {
                  const i = Number(v);
                  if (i >= actualLen) return i === totalLen - 1 ? `+${forecastHorizonLabel}` : "";
                  return i === actualLen - 1 ? "Now" : `-${formatDuration((actualLen - 1 - i) * rangeConfig.bucketMs)}`;
                }}
              />
              <YAxis tick={{ fill: "var(--fg-muted)", fontSize: 11, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} width={40} domain={["auto", "auto"]} />
              <Tooltip content={<ChartTooltip actualCount={actualLen} bucketMs={rangeConfig.bucketMs} predMetric={predMetric} />} cursor={{ stroke: "var(--line-strong)", strokeDasharray: "3 3" }} />
              <ReferenceArea x1={pivot} x2={totalLen - 1} fill="var(--accent-soft)" stroke="none" />
              <ReferenceLine x={pivot} stroke="var(--accent)" strokeDasharray="4 4" strokeOpacity={0.6} />
              {isSingleMetric && activeThreshold.minWarning !== undefined && (
                <ReferenceLine y={activeThreshold.minWarning} stroke="var(--warning)" strokeDasharray="4 4" strokeOpacity={0.7} />
              )}
              {isSingleMetric && activeThreshold.maxWarning !== undefined && (
                <ReferenceLine y={activeThreshold.maxWarning} stroke="var(--warning)" strokeDasharray="4 4" strokeOpacity={0.7} />
              )}
              {METRICS.map((m) =>
                visible[m] ? <Line key={m} type="monotone" dataKey={m} stroke={METRIC_COLORS[m]} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} /> : null,
              )}
              <Line type="monotone" dataKey="pred" stroke="var(--accent)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Compact Station comparison table */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--line)]">
          <h2 className="text-sm font-semibold text-[var(--fg)]">Station comparison</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs">Station</TableHead>
              <TableHead className="text-xs">Status</TableHead>
              <TableHead className="text-xs text-right">WQI</TableHead>
              {METRICS.map((m) => <TableHead key={m} className="text-xs text-right">{METRIC_LABELS[m]}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {SENSORS.map((s) => {
              const sSnap = currentReadings[s];
              const sScore = scoreSnapshot(sSnap);
              return (
                <TableRow key={s} onClick={() => setSensor(s)} className={`cursor-pointer ${s === sensor ? "bg-[var(--surface-subtle)]" : ""}`}>
                  <TableCell className="text-xs font-medium text-[var(--fg)]">{s}</TableCell>
                  <TableCell className="text-xs font-mono" style={{ color: sSnap.offline ? "var(--danger)" : "var(--safe)" }}>{sSnap.offline ? "Offline" : "Online"}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-xs font-semibold" style={{ color: sSnap.offline ? "var(--danger)" : scoreInfo(sScore).color }}>{sScore}</TableCell>
                  {METRICS.map((m) => (
                    <TableCell key={m} className="text-right font-mono tabular-nums text-xs" style={{ color: statusColor(sSnap[m].status) }}>
                      {sSnap[m].value.toFixed(m === "TDS" ? 0 : 2)}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      {/* Sortable Anomaly history table */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg overflow-hidden" data-testid="anomaly-timeline">
        <div className="px-4 py-2.5 border-b border-[var(--line)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--fg)]">Anomaly history</h2>
          <Badge variant="secondary" className="font-mono tabular-nums text-[11px]">{anomalies.length}</Badge>
        </div>
        {sortedAnomalies.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-[var(--fg-muted)]">No anomalies recorded.</p>
        ) : (
          <div className="max-h-[320px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {([["timestamp", "Time"], ["sensor", "Station"], ["metric", "Metric"], ["value", "Value"], ["severity", "Severity"], ["status", "Status"]] as [SortKey, string][]).map(([key, label]) => (
                    <TableHead key={key} className="text-xs">
                      <button type="button" onClick={() => handleSort(key)} className="inline-flex items-center gap-1 hover:text-[var(--fg)]">
                        {label}
                        {sortKey !== key ? <ArrowUpDown className="w-3 h-3 opacity-40" /> : sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                      </button>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedAnomalies.map((a) => (
                  <TableRow key={a.id} data-testid={`anomaly-feed-${a.id}`}>
                    <TableCell className="font-mono tabular-nums text-xs whitespace-nowrap">
                      {a.timestamp.toLocaleTimeString()} <span className="text-[var(--fg-muted)]">({relativeTime(a.timestamp)})</span>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">{a.sensor}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap">{METRIC_LABELS[a.metric]}</TableCell>
                    <TableCell className="font-mono tabular-nums text-xs whitespace-nowrap">{a.value.toFixed(a.metric === "TDS" ? 0 : 2)}{METRIC_UNITS[a.metric]}</TableCell>
                    <TableCell className="font-mono text-[11px] font-medium whitespace-nowrap" style={{ color: a.severity === "CRITICAL" ? "var(--danger)" : "var(--warning)" }}>{a.severity}</TableCell>
                    <TableCell className="font-mono text-[11px] whitespace-nowrap" style={{ color: a.resolved ? "var(--safe)" : "var(--danger)" }}>{a.resolved ? "Resolved" : "Active"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
