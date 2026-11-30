/**
 * components/admin/AdminSelect.tsx — every dropdown in the admin.
 *
 * Ported from kalamari.arts (house rule: no bare <select> with the browser's
 * arrow). A native <select> paints its arrow hard against the right border;
 * this draws its own chevron with room on both sides: `pr-9` on the field,
 * the icon at `right-3`.
 */
"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function AdminSelect({
  icon,
  wrapperClassName,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  /** A leading glyph; the text shifts over to make room. */
  icon?: ReactNode;
  /** Classes for the wrapper (width and flex behaviour live here). */
  wrapperClassName?: string;
}) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      {icon ? (
        <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center text-subtle">{icon}</span>
      ) : null}
      <select {...props} className={cn("admin-input cursor-pointer appearance-none pr-9", icon ? "pl-8" : "pl-3", className)}>
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
    </div>
  );
}
