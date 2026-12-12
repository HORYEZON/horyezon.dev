/**
 * app/admin/(panel)/security/sign-ins/page.tsx — Admin → Security → Sign-in
 * history, the full list (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md): every
 * attempt, 20 a page, filtered to all, the ones that got in, or the ones
 * that didn't. Read on the server; the address keeps the filter and the page.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminBits";
import { SignInList } from "@/components/admin/SignInList";
import { features } from "@/lib/env";
import { pagedSignIns, SIGN_INS_PER_PAGE, type SignInFilter } from "@/lib/login-history/server";
import { isMissingTable } from "@/lib/security/admin-security";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign-in history" };
export const dynamic = "force-dynamic";

const FILTERS: { id: SignInFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "succeeded", label: "Signed in" },
  { id: "failed", label: "Failed" },
];

const href = (filter: SignInFilter, page = 1) => {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/admin/security/sign-ins${query ? `?${query}` : ""}`;
};

export default async function SignInHistoryPage({ searchParams }: { searchParams: Promise<{ page?: string; filter?: string }> }) {
  const params = await searchParams;
  const filter = FILTERS.some((f) => f.id === params.filter) ? (params.filter as SignInFilter) : "all";
  const empty = { rows: [], total: 0, totalPages: 1, page: 1 };
  // No LoginEvent table until `yarn db:push`: an empty list, not an error page.
  const result = features.database
    ? await pagedSignIns(Number(params.page) || 1, filter).catch((error) => {
        if (isMissingTable(error)) return empty;
        throw error;
      })
    : empty;
  const first = result.total === 0 ? 0 : (result.page - 1) * SIGN_INS_PER_PAGE + 1;
  const last = Math.min(result.total, result.page * SIGN_INS_PER_PAGE);
  const pager = "rounded-lg border px-3 py-1.5 text-xs hover:bg-raised";

  return (
    <>
      <AdminPageHeader
        title="Sign-in history"
        description="Every sign-in to this admin and every failed try, with the place and the device. Kept for 180 days; times are PH time."
      />
      <section className="space-y-4 rounded-2xl border bg-panel/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
            {FILTERS.map((option) => (
              <Link
                key={option.id}
                href={href(option.id)}
                aria-current={filter === option.id ? "page" : undefined}
                className={cn("rounded-lg border px-3 py-1.5 text-sm", filter === option.id ? "bg-fg text-bg" : "hover:bg-raised")}
              >
                {option.label}
              </Link>
            ))}
          </div>
          <Link href="/admin/security" className="text-xs text-accent-text hover:underline">
            ← Security
          </Link>
        </div>
        <SignInList rows={result.rows} emptyText={filter === "failed" ? "No failed sign-ins in the last 180 days." : "No sign-ins recorded yet."} />
        {result.total > 0 && (
          <nav className="flex flex-wrap items-center justify-between gap-2 border-t pt-4" aria-label="Pages">
            <span className="text-xs text-subtle">
              {first}–{last} of {result.total}
            </span>
            <span className="flex gap-2">
              {result.page > 1 ? (
                <Link href={href(filter, result.page - 1)} className={pager}>
                  ← Prev
                </Link>
              ) : null}
              {result.page < result.totalPages ? (
                <Link href={href(filter, result.page + 1)} className={pager}>
                  Next →
                </Link>
              ) : null}
            </span>
          </nav>
        )}
      </section>
    </>
  );
}
