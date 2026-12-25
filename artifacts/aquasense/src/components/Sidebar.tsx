import { Link, useLocation } from "wouter";
import { GlassSurface } from "liquidui/react";
import {
  OverviewIcon,
  AnalyticsIcon,
  AlertsIcon,
  AssistantIcon,
  AquaBrandIcon,
  GuideIcon,
} from "@/components/icons/AquaIcons";

const NAV_ITEMS = [
  { label: "Overview", path: "/", testId: "dashboard", icon: OverviewIcon },
  { label: "Analytics", path: "/analytics", testId: "analytics", icon: AnalyticsIcon },
  { label: "Alerts", path: "/alerts", testId: "alerts", icon: AlertsIcon },
  { label: "Assistant", path: "/assistant", testId: "assistant", icon: AssistantIcon },
  { label: "Guide", path: "/guide", testId: "guide", icon: GuideIcon },
] as const;

interface SidebarProps {
  alertCount: number;
  isLive: boolean;
  lastUpdated: Date;
}

export function Sidebar({ alertCount, isLive, lastUpdated }: SidebarProps) {
  const [location] = useLocation();

  const timeStr = lastUpdated.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const isRouteActive = (path: string) =>
    path === "/" ? location === "/" || location === "" : location.startsWith(path);

  return (
    <>
      <GlassSurface
        as="aside"
        radius={18}
        floating
        className="hidden md:flex fixed top-2.5 left-2.5 bottom-2.5 w-[208px] z-40 flex-col"
        data-testid="sidebar"
      >
        <div className="flex items-center gap-2.5 min-h-12 py-1.5 px-4 border-b border-[var(--line)] shrink-0">
          <AquaBrandIcon size={24} className="w-6 h-6 shrink-0" />
          <span
            className="text-xl font-normal text-[var(--fg)] leading-snug py-0.5 pr-1.5"
            style={{ fontFamily: "var(--font-display)" }}
          >
            AquaSense
          </span>
        </div>

        <nav className="flex-1 p-2 flex flex-col gap-0.5 overflow-y-auto" aria-label="Primary">
          {NAV_ITEMS.map(({ label, path, testId, icon: Icon }) => {
            const active = isRouteActive(path);
            return (
              <Link
                key={path}
                href={path}
                data-testid={`sidebar-link-${testId}`}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[15px] leading-snug transition-colors ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--fg)] font-medium"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)]/70"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? "text-[var(--accent)]" : ""}`}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span className="truncate leading-snug py-0.5 pr-1">{label}</span>
                {path === "/alerts" && alertCount > 0 && (
                  <span className="ml-auto font-mono text-xs tabular-nums text-[var(--danger)]">
                    {alertCount > 99 ? "99+" : alertCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div
          className="h-10 px-4 border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--fg-muted)] shrink-0"
          data-testid="sidebar-status"
        >
          <span className="flex items-center gap-2">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isLive ? "bg-[var(--safe)]" : "bg-[var(--warning)]"
              }`}
            />
            <span>{isLive ? "Live" : "Stale"}</span>
          </span>
          <span className="font-mono tabular-nums" data-testid="last-updated">
            {timeStr}
          </span>
        </div>
      </GlassSurface>

      <GlassSurface
        as="nav"
        radius="capsule"
        floating
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 min-h-14 py-1 grid grid-cols-5 px-2"
        data-testid="bottom-tab-bar"
        aria-label="Mobile Navigation"
      >
        {NAV_ITEMS.map(({ label, path, testId, icon: Icon }) => {
          const active = isRouteActive(path);
          return (
            <Link
              key={path}
              href={path}
              data-testid={`bottom-tab-${testId}`}
              className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? "text-[var(--fg)] font-medium" : "text-[var(--fg-muted)]"
              }`}
            >
              <span className="relative">
                <Icon
                  className={`w-4 h-4 ${active ? "text-[var(--accent)]" : ""}`}
                  strokeWidth={active ? 2 : 1.75}
                />
                {path === "/alerts" && alertCount > 0 && (
                  <span
                    className="absolute -top-0.5 -right-1 w-1.5 h-1.5 rounded-full bg-[var(--danger)]"
                    aria-label={`${alertCount} active alerts`}
                  />
                )}
              </span>
              <span className="text-[11px] leading-snug truncate py-0.5 px-0.5 max-w-full">{label}</span>
            </Link>
          );
        })}
      </GlassSurface>
    </>
  );
}
