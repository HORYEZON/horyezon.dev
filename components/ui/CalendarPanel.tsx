/**
 * components/ui/CalendarPanel.tsx — the month grid behind every date field
 * (components/ui/DatePicker.tsx).
 *
 * Ported from kalamari.arts (house rule: dates use its AdminDatePicker /
 * CalendarPanel, here DatePicker / CalendarPanel, never the browser's native
 * picker, which looks different in every browser). Re-coloured for this
 * site's tokens.
 *
 * Presentational: it owns which month is on screen and nothing else. The
 * selected date and the footer come from whoever renders it.
 */
"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// How far the year menu reaches. The viewed year is folded in too, so a
// stored date outside the window is still in its own menu.
const YEARS_BACK = 60;
const YEARS_FORWARD = 10;

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function CalendarPanel({
  selected,
  onSelect,
  footer,
}: {
  selected: Date | null;
  onSelect: (date: Date) => void;
  footer?: ReactNode;
}) {
  const today = new Date();
  const [viewDate, setViewDate] = useState(() => new Date((selected ?? today).getFullYear(), (selected ?? today).getMonth(), 1));

  // Follow `selected` to its month when it changes (keyed on the month, so
  // paging away and back isn't undone on every render).
  const selectedKey = selected ? `${selected.getFullYear()}-${selected.getMonth()}` : null;
  useEffect(() => {
    if (selected) setViewDate(new Date(selected.getFullYear(), selected.getMonth(), 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  // A fixed 6 × 7 grid, so the panel's height never jumps between months.
  const cells: Array<{ date: Date; inMonth: boolean }> = [];
  for (let i = firstWeekday - 1; i >= 0; i--) cells.push({ date: new Date(year, month - 1, daysInPrevMonth - i), inMonth: false });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, month, d), inMonth: true });
  while (cells.length < 42) cells.push({ date: new Date(year, month + 1, cells.length - (firstWeekday + daysInMonth) + 1), inMonth: false });

  const firstYear = Math.min(today.getFullYear() - YEARS_BACK, year);
  const lastYear = Math.max(today.getFullYear() + YEARS_FORWARD, year);
  const years: number[] = [];
  for (let y = lastYear; y >= firstYear; y--) years.push(y);

  const jump =
    "cursor-pointer appearance-none rounded-md bg-transparent px-1.5 py-1 text-sm font-semibold text-fg hover:bg-raised focus:outline-none focus:ring-1 focus:ring-accent";
  const arrow = "flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-fg";

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-1">
        <button type="button" onClick={() => setViewDate(new Date(year, month - 1, 1))} className={arrow} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <div className="flex min-w-0 items-center justify-center gap-0.5">
          <select value={month} onChange={(e) => setViewDate(new Date(year, Number(e.target.value), 1))} aria-label="Month" className={jump}>
            {MONTHS.map((label, i) => (
              <option key={label} value={i} className="bg-panel">
                {label}
              </option>
            ))}
          </select>
          <select value={year} onChange={(e) => setViewDate(new Date(Number(e.target.value), month, 1))} aria-label="Year" className={jump}>
            {years.map((y) => (
              <option key={y} value={y} className="bg-panel">
                {y}
              </option>
            ))}
          </select>
        </div>
        <button type="button" onClick={() => setViewDate(new Date(year, month + 1, 1))} className={arrow} aria-label="Next month">
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7">
        {WEEKDAYS.map((label, i) => (
          <div key={i} className="flex h-7 items-center justify-center font-mono text-[10px] uppercase tracking-wider text-subtle">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map(({ date, inMonth }, i) => {
          const isToday = isSameDay(date, today);
          const isSelected = selected ? isSameDay(date, selected) : false;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(date)}
              className={cn(
                "mx-auto flex size-8 items-center justify-center rounded-full font-mono text-xs transition-colors",
                !inMonth && "text-subtle/60",
                inMonth && !isSelected && !isToday && "text-fg hover:bg-raised",
                isToday && !isSelected && "font-semibold text-accent-text ring-1 ring-accent/50",
                isSelected && "bg-accent font-semibold text-bg"
              )}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      {footer ? <div className="mt-3 border-t pt-3">{footer}</div> : null}
    </>
  );
}
