/**
 * components/admin/ResourceTable.tsx — the list page for any resource.
 *
 * Search, a Published switch per row, ↑ ↓ to reorder (sortable resources),
 * edit and delete (to the Trash). Every change is saved at once and shown
 * on the site at once; the list updates optimistically and rolls back if the
 * server says no.
 *
 * Long lists (a resource with `paging`, like the ship log) also get a From–To
 * date filter and pages of 5, 10 or 20, the same controls as the public
 * lists. The size chosen is remembered in this browser.
 */
"use client";

import { ArrowDown, ArrowUp, ExternalLink, Pencil, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DateRangeFilter } from "@/components/ui/DateRangeFilter";
import { Pagination } from "@/components/ui/Pagination";
import { adminApi } from "@/lib/admin/client";
import { getResource, rowTitle, type Field } from "@/lib/admin/resources";
import {
  DEFAULT_PAGE_SIZE,
  inDateRange,
  pageSize,
  paginate,
  type PageSize,
} from "@/lib/content/paging";
import { cn, formatDay } from "@/lib/utils";
import { AdminConfirmModal } from "./AdminConfirmModal";
import { toast } from "./toast";

type Row = Record<string, unknown> & { id: string };

function cell(field: Field | undefined, key: string, value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "")
    return <span className="text-subtle">—</span>;
  if (field?.type === "boolean" || typeof value === "boolean")
    return value ? "Yes" : <span className="text-subtle">—</span>;
  if (field?.type === "select")
    return field.options?.find((option) => option.value === value)?.label ?? String(value);
  if (field?.type === "date" || key.endsWith("At"))
    return <span className="font-mono text-xs">{formatDay(String(value))}</span>;
  if (field?.type === "project" || field?.type === "icon")
    return <span className="font-mono text-xs">{String(value)}</span>;
  const text = String(value);
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}

export function ResourceTable({
  resourceKey,
  initialRows,
  readOnly,
}: {
  resourceKey: string;
  initialRows: Row[];
  readOnly: boolean;
}) {
  const resource = getResource(resourceKey)!;
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState("");
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fields = new Map(resource.fields.map((field) => [field.name, field]));
  const [titleKey, ...otherKeys] = resource.columns;
  const paging = resource.paging;
  const [range, setRange] = useState<{ from: string | null; to: string | null }>({
    from: null,
    to: null,
  });
  const [page, setPage] = useState(1);
  const [per, setPer] = useState<PageSize>(DEFAULT_PAGE_SIZE);
  const perKey = `hz-admin-per:${resource.key}`;

  // The page size this browser picked last time (read after mount: no hydration mismatch).
  useEffect(() => {
    if (!paging) return;
    try {
      setPer(pageSize(localStorage.getItem(perKey)));
    } catch {
      // Storage blocked: the default it is.
    }
  }, [paging, perKey]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (row) =>
        (!q ||
          resource.search.some((key) =>
            String(row[key] ?? "")
              .toLowerCase()
              .includes(q)
          )) &&
        (!paging || inDateRange(String(row[paging.dateField] ?? ""), range.from, range.to))
    );
  }, [rows, query, resource.search, paging, range]);

  const view = paginate(shown, paging ? page : 1, paging ? per : Math.max(1, shown.length));
  const visible = paging ? view.items : shown;

  async function togglePublished(row: Row) {
    const next = !row.published;
    setRows((current) => current.map((r) => (r.id === row.id ? { ...r, published: next } : r)));
    try {
      await adminApi(`/api/admin/${resource.key}/${row.id}`, {
        method: "PATCH",
        body: { published: next },
      });
      toast.success(next ? "Published." : "Now a draft (hidden from the site).");
    } catch (error) {
      setRows((current) => current.map((r) => (r.id === row.id ? { ...r, published: !next } : r)));
      toast.error(error instanceof Error ? error.message : "Couldn't change it.");
    }
  }

  async function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const previous = rows;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    setRows(next);
    try {
      await adminApi(`/api/admin/${resource.key}/reorder`, {
        method: "POST",
        body: { ids: next.map((row) => row.id) },
      });
    } catch (error) {
      setRows(previous);
      toast.error(error instanceof Error ? error.message : "Couldn't reorder.");
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await adminApi(`/api/admin/${resource.key}/${toDelete.id}`, { method: "DELETE" });
      setRows((current) => current.filter((row) => row.id !== toDelete.id));
      toast.success("Moved to the Trash.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete.");
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  const canReorder = resource.sortable && !readOnly && !query;
  const iconButton =
    "inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg disabled:opacity-30";

  return (
    <div>
      <div className={cn("mb-4", paging && "flex flex-wrap items-end justify-between gap-4")}>
        <div className="relative w-full max-w-sm">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={`Search ${resource.label.toLowerCase()}…`}
            aria-label={`Search ${resource.label.toLowerCase()}`}
            className="admin-input pl-9 [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
        {paging ? (
          <DateRangeFilter
            from={range.from}
            to={range.to}
            onChange={(next) => {
              setRange(next);
              setPage(1);
            }}
          />
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b bg-panel/60 font-mono text-[11px] uppercase tracking-wider text-subtle">
            <tr>
              <th scope="col" className="px-4 py-3 font-normal">
                {fields.get(titleKey)?.label ?? titleKey}
              </th>
              {otherKeys.map((key) => (
                <th key={key} scope="col" className="px-4 py-3 font-normal">
                  {fields.get(key)?.label ?? (key === "createdAt" ? "Received" : key)}
                </th>
              ))}
              {resource.publishable ? (
                <th scope="col" className="px-4 py-3 font-normal">
                  Published
                </th>
              ) : null}
              <th scope="col" className="px-4 py-3 text-right font-normal">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={otherKeys.length + 3} className="px-4 py-12 text-center text-subtle">
                  {query || range.from || range.to
                    ? "Nothing matches."
                    : `No ${resource.label.toLowerCase()} yet.`}
                </td>
              </tr>
            ) : null}
            {visible.map((row) => {
              const index = rows.indexOf(row);
              const href = resource.publicHref?.(row);
              return (
                <tr key={row.id} className="transition-colors hover:bg-panel/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/${resource.key}/${row.id}`}
                      className="font-medium text-fg hover:underline"
                    >
                      {rowTitle(resource, row)}
                    </Link>
                    {resource.publishable && !row.published ? (
                      <span className="ml-2 rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase text-subtle">
                        Draft
                      </span>
                    ) : null}
                  </td>
                  {otherKeys.map((key) => (
                    <td key={key} className="px-4 py-3 text-muted">
                      {cell(fields.get(key), key, row[key])}
                    </td>
                  ))}
                  {resource.publishable ? (
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(row.published)}
                        aria-label={`Published: ${rowTitle(resource, row)}`}
                        disabled={readOnly}
                        onClick={() => togglePublished(row)}
                        className={cn(
                          "relative inline-flex h-5 w-9 items-center rounded-full border transition-colors disabled:opacity-50",
                          row.published ? "border-accent bg-accent" : "bg-raised"
                        )}
                      >
                        <span
                          className={cn(
                            "inline-block size-3.5 rounded-full shadow transition-transform",
                            row.published ? "translate-x-[18px] bg-bg" : "translate-x-0.5 bg-fg"
                          )}
                        />
                      </button>
                    </td>
                  ) : null}
                  <td className="px-2 py-2">
                    <div className="flex items-center justify-end gap-0.5">
                      {canReorder ? (
                        <>
                          <button
                            type="button"
                            className={iconButton}
                            onClick={() => move(index, -1)}
                            disabled={index === 0}
                            aria-label={`Move ${rowTitle(resource, row)} up`}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            className={iconButton}
                            onClick={() => move(index, 1)}
                            disabled={index === rows.length - 1}
                            aria-label={`Move ${rowTitle(resource, row)} down`}
                          >
                            <ArrowDown size={15} />
                          </button>
                        </>
                      ) : null}
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={iconButton}
                          aria-label={`View ${rowTitle(resource, row)} on the site`}
                        >
                          <ExternalLink size={15} />
                        </a>
                      ) : null}
                      <Link
                        href={`/admin/${resource.key}/${row.id}`}
                        className={iconButton}
                        aria-label={`Edit ${rowTitle(resource, row)}`}
                      >
                        <Pencil size={15} />
                      </Link>
                      {!readOnly ? (
                        <button
                          type="button"
                          className={cn(iconButton, "hover:text-down")}
                          onClick={() => setToDelete(row)}
                          aria-label={`Delete ${rowTitle(resource, row)}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {resource.sortable && query ? (
        <p className="mt-3 text-xs text-subtle">Clear the search to reorder.</p>
      ) : null}
      {paging ? (
        <Pagination
          {...view}
          per={per}
          noun={paging.noun}
          onChange={(change) => {
            if (change.per) {
              setPer(pageSize(change.per));
              try {
                localStorage.setItem(perKey, String(change.per));
              } catch {
                // Not remembered; it still applies now.
              }
            }
            setPage(change.page ?? 1);
          }}
          className="mt-4"
        />
      ) : null}

      <AdminConfirmModal
        open={toDelete !== null}
        title={`Move “${toDelete ? rowTitle(resource, toDelete) : ""}” to the Trash?`}
        description="It leaves the site at once. You can restore it from the Trash."
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
