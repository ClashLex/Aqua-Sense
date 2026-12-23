import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
  TooltipProps,
} from "recharts";
import { MetricType, THRESHOLDS, getStatus, StatusType } from "../utils/thresholds";
import { MetricHistory } from "../hooks/useSensorData";

const METRIC_META: Record<
  MetricType,
  {
    label: string;
    short: string;
    unit: string;
    decimals: number;
    safeLabel: string;
    safeBand: [number, number];
    defaultDomain: [number, number];
  }
> = {
  pH: { label: "pH", short: "pH", unit: "", decimals: 2, safeLabel: "6.5–8.5", safeBand: [6.5, 8.5], defaultDomain: [5.5, 9.5] },
  Turbidity: { label: "Turbidity", short: "Turbidity", unit: " NTU", decimals: 1, safeLabel: "≤4.0 NTU", safeBand: [0, 4], defaultDomain: [0, 12] },
  Temperature: { label: "Temperature", short: "Temp", unit: "°C", decimals: 1, safeLabel: "15–25°C", safeBand: [15, 25], defaultDomain: [10, 36] },
  DO: { label: "Dissolved Oxygen", short: "DO", unit: " mg/L", decimals: 1, safeLabel: "≥6.0 mg/L", safeBand: [6, 12], defaultDomain: [2, 12] },
  TDS: { label: "TDS", short: "TDS", unit: " ppm", decimals: 0, safeLabel: "≤500 ppm", safeBand: [0, 500], defaultDomain: [0, 1100] },
};

const STATUS_COLOR: Record<StatusType, { label: string; color: string }> = {
  SAFE: { label: "Safe", color: "var(--safe)" },
  WARNING: { label: "Warning", color: "var(--warning)" },
  DANGER: { label: "Danger", color: "var(--danger)" },
};

const METRICS: MetricType[] = ["pH", "Turbidity", "Temperature", "DO", "TDS"];

interface RealTimeChartProps {
  history: MetricHistory;
  offline?: boolean;
  activeMetric?: MetricType;
  onSelectMetric?: (metric: MetricType) => void;
}

function ChartTooltip({
  active,
  payload,
  label,
  metric,
  total,
}: TooltipProps<number, string> & { metric: MetricType; total: number }) {
  if (!active || !payload?.length) return null;
  const meta = METRIC_META[metric];
  const val = typeof payload[0]?.value === "number" ? payload[0].value : 0;
  const st = STATUS_COLOR[getStatus(metric, val)];
  const secsAgo = Math.max(0, (total - 1 - Number(label)) * 3);
  const timeText = secsAgo === 0 ? "Now" : secsAgo < 60 ? `-${secsAgo}s` : `-${Math.floor(secsAgo / 60)}m ${secsAgo % 60}s`;

  return (
    <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs">
      <div className="flex items-center justify-between gap-4 font-mono text-[11px] tabular-nums">
        <span className="text-[var(--fg-muted)]">{timeText}</span>
        <span style={{ color: st.color }}>{st.label}</span>
      </div>
      <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--fg)]">
        {val.toFixed(meta.decimals)}
        {meta.unit}
      </div>
    </div>
  );
}

export function RealTimeChart({
  history,
  offline = false,
  activeMetric: controlledMetric,
  onSelectMetric,
}: RealTimeChartProps) {
  const [internalMetric, setInternalMetric] = useState<MetricType>("pH");
  const activeMetric = controlledMetric ?? internalMetric;
  const setActiveMetric = onSelectMetric ?? setInternalMetric;
  const meta = METRIC_META[activeMetric];
  const series = history[activeMetric] ?? [];
  const latestVal = series.length > 0 ? series[series.length - 1] : 0;
  const latestStatus = getStatus(activeMetric, latestVal);

  const data = useMemo(
    () => series.map((v, i) => ({ t: i, value: Number(v.toFixed(3)) })),
    [series],
  );

  const yDomain: [number, number] = useMemo(() => {
    if (series.length === 0) return meta.defaultDomain;
    const rawMin = Math.min(...series, meta.safeBand[0]);
    const rawMax = Math.max(...series, meta.safeBand[1]);
    const pad = Math.max((rawMax - rawMin) * 0.14, activeMetric === "pH" ? 0.4 : 1);
    const nonNeg = activeMetric === "Turbidity" || activeMetric === "TDS" || activeMetric === "DO";
    return [
      Math.max(nonNeg ? 0 : -Infinity, Math.floor((rawMin - pad) * 10) / 10),
      Math.ceil((rawMax + pad) * 10) / 10,
    ];
  }, [series, meta, activeMetric]);

  const safeLow = THRESHOLDS[activeMetric].minWarning ?? meta.safeBand[0];
  const safeHigh =
    activeMetric === "DO" ? yDomain[1] : (THRESHOLDS[activeMetric].maxWarning ?? meta.safeBand[1]);
  const strokeColor =
    !offline && latestStatus === "DANGER"
      ? "var(--danger)"
      : !offline && latestStatus === "WARNING"
        ? "var(--warning)"
        : "var(--chart-line)";

  return (
    <div
      className="relative flex h-full flex-col rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
      data-testid="realtime-chart"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="concentric-track inline-flex gap-1 max-w-full overflow-x-auto">
          {METRICS.map((m) => {
            const active = activeMetric === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setActiveMetric(m)}
                data-testid={`toggle-metric-${m.toLowerCase()}`}
                className={`concentric-item px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--surface-subtle)] text-[var(--fg)]"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                {METRIC_META[m].short}
              </button>
            );
          })}
        </div>

        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-sm font-semibold text-[var(--fg)]">
            {offline ? "—" : latestVal.toFixed(meta.decimals)}
            {!offline && meta.unit && (
              <span className="text-xs font-normal text-[var(--fg-muted)]">{meta.unit}</span>
            )}
          </span>
          <span className="text-[11px] text-[var(--fg-muted)]">Target {meta.safeLabel}</span>
        </div>
      </div>

      <div className="relative flex-1">
        {offline && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-md bg-[var(--surface)]/85">
            <span className="font-mono text-xs text-[var(--fg-muted)]">
              Sensor offline · telemetry paused
            </span>
          </div>
        )}

        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 4, left: -8 }}>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" vertical={false} />
            <ReferenceArea y1={safeLow} y2={safeHigh} fill="var(--safe-soft)" fillOpacity={0.75} />
            <XAxis
              dataKey="t"
              tick={{ fill: "var(--fg-muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
              tickLine={false}
              axisLine={false}
              interval={9}
              tickFormatter={(v) => {
                const secsAgo = Math.max(0, (series.length - 1 - Number(v)) * 3);
                if (secsAgo === 0) return "now";
                if (secsAgo % 60 === 0) return `-${secsAgo / 60}m`;
                return "";
              }}
            />
            <YAxis
              domain={yDomain}
              tick={{ fill: "var(--fg-muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
              tickLine={false}
              axisLine={false}
              width={42}
              tickFormatter={(v: number) => (activeMetric === "TDS" ? `${Math.round(v)}` : v.toFixed(1))}
            />
            <Tooltip
              content={<ChartTooltip metric={activeMetric} total={series.length} />}
              cursor={{ stroke: "var(--line-strong)", strokeWidth: 1, strokeDasharray: "3 3" }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={strokeColor}
              strokeWidth={1.75}
              dot={false}
              activeDot={{ r: 3.5, fill: strokeColor, stroke: "var(--surface)", strokeWidth: 1.5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
