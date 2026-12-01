/**
 * components/ui/DatePicker.tsx — the site's date field, in the admin's forms
 * and in the public lists' date filters (/log, release notes).
 *
 * Ported from kalamari.arts (house rule: never the browser's native picker),
 * re-coloured for this site. A text box you can type a date into
 * ("Sep 23, 2026", "2026-09-23"), with CalendarPanel one click away on the icon.
 *
 * The value format is the native input's: "YYYY-MM-DD", or
 * "YYYY-MM-DDTHH:mm" with `withTime`. Empty string = no date.
 *
 * Dates are parsed by hand, never with `new Date("2026-09-23")`, which the
 * browser reads as UTC midnight: east of Greenwich (Manila is UTC+8) that
 * would save the day before.
 */
"use client";

import { CalendarDays, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { CalendarPanel } from "./CalendarPanel";

const PANEL_W = 288;
const PANEL_MARGIN = 8;

const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" in LOCAL time (toISOString would be UTC: the wrong day). */
function toDatePart(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The stored string → a Date, or null when blank or unreadable. */
function parseValue(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value.trim());
  if (!m) return null;
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    m[4] ? Number(m[4]) : 0,
    m[5] ? Number(m[5]) : 0
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShown(d: Date, withTime: boolean) {
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** What someone typed → a Date. ISO first (see the note at the top), then the browser's parser. */
function parseTyped(text: string): { date: Date; hasTime: boolean } | null {
  const s = text.trim();
  if (!s) return null;
  const iso = parseValue(s);
  if (iso) return { date: iso, hasTime: /[T ]\d{1,2}:\d{2}/.test(s) };
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return { date: d, hasTime: /\d{1,2}:\d{2}/.test(s) };
}

export function DatePicker({
  id,
  value,
  onChange,
  withTime = false,
  clearable = true,
  placeholder,
  disabled = false,
  ariaLabel,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  withTime?: boolean;
  clearable?: boolean;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** Extra classes for the field, e.g. 16px text on phones for public pages (iOS zooms into smaller text). */
  className?: string;
}) {
  const reactId = useId();
  const fieldId = id ?? reactId;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  // What's being typed, kept apart so a half-finished "Sep 2" isn't thrown away.
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const selected = parseValue(value);
  const timePart =
    withTime && selected ? `${pad(selected.getHours())}:${pad(selected.getMinutes())}` : "";

  // Portalled to <body>, positioned from the field: inside a scrolling form an
  // absolutely-positioned panel would be clipped.
  const place = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const panelH = panelRef.current?.offsetHeight ?? 340;
    const below = rect.bottom + PANEL_MARGIN;
    const top =
      below + panelH > window.innerHeight - PANEL_MARGIN && rect.top - panelH - PANEL_MARGIN > 0
        ? rect.top - panelH - PANEL_MARGIN
        : below;
    const left = Math.min(
      Math.max(PANEL_MARGIN, rect.left),
      window.innerWidth - PANEL_W - PANEL_MARGIN
    );
    setPos({ top, left });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    // Capture, so Escape closes the calendar without also closing a dialog around it.
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  function commitTyped() {
    if (draft === null) return;
    const text = draft.trim();
    setDraft(null);
    if (!text) {
      setInvalid(false);
      if (clearable) onChange("");
      return;
    }
    const parsed = parseTyped(text);
    if (!parsed) {
      setInvalid(true); // keep the old value: a typo costs a retype, not the date
      return;
    }
    setInvalid(false);
    if (!withTime) return onChange(toDatePart(parsed.date));
    const base = parsed.hasTime ? parsed.date : (selected ?? new Date());
    onChange(`${toDatePart(parsed.date)}T${pad(base.getHours())}:${pad(base.getMinutes())}`);
  }

  function commitDate(date: Date) {
    setDraft(null);
    setInvalid(false);
    if (!withTime) {
      onChange(toDatePart(date));
      setOpen(false);
      return;
    }
    const now = new Date();
    onChange(
      `${toDatePart(date)}T${pad(selected ? selected.getHours() : now.getHours())}:${pad(selected ? selected.getMinutes() : now.getMinutes())}`
    );
  }

  return (
    <>
      <div className="relative">
        <div
          ref={triggerRef}
          className={cn(
            "admin-input flex items-center gap-2",
            className,
            invalid && "border-down/60",
            open && "border-accent/70",
            clearable && selected ? "pr-9" : "pr-3",
            disabled && "pointer-events-none opacity-60"
          )}
        >
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={open ? "Close calendar" : "Open calendar"}
            disabled={disabled}
            className="-my-1 -ml-1 shrink-0 rounded-md p-1 text-subtle transition-colors hover:bg-raised hover:text-fg"
          >
            <CalendarDays size={14} />
          </button>
          <input
            id={fieldId}
            type="text"
            autoComplete="off"
            aria-label={ariaLabel}
            disabled={disabled}
            value={draft ?? (selected ? formatShown(selected, withTime) : "")}
            placeholder={placeholder ?? (withTime ? "Sep 23, 2026, 7:30 PM" : "Sep 23, 2026")}
            onChange={(e) => {
              setDraft(e.target.value);
              if (invalid) setInvalid(false);
            }}
            onBlur={commitTyped}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitTyped();
                setOpen(false);
              } else if (e.key === "ArrowDown" && !open) {
                e.preventDefault();
                setOpen(true);
              }
            }}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-fg outline-none placeholder:text-subtle"
          />
        </div>
        {clearable && selected && !disabled ? (
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setInvalid(false);
              onChange("");
              setOpen(false);
            }}
            aria-label="Clear date"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-subtle transition-colors hover:bg-raised hover:text-fg"
          >
            <X size={13} />
          </button>
        ) : null}
        {invalid ? (
          <p role="alert" className="mt-1 text-xs text-down">
            Not a date we could read. Try {withTime ? "Sep 23, 2026, 7:30 PM" : "Sep 23, 2026"} or
            2026-09-23.
          </p>
        ) : null}
      </div>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Choose a date"
              style={{
                position: "fixed",
                top: pos?.top ?? -9999,
                left: pos?.left ?? -9999,
                width: PANEL_W,
                visibility: pos ? undefined : "hidden",
              }}
              className="z-[100] rounded-2xl border border-line-strong bg-panel p-4 shadow-xl"
            >
              <CalendarPanel
                selected={selected}
                onSelect={commitDate}
                footer={
                  <div className="flex items-center justify-between gap-2">
                    {withTime ? (
                      <label className="flex items-center gap-2 text-xs text-muted">
                        Time
                        <input
                          type="time"
                          value={timePart}
                          onChange={(e) => {
                            const [hh, mm] = e.target.value.split(":");
                            if (hh !== undefined && mm !== undefined)
                              onChange(`${toDatePart(selected ?? new Date())}T${hh}:${mm}`);
                          }}
                          className="admin-input w-auto px-2 py-1 font-mono text-xs"
                        />
                      </label>
                    ) : (
                      <p className="text-xs text-muted">
                        {selected
                          ? selected.toLocaleDateString("en-US", {
                              weekday: "long",
                              month: "long",
                              day: "numeric",
                            })
                          : "No date chosen"}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => commitDate(new Date())}
                      className="shrink-0 text-xs font-semibold text-accent-text hover:underline"
                    >
                      Today
                    </button>
                  </div>
                }
              />
            </div>,
            document.body
          )
        : null}
    </>
  );
}
