import { useState, useEffect } from "react";
import { MetricCard } from "../components/MetricCard";
import { RealTimeChart } from "../components/RealTimeChart";
import { AnomalyBanner } from "../components/AnomalyBanner";
import { SensorMap } from "../components/SensorMap";
import { useSensorData, SENSORS, SensorName } from "../hooks/useSensorData";
import { useTheme } from "../contexts/ThemeContext";
import { METRICS } from "../utils/sensorModels";
import { scoreInfo, scoreSnapshot } from "../utils/score";
import { MetricType } from "../utils/thresholds";
import { GlassButton, GlassSegmented, GlassSegmentedItem } from "liquidui/react";
import GradientWaves from "@/components/reactbits/GradientWaves";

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
  const { theme } = useTheme();

  const displaySensor: SensorName = selectedSensor ?? SENSORS[0];
  const snap = currentReadings[displaySensor];
  const hist = history[displaySensor];
  const isDisplayOffline = snap.offline;
  const score = scoreSnapshot(snap);
  const grade = isDisplayOffline
    ? { label: "Offline", color: "var(--fg-muted)" }
    : scoreInfo(score);

  const [activeMetric, setActiveMetric] = useState<MetricType>("pH");
  const [motionOK, setMotionOK] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionOK(!mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const crisisSecsLeft = crisisEndTime
    ? Math.max(0, Math.ceil((crisisEndTime - nowMs) / 1000))
    : 0;
  const isCrisis = crisisSecsLeft > 0;
  const isLight = theme === "light";

  return (
    <div className="space-y-4" data-testid="dashboard-page">
      {/* Contained GradientWaves Hero carrying station headline, WQI score, and primary controls */}
      <section className="aqua-hero px-5 py-5 sm:px-6 sm:py-6">
        <div className="aqua-hero-art" aria-hidden="true">
          {motionOK && (
            <GradientWaves
              horizonColor={isLight ? "#d4eaf2" : "#111113"}
              waveColor={isLight ? "#5abcc7" : "#1d8d99"}
              crestColor={isLight ? "#f6f9fb" : "#a8f5e0"}
              backgroundColor={isLight ? "#ffffff" : "#0a0a0a"}
              lightMode={isLight}
              tilt={52}
              fogDepth={18}
              sheen={0.14}
              speed={0.18}
              grain={0}
              quality="medium"
              intro={false}
              mouseInteraction={false}
              swellOnClick={false}
              dpr={1}
            />
          )}
        </div>

        <div className="relative z-10 space-y-5">
          {/* Headline + live score + crisis trigger */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className="text-2xl sm:text-3xl font-normal leading-snug py-0.5 pr-1 tracking-normal text-[var(--fg)]"
                  style={{ textWrap: "balance" }}
                >
                  {displaySensor}
                </h2>
                <span
                  className="inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider"
                  style={{
                    backgroundColor: "var(--accent-soft)",
                    borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
                    color: "var(--accent)",
                  }}
                  data-testid="demo-tag"
                >
                  Demo
                </span>
              </div>
              <p className="text-sm sm:text-base leading-snug text-[var(--fg-secondary)]">
                Live 5-parameter telemetry sampled every 3 seconds. Select a metric card below to inspect its trend stream.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right" data-testid="water-quality-gauge">
                <div className="flex items-baseline justify-end gap-1.5 font-mono tabular-nums">
                  <span className="text-2xl font-semibold leading-none text-[var(--fg)]">
                    {isDisplayOffline ? "—" : score}
                  </span>
                  <span className="text-xs text-[var(--fg-muted)]">/ 100</span>
                </div>
                <div className="mt-1 text-xs font-medium leading-snug" style={{ color: grade.color }}>
                  {grade.label}
                </div>
              </div>

              <GlassButton
                type="button"
                radius="capsule"
                variant={isCrisis ? "plain" : "prominent"}
                tint={isCrisis ? "rgba(239, 68, 68, 0.45)" : undefined}
                onClick={triggerCrisis}
                disabled={isCrisis}
                data-sound="warning"
                data-testid="simulate-crisis-btn"
                className="min-h-9 py-1.5 px-4 text-sm font-medium leading-snug"
              >
                {isCrisis ? (
                  <span className="font-mono tabular-nums text-xs">Crisis active · {crisisSecsLeft}s</span>
                ) : (
                  "Trigger crisis"
                )}
              </GlassButton>
            </div>
          </div>

          {/* Concentric station switcher + WQI progress bar */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              <GlassSegmented
                floating
                kind="radio"
                aria-label="Monitoring station"
                value={displaySensor}
                onValueChange={(next) => setSelectedSensor(next as SensorName)}
                className="max-w-full"
              >
                {SENSORS.map((sensor) => {
                  const shortLabel =
                    sensor === "River Station A"
                      ? "River A"
                      : sensor === "Treatment Plant B"
                        ? "Plant B"
                        : "Point C";
                  return (
                    <GlassSegmentedItem
                      key={sensor}
                      value={sensor}
                      data-sound="select"
                    >
                      <span className="sm:hidden">{shortLabel}</span>
                      <span className="hidden sm:inline">{sensor}</span>
                    </GlassSegmentedItem>
                  );
                })}
              </GlassSegmented>

              {selectedSensor && (
                <button
                  type="button"
                  onClick={() => setSelectedSensor(null)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
                  data-testid="sensor-filter-indicator"
                >
                  Clear filter
                </button>
              )}
            </div>

            <div className="w-full sm:w-52">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${isDisplayOffline ? 0 : Math.max(0, Math.min(100, score))}%`,
                    backgroundColor: grade.color,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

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
            Crisis active. Telemetry forced into critical thresholds.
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

      {/* 5-Metric SpotlightCard Grid — clicking a card switches the chart below */}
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
            selected={activeMetric === metric}
            onSelect={() => setActiveMetric(metric)}
          />
        ))}
      </div>

      {/* Main Telemetry Row: RealTimeChart (8 cols) + SensorMap (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RealTimeChart
            history={hist}
            offline={isDisplayOffline}
            activeMetric={activeMetric}
            onSelectMetric={setActiveMetric}
          />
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
