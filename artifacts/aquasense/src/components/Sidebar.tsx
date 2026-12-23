import { Link, useLocation } from "wouter";
import { LayoutDashboard, BarChart2, Bell, Bot, Droplets, BookOpen } from "lucide-react";

const NAV_ITEMS = [
  { label: "Overview", path: "/", testId: "dashboard", icon: LayoutDashboard },
  { label: "Analytics", path: "/analytics", testId: "analytics", icon: BarChart2 },
  { label: "Alerts", path: "/alerts", testId: "alerts", icon: Bell },
  { label: "Assistant", path: "/assistant", testId: "assistant", icon: Bot },
  { label: "Guide", path: "/guide", testId: "guide", icon: BookOpen },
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
      <aside
        className="hidden md:flex fixed inset-y-0 left-0 w-[220px] flex-col z-40 bg-[var(--surface)] border-r border-[var(--line)]"
        data-testid="sidebar"
      >
        <div className="flex items-center gap-2 h-12 px-4 shrink-0 border-b border-[var(--line)]">
          <Droplets className="w-4 h-4 text-[var(--fg)] shrink-0" strokeWidth={2} />
          <span className="text-sm font-semibold text-[var(--fg)] tracking-tight">
            AquaSense
          </span>
        </div>

        <nav className="flex-1 py-3 px-2.5 flex flex-col gap-0.5 overflow-y-auto" aria-label="Primary">
          {NAV_ITEMS.map(({ label, path, testId, icon: Icon }) => {
            const active = isRouteActive(path);
            return (
              <Link
                key={path}
                href={path}
                data-testid={`sidebar-link-${testId}`}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                  active
                    ? "bg-[var(--surface-subtle)] text-[var(--fg)] font-medium"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                <span className="truncate">{label}</span>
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
          className="shrink-0 h-11 px-4 border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--fg-muted)]"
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
      </aside>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 h-14 bg-[var(--surface)] border-t border-[var(--line)] grid grid-cols-5"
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
              className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? "text-[var(--fg)] font-medium" : "text-[var(--fg-muted)]"
              }`}
            >
              <span className="relative">
                <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.75} />
                {path === "/alerts" && alertCount > 0 && (
                  <span
                    className="absolute -top-0.5 -right-1 w-1.5 h-1.5 rounded-full bg-[var(--danger)]"
                    aria-label={`${alertCount} active alerts`}
                  />
                )}
              </span>
              <span className="text-[10px] leading-none truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
