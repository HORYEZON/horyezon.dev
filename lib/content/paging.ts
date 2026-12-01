/**
 * lib/content/paging.ts — pages and date ranges for long lists: /log, each
 * product's release notes, and Admin → Ship log.
 *
 * The public pages keep the state in the address (?page=2&per=20&from=…&to=…),
 * so every page is a real link: shareable, crawlable, and Back works. The
 * admin list keeps the same state in the component. Both read it through
 * here, so a bad or hand-edited value (page=-3, per=1000, from=yesterday)
 * falls back to something sensible instead of an error.
 *
 * Dates are calendar days ("2026-11-29"), compared as text against the day a
 * release shipped: the ship log stores days, not times.
 */

/** How many to a page: the choices the owner picked. */
export const PAGE_SIZES = [5, 10, 20] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 10;

export type ListQuery = { page: number; per: PageSize; from: string | null; to: string | null };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** "2026-11-29" if it's a real day, else null ("2026-02-30" isn't). */
export function validDay(value: string | null | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** A page size from the address or a saved choice; anything else is the default. */
export function pageSize(value: unknown): PageSize {
  return PAGE_SIZES.find((size) => String(size) === String(value)) ?? DEFAULT_PAGE_SIZE;
}

/** The list state from a page's search params. A From after a To is swapped. */
export function readListQuery(params: SearchParams): ListQuery {
  const number = Number.parseInt(first(params.page) ?? "", 10);
  let from = validDay(first(params.from));
  let to = validDay(first(params.to));
  if (from && to && from > to) [from, to] = [to, from];
  return {
    page: Number.isFinite(number) && number > 0 ? number : 1,
    per: pageSize(first(params.per)),
    from,
    to,
  };
}

/** True when the ISO date (or day) falls inside [from, to], both ends included. */
export function inDateRange(date: string, from: string | null, to: string | null): boolean {
  const day = date.slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
}

export type Page<T> = {
  items: T[];
  /** The page shown (clamped into range), and how many there are (at least 1). */
  page: number;
  pages: number;
  total: number;
  /** 1-based positions of the first and last item shown; 0 and 0 when empty. */
  first: number;
  last: number;
};

export function paginate<T>(items: T[], page: number, per: number): Page<T> {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / per));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (current - 1) * per;
  return {
    items: items.slice(start, start + per),
    page: current,
    pages,
    total,
    first: total ? start + 1 : 0,
    last: Math.min(start + per, total),
  };
}

/** The page numbers to offer: the ends, and the current page with a neighbour each side ("gap" between). */
export function pageWindow(page: number, pages: number): Array<number | "gap"> {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(n - sorted[i - 1] === 2 ? n - 1 : "gap");
    out.push(n);
  });
  return out;
}

/**
 * A list's address with some of its state changed. `null` (or the default,
 * for page and per) leaves a key out, so the plain address stays plain.
 */
export function listHref(
  path: string,
  current: Record<string, string | number | null | undefined>,
  changes: Record<string, string | number | null | undefined> = {}
): string {
  const merged = { ...current, ...changes };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === null || value === undefined || value === "") continue;
    if (key === "page" && Number(value) === 1) continue;
    if (key === "per" && Number(value) === DEFAULT_PAGE_SIZE) continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** "Nov 29, 2026" from "2026-11-29", for the "between … and …" lines. */
export function formatDayParam(day: string): string {
  return new Date(`${day}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
