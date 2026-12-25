import { SensorName, SENSORS, SensorSnapshot } from "../hooks/useSensorData";
import { StatusType } from "../utils/thresholds";
import { scoreSnapshot } from "../utils/score";

const STATION_ROLES: Record<SensorName, string> = {
  "River Station A": "Intake",
  "Treatment Plant B": "Treatment",
  "Distribution Point C": "Distribution",
};

const STATUS_META: Record<StatusType, { label: string; color: string }> = {
  SAFE: { label: "Safe", color: "var(--safe)" },
  WARNING: { label: "Warning", color: "var(--warning)" },
  DANGER: { label: "Danger", color: "var(--danger)" },
};

interface SensorMapProps {
  readings: Record<SensorName, SensorSnapshot>;
  selected: SensorName | null;
  onSelect: (sensor: SensorName | null) => void;
  rainEvent?: { active: boolean; intensity: number };
  offlineSensor?: SensorName | null;
}

function getStationStatus(snap: SensorSnapshot): StatusType {
  if (snap.offline) return "SAFE";
  const statuses = [
    snap.pH.status,
    snap.Turbidity.status,
    snap.Temperature.status,
    snap.DO.status,
    snap.TDS.status,
  ];
  if (statuses.includes("DANGER")) return "DANGER";
  if (statuses.includes("WARNING")) return "WARNING";
  return "SAFE";
}

export function SensorMap({
  readings,
  selected,
  onSelect,
  rainEvent,
}: SensorMapProps) {
  const isRaining = rainEvent?.active ?? false;

  return (
    <div
      className="flex h-full flex-col rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
      data-testid="sensor-map"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--fg)]">Stations</h3>
        {selected && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-xs font-medium text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
            data-testid="clear-sensor-filter"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col divide-y divide-[var(--line)]">
        {SENSORS.map((sensor) => {
          const snap = readings[sensor];
          const isOffline = snap.offline;
          const status = getStationStatus(snap);
          const meta = isOffline
            ? { label: "Offline", color: "var(--fg-muted)" }
            : STATUS_META[status];
          const score = scoreSnapshot(snap);
          const isSelected = selected === sensor;

          return (
            <button
              key={sensor}
              type="button"
              onClick={() => onSelect(isSelected ? null : sensor)}
              className={`flex w-full items-center justify-between gap-3 px-2.5 py-3 text-left transition-colors first:pt-2.5 last:pb-2.5 ${
                isSelected
                  ? "rounded-md bg-[var(--surface-subtle)]"
                  : "hover:bg-[var(--surface-subtle)]/60"
              }`}
              data-testid={`sensor-node-${sensor.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-medium leading-snug py-0.5 pr-1 text-[var(--fg)]">
                  {sensor}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--fg-muted)]">
                  {STATION_ROLES[sensor]}
                  {isOffline ? " · Offline" : isRaining ? " · Rain impact" : " · Online"}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 text-right">
                <span className="text-xs font-medium" style={{ color: meta.color }}>
                  {meta.label}
                </span>
                <span className="w-7 font-mono text-xs font-semibold tabular-nums text-[var(--fg)]">
                  {isOffline ? "—" : score}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
