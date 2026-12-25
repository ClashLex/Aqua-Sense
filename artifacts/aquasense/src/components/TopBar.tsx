import { Link } from "wouter";
import { play } from "tonette";
import { GlassButton, GlassSurface } from "liquidui/react";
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
    <GlassSurface
      as="header"
      radius={14}
      floating
      className="sticky top-2.5 z-30 mx-4 sm:mx-6 mt-2.5 min-h-12 py-1 flex items-center justify-between gap-4 px-4 shrink-0"
      data-testid="top-bar"
    >
      <h1
        className="text-xl font-normal text-[var(--fg)] truncate leading-snug py-0.5 pr-1.5"
        data-testid="page-title"
      >
        {title}
      </h1>

      <div className="flex items-center gap-2 shrink-0">
        {alertCount > 0 && (
          <Link
            href="/alerts"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-[var(--line)] bg-[var(--danger-soft)] hover:opacity-90 text-[var(--danger)] transition-opacity"
            aria-label={`${alertCount} active alerts`}
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono text-xs font-medium tabular-nums">
              {alertCount > 99 ? "99+" : alertCount}
            </span>
          </Link>
        )}

        <GlassButton
          type="button"
          radius="capsule"
          onClick={handleToggleTheme}
          data-sound="none"
          data-testid="theme-toggle"
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="inline-flex items-center justify-center h-8 w-8 p-0 text-[var(--fg)]"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </GlassButton>
      </div>
    </GlassSurface>
  );
}
