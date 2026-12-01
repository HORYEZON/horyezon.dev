/**
 * components/ui/Pagination.tsx — "Showing 11–20 of 199", the page numbers,
 * Newer / Older, and how many to a page (5 · 10 · 20).
 *
 * One look for every long list. On the public pages each control is a link
 * (`href`), so paging works without JavaScript and every page has an
 * address; in the admin it's a button (`onChange`), since the list is
 * already in the browser. No hooks, so it renders on the server or the client.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PAGE_SIZES, pageWindow } from "@/lib/content/paging";
import { cn } from "@/lib/utils";

type Change = { page?: number; per?: number };

type PaginationProps = {
  page: number;
  pages: number;
  total: number;
  first: number;
  last: number;
  per: number;
  /** What's being counted: ["release", "releases"]. */
  noun: [singular: string, plural: string];
  /** Links: the address for a change of page or size… */
  href?: (change: Change) => string;
  /** …or buttons. */
  onChange?: (change: Change) => void;
  className?: string;
};

const control =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border px-2 font-mono text-xs transition-colors hover:border-line-strong hover:text-fg";
const current = "border-fg bg-fg text-bg hover:text-bg";
const idle = "text-muted";
const off = "pointer-events-none";

export function Pagination({
  page,
  pages,
  total,
  first,
  last,
  per,
  noun,
  href,
  onChange,
  className,
}: PaginationProps) {
  /** One control: a link, a button, or (disabled) plain text. */
  const item = (
    change: Change,
    children: React.ReactNode,
    {
      label,
      isCurrent = false,
      currentKind = "page",
      disabled = false,
      rel,
    }: {
      label?: string;
      isCurrent?: boolean;
      currentKind?: "page" | "true";
      disabled?: boolean;
      rel?: string;
    } = {}
  ) => {
    const classes = cn(control, isCurrent ? current : idle, disabled && off);
    const aria = { "aria-label": label, "aria-current": isCurrent ? currentKind : undefined };
    // Nothing to go to (Newer on the first page): its space is kept so the
    // row doesn't jump, but it isn't drawn or read out.
    if (disabled) {
      return (
        <span className={cn(classes, "invisible")} aria-hidden="true">
          {children}
        </span>
      );
    }
    if (href) {
      return (
        <Link href={href(change)} className={classes} rel={rel} scroll={false} {...aria}>
          {children}
        </Link>
      );
    }
    return (
      <button type="button" className={classes} onClick={() => onChange?.(change)} {...aria}>
        {children}
      </button>
    );
  };

  return (
    <nav
      aria-label={`${noun[1][0].toUpperCase()}${noun[1].slice(1)}: pages`}
      className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-3", className)}
    >
      <p className="font-mono text-xs text-subtle" aria-live="polite">
        {total === 0
          ? `No ${noun[1]}`
          : `Showing ${first}–${last} of ${total} ${total === 1 ? noun[0] : noun[1]}`}
      </p>

      {pages > 1 ? (
        <ul className="flex flex-wrap items-center gap-1">
          <li>
            {item(
              { page: page - 1 },
              <>
                <ChevronLeft size={13} aria-hidden="true" /> Newer
              </>,
              { label: "Newer: previous page", disabled: page <= 1, rel: "prev" }
            )}
          </li>
          {pageWindow(page, pages).map((n, i) =>
            n === "gap" ? (
              <li
                key={`gap-${i}`}
                className="px-1 font-mono text-xs text-subtle"
                aria-hidden="true"
              >
                …
              </li>
            ) : (
              <li key={n}>{item({ page: n }, n, { label: `Page ${n}`, isCurrent: n === page })}</li>
            )
          )}
          <li>
            {item(
              { page: page + 1 },
              <>
                Older <ChevronRight size={13} aria-hidden="true" />
              </>,
              { label: "Older: next page", disabled: page >= pages, rel: "next" }
            )}
          </li>
        </ul>
      ) : null}

      <div
        role="group"
        aria-label={`${noun[1][0].toUpperCase()}${noun[1].slice(1)} per page`}
        className="flex items-center gap-1"
      >
        <span className="mr-1 font-mono text-xs text-subtle">Per page</span>
        {PAGE_SIZES.map((size) => (
          <span key={size}>
            {item({ per: size, page: 1 }, size, {
              label: `${size} per page`,
              isCurrent: size === per,
              currentKind: "true",
            })}
          </span>
        ))}
      </div>
    </nav>
  );
}
