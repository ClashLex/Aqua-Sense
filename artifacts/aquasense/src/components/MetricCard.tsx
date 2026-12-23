import { MetricType, StatusType } from "../utils/thresholds";
import { useTheme } from "../contexts/ThemeContext";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import {
  PhIcon,
  TurbidityIcon,
  TemperatureIcon,
  OxygenIcon,
  TdsIcon,
  type AquaIconProps,
} from "@/components/icons/AquaIcons";
import type { ComponentType } from "react";

const METRIC_ICONS: Record<MetricType, ComponentType<AquaIconProps>> = {
  pH: PhIcon,
  Turbidity: TurbidityIcon,
  Temperature: TemperatureIcon,
  DO: OxygenIcon,
  TDS: TdsIcon,
};

interface MetricCardProps {
  metric: MetricType;
  label: string;
  value: number;
  unit: string;
  status: StatusType;
  index?: number;
  offline?: boolean;
  history?: number[];
  selected?: boolean;
  onSelect?: () => void;
}

const DECIMALS: Record<MetricType, number> = {
  pH: 2,
  Turbidity: 1,
  Temperature: 1,
  DO: 1,
  TDS: 0,
};

const SAFE_RANGES: Record<MetricType, string> = {
  pH: "6.5–8.5",
  Turbidity: "≤4.0 NTU",
  Temperature: "15–25°C",
  DO: "≥6.0 mg/L",
  TDS: "≤500 ppm",
};

const STATUS_META: Record<StatusType, { label: string; color: string; spotHex: string }> = {
  SAFE: { label: "Safe", color: "var(--safe)", spotHex: "#27b5bc" },
  WARNING: { label: "Warning", color: "var(--warning)", spotHex: "#f59e0b" },
  DANGER: { label: "Danger", color: "var(--danger)", spotHex: "#ef4444" },
};

function Sparkline({ data, color, offline }: { data: number[]; color: string; offline: boolean }) {
  const points = data.slice(-16);
  const w = 120;
  const h = 28;
  const padY = 3;

  if (offline || points.length < 2) {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-full" aria-hidden="true">
        <line
          x1={0}
          y1={h / 2}
          x2={w}
          y2={h / 2}
          stroke="var(--line)"
          strokeWidth={1.25}
          strokeDasharray="3 3"
        />
      </svg>
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const poly = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = padY + (1 - (v - min) / range) * (h - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-full" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={poly}
      />
    </svg>
  );
}

export function MetricCard({
  metric,
  label,
  value,
  unit,
  status,
  offline = false,
  history = [],
  selected = false,
  onSelect,
}: MetricCardProps) {
  const { theme } = useTheme();
  const isDanger = !offline && status === "DANGER";
  const statusInfo = offline
    ? { label: "Offline", color: "var(--fg-muted)", spotHex: "#64748b" }
    : STATUS_META[status];
  const sparkColor = offline
    ? "var(--line-strong)"
    : status === "DANGER"
      ? "var(--danger)"
      : status === "WARNING"
        ? "var(--warning)"
        : "var(--chart-line)";

  return (
    <SpotlightCard
      theme={theme}
      spotlightColor={statusInfo.spotHex}
      intensity={0.22}
      spotlightSize={180}
      borderGlow={selected ? 0.55 : 0.35}
      ambient={false}
      flare={false}
      grain={0}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect();
        }
      }}
      aria-pressed={onSelect ? selected : undefined}
      data-sound={onSelect ? "select" : "none"}
      className={`flex flex-col justify-between gap-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
        onSelect ? "cursor-pointer" : ""
      }`}
      style={{
        padding: "1rem",
        borderRadius: "12px",
        backgroundColor: "var(--surface)",
        boxShadow: "none",
        border: `1px solid ${
          isDanger ? "var(--danger)" : selected ? "var(--accent)" : "var(--line)"
        }`,
        opacity: offline ? 0.65 : 1,
      }}
      data-testid={`metric-card-${metric.toLowerCase()}`}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--fg-muted)]">
        <span>{label}</span>
        {(() => {
          const MetricIcon = METRIC_ICONS[metric];
          return <MetricIcon className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={1.65} />;
        })()}
      </div>

      <div className="flex items-baseline gap-1.5">
        <span
          className="font-mono text-2xl font-semibold leading-none tabular-nums text-[var(--fg)]"
          data-testid={`value-${metric.toLowerCase()}`}
        >
          {offline ? "—" : value.toFixed(DECIMALS[metric])}
        </span>
        {!offline && unit && (
          <span className="font-mono text-xs text-[var(--fg-muted)]">{unit.trim()}</span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <span
          className="font-medium"
          style={{ color: statusInfo.color }}
          data-testid={`status-${metric.toLowerCase()}`}
        >
          {statusInfo.label}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[var(--fg-muted)]">
          {SAFE_RANGES[metric]}
        </span>
      </div>

      <Sparkline data={history} color={sparkColor} offline={offline} />
    </SpotlightCard>
  );
}
