import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { play } from "tonette";
import { GlassSurface } from "liquidui/react";
import {
  CheckIcon as Check,
  ChevronDownIcon as ChevronDown,
} from "@/components/icons/AquaIcons";
import { cn } from "@/lib/utils";

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  /** Optional status indicator dot color (CSS color or var). */
  dotColor?: string;
  /** Optional secondary right-aligned metadata (e.g., WQI score or count). */
  meta?: string;
  /** Optional leading icon node. */
  icon?: ReactNode;
  disabled?: boolean;
}

export interface DropdownProps<T extends string> {
  value: T;
  onChange: (value: NoInfer<T>) => void;
  options: readonly DropdownOption<T>[];
  ariaLabel: string;
  placeholder?: string;
  align?: "start" | "end";
  className?: string;
  menuClassName?: string;
  testId?: string;
}

export function Dropdown<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = "Select…",
  align = "start",
  className,
  menuClassName,
  testId,
}: DropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: "",
    timer: null,
  });

  const listboxId = useId();

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const findNextEnabled = useCallback(
    (start: number, step: 1 | -1): number => {
      if (options.length === 0) return -1;
      for (let i = 0; i < options.length; i++) {
        const idx = (start + step * i + options.length) % options.length;
        if (!options[idx].disabled) return idx;
      }
      return -1;
    },
    [options],
  );

  const openMenu = useCallback(
    (initialIdx?: number) => {
      const target =
        initialIdx !== undefined
          ? initialIdx
          : selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : findNextEnabled(0, 1);
      setActiveIndex(target);
      setOpen(true);
      play("open", { gain: 0.75 });
    },
    [selectedIndex, options, findNextEnabled],
  );

  const closeMenu = useCallback((returnFocus = false, silent = false) => {
    setOpen(false);
    if (!silent) play("open", { transpose: -5, gain: 0.65 });
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const selectOption = useCallback(
    (opt: DropdownOption<T>) => {
      if (opt.disabled) return;
      if (opt.value !== value) {
        onChange(opt.value);
      }
      play("select", { gain: 0.8 });
      setOpen(false);
      triggerRef.current?.focus();
    },
    [onChange, value],
  );

  // Flip menu upward if there is not enough room below the trigger.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedHeight = Math.min(options.length * 36 + 12, 260);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    setOpenUpward(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  }, [open, options.length]);

  // Close on outside click or window blur.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        closeMenu(false);
      }
    };
    const onWindowBlur = () => closeMenu(false, true);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [open, closeMenu]);

  // Ensure active option stays scrolled into view.
  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  // Clean up typeahead timer on unmount.
  useEffect(() => {
    return () => {
      if (typeaheadRef.current.timer !== null) {
        window.clearTimeout(typeaheadRef.current.timer);
      }
    };
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setActiveIndex((prev) => findNextEnabled(prev < 0 ? 0 : prev + 1, 1));
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        openMenu(findNextEnabled(options.length - 1, -1));
      } else {
        setActiveIndex((prev) =>
          findNextEnabled(prev < 0 ? options.length - 1 : prev - 1, -1),
        );
      }
      return;
    }

    if (e.key === "Home" && open) {
      e.preventDefault();
      setActiveIndex(findNextEnabled(0, 1));
      return;
    }

    if (e.key === "End" && open) {
      e.preventDefault();
      setActiveIndex(findNextEnabled(options.length - 1, -1));
      return;
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (activeIndex >= 0 && options[activeIndex]) {
        selectOption(options[activeIndex]);
      } else {
        closeMenu(true);
      }
      return;
    }

    if (e.key === "Escape" && open) {
      e.preventDefault();
      closeMenu(true);
      return;
    }

    if (e.key === "Tab" && open) {
      closeMenu(false, true);
      return;
    }

    // Printable character type-ahead search.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const state = typeaheadRef.current;
      state.buffer = (state.buffer + e.key).toLowerCase();
      if (state.timer !== null) window.clearTimeout(state.timer);
      state.timer = window.setTimeout(() => {
        state.buffer = "";
        state.timer = null;
      }, 500);

      const matchIdx = options.findIndex(
        (opt) =>
          !opt.disabled && opt.label.toLowerCase().startsWith(state.buffer),
      );
      if (matchIdx >= 0) {
        if (open) {
          setActiveIndex(matchIdx);
        } else {
          selectOption(options[matchIdx]);
        }
      }
    }
  };

  return (
    <div ref={rootRef} className={cn("relative inline-block", className)}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
        }
        data-sound="none"
        data-testid={testId}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex items-center justify-between gap-2 min-h-8 py-1 min-w-[132px] rounded-md border px-2.5 text-sm font-medium leading-snug transition-colors",
          "bg-[var(--surface)] text-[var(--fg)] border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-subtle)]",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg)]",
          open && "border-[var(--line-strong)] bg-[var(--surface-subtle)]",
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selectedOption?.dotColor && (
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          {selectedOption?.icon && (
            <span className="shrink-0 text-[var(--fg-muted)]">
              {selectedOption.icon}
            </span>
          )}
          <span className="truncate leading-snug py-0.5 pr-1">
            {selectedOption?.label ?? placeholder}
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {selectedOption?.meta && (
            <span className="font-mono tabular-nums text-[11px] text-[var(--fg-muted)]">
              {selectedOption.meta}
            </span>
          )}
          <ChevronDown
            className={cn(
              "w-3.5 h-3.5 text-[var(--fg-muted)] transition-transform duration-150 motion-reduce:transition-none",
              open && "rotate-180 text-[var(--fg)]",
            )}
          />
        </span>
      </button>

      {open && (
        <GlassSurface
          radius={12}
          floating
          className={cn(
            "absolute z-50 min-w-full w-max max-w-[260px] p-1",
            "animate-in fade-in-0 zoom-in-95 duration-100 motion-reduce:animate-none",
            openUpward ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top",
            align === "end" ? "right-0" : "left-0",
            menuClassName,
          )}
        >
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-64 overflow-y-auto"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <li
                  key={opt.value}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  data-sound="none"
                  onMouseEnter={() => {
                    if (!opt.disabled) setActiveIndex(idx);
                  }}
                  onMouseDown={(e) => {
                    // Prevent trigger blur before selection runs.
                    e.preventDefault();
                  }}
                  onClick={() => selectOption(opt)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm leading-snug select-none transition-colors",
                    opt.disabled
                      ? "opacity-45 cursor-not-allowed text-[var(--fg-muted)]"
                      : "cursor-pointer",
                    isActive && !opt.disabled
                      ? "bg-[var(--surface-subtle)]/80 text-[var(--fg)]"
                      : "text-[var(--fg-secondary)]",
                    isSelected && "font-medium text-[var(--fg)]",
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.dotColor && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: opt.dotColor }}
                      />
                    )}
                    {opt.icon && (
                      <span className="shrink-0 text-[var(--fg-muted)]">
                        {opt.icon}
                      </span>
                    )}
                    <span className="truncate leading-snug py-0.5 pr-1">{opt.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {opt.meta && (
                      <span className="font-mono tabular-nums text-[11px] text-[var(--fg-muted)]">
                        {opt.meta}
                      </span>
                    )}
                    <span className="w-3.5 h-3.5 inline-flex items-center justify-center">
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </GlassSurface>
      )}
    </div>
  );
}
