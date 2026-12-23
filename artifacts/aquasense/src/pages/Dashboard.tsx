import { useState, useEffect } from "react";
import { MetricCard } from "../components/MetricCard";
import { RealTimeChart } from "../components/RealTimeChart";
import { AnomalyBanner } from "../components/AnomalyBanner";
import { SensorMap } from "../components/SensorMap";
import { WaterQualityGauge } from "../components/WaterQualityGauge";
import { useSensorData, SENSORS, SensorName } from "../hooks/useSensorData";
import { METRICS } from "../utils/sensorModels";
import { scoreSnapshot } from "../utils/score";
import { Button } from "@/components/ui/button";

export function Dashboard() {
  const {
    currentReadings,
    history,
    anomalies,
    selectedSensor,
    acknowledgeAnomaly,
    setSelectedSensor,
    rainEvent,
    offlineSensor,
    crisisEndTime,
    triggerCrisis,
  } = useSensorData();

  const displaySensor: SensorName = selectedSensor ?? SENSORS[0];
  const snap = currentReadings[displaySensor];
  const hist = history[displaySensor];
  const isDisplayOffline = snap.offline;
  const score = scoreSnapshot(snap);

  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const crisisSecsLeft = crisisEndTime
    ? Math.max(0, Math.ceil((crisisEndTime - nowMs) / 1000))
    : 0;
  const isCrisis = crisisSecsLeft > 0;

  return (
    <div className="space-y-4" data-testid="dashboard-page">
      {/* Top toolbar: demo tag + station switcher + crisis trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded-md border px-2 py-1 font-mono text-[11px] font-medium uppercase tracking-wider"
            style={{
              backgroundColor: "var(--accent-soft)",
              borderColor: "color-mix(in srgb, var(--accent) 28%, transparent)",
              color: "var(--accent)",
            }}
            data-testid="demo-tag"
          >
            Demo
          </span>

          <div className="inline-flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5">
            {SENSORS.map((sensor) => {
              const active = displaySensor === sensor;
              const isFiltered = selectedSensor === sensor;
              return (
                <button
                  key={sensor}
                  type="button"
                  onClick={() => setSelectedSensor(isFiltered ? null : sensor)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--surface-subtle)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {sensor}
                </button>
              );
            })}
          </div>

          {selectedSensor && (
            <button
              type="button"
              onClick={() => setSelectedSensor(null)}
              className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
              data-testid="sensor-filter-indicator"
            >
              Clear filter
            </button>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant={isCrisis ? "destructive" : "outline"}
          onClick={triggerCrisis}
          disabled={isCrisis}
          data-testid="simulate-crisis-btn"
        >
          {isCrisis ? (
            <span className="font-mono tabular-nums">Crisis active · {crisisSecsLeft}s</span>
          ) : (
            "Trigger crisis"
          )}
        </Button>
      </div>

      {/* Inline status banners (rendered only when active) */}
      {isCrisis && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: "var(--danger-soft)",
            borderColor: "color-mix(in srgb, var(--danger) 30%, transparent)",
          }}
          data-testid="crisis-banner"
        >
          <span className="font-medium" style={{ color: "var(--danger)" }}>
            Crisis active — telemetry forced into critical thresholds
          </span>
          <span
            className="font-mono font-semibold tabular-nums"
            style={{ color: "var(--danger)" }}
          >
            {crisisSecsLeft}s
          </span>
        </div>
      )}

      {rainEvent.active && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: "var(--accent-soft)",
            borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
          }}
          data-testid="rain-event-banner"
        >
          <span className="font-medium" style={{ color: "var(--accent)" }}>
            Rain event active
          </span>
          <span className="font-mono tabular-nums text-[var(--fg-secondary)]">
            Turbidity +{rainEvent.intensity.toFixed(1)} NTU · TDS elevated
          </span>
        </div>
      )}

      {offlineSensor && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-xs"
          data-testid="offline-sensor-banner"
        >
          <span className="font-medium text-[var(--fg)]">Sensor offline</span>
          <span className="text-[var(--fg-muted)]">{offlineSensor} · reconnecting</span>
        </div>
      )}

      <AnomalyBanner anomalies={anomalies} onDismiss={acknowledgeAnomaly} />

      {/* Horizontal WQI summary strip */}
      <WaterQualityGauge
        score={score}
        sensorName={displaySensor}
        offline={isDisplayOffline}
      />

      {/* 5-Metric Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {METRICS.map((metric, i) => (
          <MetricCard
            key={metric}
            metric={metric}
            label={snap[metric].label}
            value={snap[metric].value}
            unit={snap[metric].unit}
            status={snap[metric].status}
            index={i}
            offline={isDisplayOffline}
            history={hist[metric]}
          />
        ))}
      </div>

      {/* Main Telemetry Row: RealTimeChart (8 cols) + SensorMap (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RealTimeChart history={hist} offline={isDisplayOffline} />
        </div>
        <div className="lg:col-span-4">
          <SensorMap
            readings={currentReadings}
            selected={selectedSensor}
            onSelect={setSelectedSensor}
            rainEvent={rainEvent}
            offlineSensor={offlineSensor}
          />
        </div>
      </div>
    </div>
  );
}
