import { useEffect, useMemo, useState } from "react";
import {
  CheckIcon as Check,
  CheckAllIcon as CheckCheck,
  ChevronDownIcon as ChevronDown,
  ChevronUpIcon as ChevronUp,
} from "@/components/icons/AquaIcons";
import { useSensorData, SENSORS } from "../hooks/useSensorData";
import { THRESHOLDS, MetricType, Threshold } from "../utils/thresholds";
import { METRICS } from "../utils/sensorModels";
import {
  AnomalyEvent, CONSECUTIVE_UNSAFE_READINGS, AUTO_RESOLVE_SAFE_READINGS,
} from "../utils/anomalyEngine";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dropdown, type DropdownOption } from "@/components/ui/dropdown";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const METRIC_UNITS: Record<MetricType, string> = {
  pH: "", Turbidity: " NTU", Temperature: "°C", DO: " mg/L", TDS: " ppm",
};
const METRIC_LABELS: Record<MetricType, string> = {
  pH: "pH", Turbidity: "Turbidity", Temperature: "Temperature", DO: "Dissolved O2", TDS: "TDS",
};
type StatusTab = "active" | "resolved" | "all";
type SeverityFilter = "ALL" | "CRITICAL" | "HIGH";

function relativeTime(d: Date, nowMs: number): string {
  const s = Math.max(0, Math.floor((nowMs - d.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

function thresholdLimit(metric: MetricType, value: number): string {
  const t = THRESHOLDS[metric];
  const u = METRIC_UNITS[metric];
  if (t.minDanger !== undefined && value < t.minDanger) return `limit >= ${t.minDanger}${u}`;
  if (t.maxDanger !== undefined && value > t.maxDanger) return `limit <= ${t.maxDanger}${u}`;
  if (t.minWarning !== undefined && value < t.minWarning) return `limit >= ${t.minWarning}${u}`;
  if (t.maxWarning !== undefined && value > t.maxWarning) return `limit <= ${t.maxWarning}${u}`;
  return "";
}

function formatThresholdRanges(metric: MetricType, t: Threshold) {
  const u = METRIC_UNITS[metric];
  const safe =
    t.minWarning !== undefined && t.maxWarning !== undefined ? `${t.minWarning} to ${t.maxWarning}${u}`
    : t.minWarning !== undefined ? `>= ${t.minWarning}${u}`
    : t.maxWarning !== undefined ? `<= ${t.maxWarning}${u}` : "-";
  const warn: string[] = [];
  if (t.minWarning !== undefined) warn.push(t.minDanger !== undefined ? `${t.minDanger} to ${t.minWarning}${u}` : `< ${t.minWarning}${u}`);
  if (t.maxWarning !== undefined) warn.push(t.maxDanger !== undefined ? `${t.maxWarning} to ${t.maxDanger}${u}` : `> ${t.maxWarning}${u}`);
  const danger: string[] = [];
  if (t.minDanger !== undefined) danger.push(`< ${t.minDanger}${u}`);
  if (t.maxDanger !== undefined) danger.push(`> ${t.maxDanger}${u}`);
  return { safe, warning: warn.join(" or ") || "-", danger: danger.join(" or ") || "-" };
}

export function Alerts() {
  const { anomalies, currentReadings, acknowledgeAnomaly } = useSensorData();
  const [localAcked, setLocalAcked] = useState<Set<string>>(new Set());
  const [statusTab, setStatusTab] = useState<StatusTab>("active");
  const [sensorFilter, setSensorFilter] = useState<string>("ALL");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("ALL");
  const [showRules, setShowRules] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const active = useMemo(() => anomalies.filter((a) => !a.resolved), [anomalies]);
  const resolved = useMemo(() => anomalies.filter((a) => a.resolved), [anomalies]);

  const filteredAlerts = useMemo(() => {
    let list: AnomalyEvent[] =
      statusTab === "active" ? [...active].reverse()
      : statusTab === "resolved" ? [...resolved].reverse()
      : [...[...active].reverse(), ...[...resolved].reverse()];
    if (sensorFilter !== "ALL") list = list.filter((a) => a.sensor === sensorFilter);
    if (severityFilter !== "ALL") list = list.filter((a) => a.severity === severityFilter);
    return list;
  }, [active, resolved, statusTab, sensorFilter, severityFilter]);

  const hasSubFilters = sensorFilter !== "ALL" || severityFilter !== "ALL";

  const stationOptions = useMemo<DropdownOption<string>[]>(
    () => [
      { value: "ALL", label: "All stations", meta: String(SENSORS.length) },
      ...SENSORS.map((s) => ({
        value: s,
        label: s,
        dotColor: currentReadings[s].offline ? "var(--danger)" : "var(--safe)",
      })),
    ],
    [currentReadings],
  );

  const severityOptions = useMemo<DropdownOption<SeverityFilter>[]>(
    () => [
      { value: "ALL", label: "All severities" },
      { value: "CRITICAL", label: "CRITICAL", dotColor: "var(--danger)" },
      { value: "HIGH", label: "HIGH", dotColor: "var(--warning)" },
    ],
    [],
  );

  const handleAck = (id: string) => {
    setLocalAcked((prev) => new Set(prev).add(id));
    acknowledgeAnomaly(id);
  };

  const handleAckAll = () => {
    if (active.length === 0) return;
    setLocalAcked((prev) => {
      const next = new Set(prev);
      for (const a of active) next.add(a.id);
      return next;
    });
    for (const a of active) acknowledgeAnomaly(a.id);
  };

  return (
    <div className="space-y-4" data-testid="alerts-page">
      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)] border border-[var(--line)] rounded-lg px-4 py-2.5">
        <Tabs value={statusTab} onValueChange={(v) => setStatusTab(v as StatusTab)}>
          <TabsList className="h-8">
            <TabsTrigger value="active" className="text-xs font-mono tabular-nums">Active ({active.length})</TabsTrigger>
            <TabsTrigger value="resolved" className="text-xs font-mono tabular-nums">Resolved ({resolved.length})</TabsTrigger>
            <TabsTrigger value="all" className="text-xs font-mono tabular-nums">All ({anomalies.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <Dropdown
            ariaLabel="Filter by station"
            value={sensorFilter}
            onChange={setSensorFilter}
            options={stationOptions}
            testId="station-filter-dropdown"
          />
          <Dropdown
            ariaLabel="Filter by severity"
            value={severityFilter}
            onChange={setSeverityFilter}
            options={severityOptions}
            testId="severity-filter-dropdown"
          />
          {active.length > 0 && (
            <Button size="sm" onClick={handleAckAll} data-sound="success" className="h-8 text-xs" data-testid="acknowledge-all-btn">
              <CheckCheck className="w-3.5 h-3.5" />
              Acknowledge all
            </Button>
          )}
        </div>
      </div>

      {/* Flat alert list */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg divide-y divide-[var(--line)]">
        {filteredAlerts.length === 0 ? (
          <div
            className="px-4 py-10 text-center text-xs text-[var(--fg-muted)]"
            data-testid={statusTab === "active" && !hasSubFilters ? "empty-active-alerts" : undefined}
          >
            {statusTab === "active" && !hasSubFilters ? `No active alerts across ${SENSORS.length} stations.` : "No matching alerts."}
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const isDone = alert.resolved || localAcked.has(alert.id);
            const limit = thresholdLimit(alert.metric, alert.value);
            const sevColor = isDone ? "var(--safe)" : alert.severity === "CRITICAL" ? "var(--danger)" : "var(--warning)";
            const sevBg = isDone ? "var(--safe-soft)" : alert.severity === "CRITICAL" ? "var(--danger-soft)" : "var(--warning-soft)";

            return (
              <div
                key={alert.id}
                data-testid={`alert-card-${alert.id}`}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="secondary" className="border-0 font-mono text-[11px] font-semibold px-2 py-0.5" style={{ color: sevColor, backgroundColor: sevBg }}>
                      {isDone ? "Resolved" : alert.severity}
                    </Badge>
                    <span className="font-medium text-[var(--fg)]">{alert.sensor}</span>
                    <span className="text-[var(--fg-muted)]">{METRIC_LABELS[alert.metric]}</span>
                    <span className="font-mono tabular-nums font-semibold" style={{ color: sevColor }}>
                      {alert.value.toFixed(alert.metric === "TDS" ? 0 : 2)}{METRIC_UNITS[alert.metric]}
                    </span>
                    {limit && <span className="font-mono tabular-nums text-[var(--fg-muted)]">({limit})</span>}
                  </div>
                  <div className="font-mono tabular-nums text-[11px] text-[var(--fg-muted)]">
                    {relativeTime(alert.timestamp, nowMs)} · {alert.timestamp.toLocaleTimeString()}
                    {isDone && alert.resolvedAt && (
                      <span className="ml-2" style={{ color: "var(--safe)" }}>Resolved {alert.resolvedAt.toLocaleTimeString()}</span>
                    )}
                  </div>
                </div>
                {!isDone ? (
                  <Button variant="outline" size="sm" onClick={() => handleAck(alert.id)} data-sound="check" className="h-8 px-2.5 text-xs leading-snug shrink-0 self-start sm:self-auto" data-testid={`acknowledge-alert-${alert.id}`}>
                    <Check className="w-3.5 h-3.5" />
                    Acknowledge
                  </Button>
                ) : (
                  <span className="font-mono text-[11px] shrink-0" style={{ color: "var(--safe)" }}>
                    {alert.resolvedAt ? "Resolved" : "Acknowledged"}
                  </span>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Collapsible Threshold rules */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          data-sound="expand"
          data-testid="toggle-rules-btn"
          className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-[var(--surface-subtle)] transition-colors"
        >
          <span className="text-sm font-semibold text-[var(--fg)]">Threshold rules</span>
          {showRules ? <ChevronUp className="w-4 h-4 text-[var(--fg-muted)]" /> : <ChevronDown className="w-4 h-4 text-[var(--fg-muted)]" />}
        </button>

        {showRules && (
          <div className="border-t border-[var(--line)]">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs">Metric</TableHead>
                  <TableHead className="text-xs">Safe</TableHead>
                  <TableHead className="text-xs">Warning</TableHead>
                  <TableHead className="text-xs">Danger</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {METRICS.map((metric) => {
                  const ranges = formatThresholdRanges(metric, THRESHOLDS[metric]);
                  return (
                    <TableRow key={metric} data-testid={`rule-card-${metric.toLowerCase()}`}>
                      <TableCell className="text-xs font-medium text-[var(--fg)]">{METRIC_LABELS[metric]}</TableCell>
                      <TableCell className="font-mono tabular-nums text-xs" style={{ color: "var(--safe)" }}>{ranges.safe}</TableCell>
                      <TableCell className="font-mono tabular-nums text-xs" style={{ color: "var(--warning)" }}>{ranges.warning}</TableCell>
                      <TableCell className="font-mono tabular-nums text-xs" style={{ color: "var(--danger)" }}>{ranges.danger}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="border-t border-[var(--line)] px-4 py-2.5 text-xs text-[var(--fg-muted)]">
              Alerts trigger after {CONSECUTIVE_UNSAFE_READINGS} consecutive unsafe readings and auto-resolve after {AUTO_RESOLVE_SAFE_READINGS} consecutive safe readings.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
