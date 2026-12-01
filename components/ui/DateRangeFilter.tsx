/**
 * components/ui/DateRangeFilter.tsx — From and To, each the site's own date
 * picker (components/ui/DatePicker.tsx), plus Clear.
 *
 * Presentational: it reports the new range and the page decides what to do
 * with it. The public lists put it in the address (ListDateFilter); the admin
 * list filters what it already has.
 */
"use client";

import { X } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { DatePicker } from "./DatePicker";

type DateRangeFilterProps = {
  from: string | null;
  to: string | null;
  onChange: (range: { from: string | null; to: string | null }) => void;
  /** Extra classes for both fields (public pages pass 16px text for phones). */
  fieldClassName?: string;
  className?: string;
};

export function DateRangeFilter({
  from,
  to,
  onChange,
  fieldClassName,
  className,
}: DateRangeFilterProps) {
  const id = useId();
  return (
    <div
      role="group"
      aria-label="Date range"
      className={cn("flex flex-wrap items-end gap-3", className)}
    >
      <div className="w-44">
        <label
          htmlFor={`${id}-from`}
          className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-subtle"
        >
          From
        </label>
        <DatePicker
          id={`${id}-from`}
          value={from ?? ""}
          onChange={(value) => onChange({ from: value || null, to })}
          placeholder="Any day"
          className={fieldClassName}
        />
      </div>
      <div className="w-44">
        <label
          htmlFor={`${id}-to`}
          className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-subtle"
        >
          To
        </label>
        <DatePicker
          id={`${id}-to`}
          value={to ?? ""}
          onChange={(value) => onChange({ from, to: value || null })}
          placeholder="Any day"
          className={fieldClassName}
        />
      </div>
      {from || to ? (
        <button
          type="button"
          onClick={() => onChange({ from: null, to: null })}
          className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg"
        >
          <X size={13} aria-hidden="true" /> Clear dates
        </button>
      ) : null}
    </div>
  );
}
