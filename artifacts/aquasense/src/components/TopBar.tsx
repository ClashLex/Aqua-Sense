import { Link } from "wouter";
import { play } from "tonette";
import {
  AlertsIcon as Bell,
  MoonIcon as Moon,
  SunIcon as Sun,
} from "@/components/icons/AquaIcons";
import { useTheme } from "../contexts/ThemeContext";

interface TopBarProps {
  title: string;
  alertCount: number;
}

export function TopBar({ title, alertCount }: TopBarProps) {
  const { theme, toggleTheme } = useTheme();

  const handleToggleTheme = () => {
    play("toggle", theme === "light" ? { transpose: -5 } : undefined);
    toggleTheme();
  };

  return (
    <header
      className="sticky top-0 z-30 h-12 bg-[var(--surface)] border-b border-[var(--line)] flex items-center justify-between gap-4 px-4 sm:px-6 shrink-0"
      data-testid="top-bar"
    >
      <h1
        className="text-sm font-semibold text-[var(--fg)] truncate"
        data-testid="page-title"
      >
        {title}
      </h1>

      <div className="flex items-center gap-2 shrink-0">
        {alertCount > 0 && (
          <Link
            href="/alerts"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-[var(--danger)] transition-colors"
            aria-label={`${alertCount} active alerts`}
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono text-xs font-medium tabular-nums">
              {alertCount > 99 ? "99+" : alertCount}
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={handleToggleTheme}
          data-sound="none"
          data-testid="theme-toggle"
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  );
}
