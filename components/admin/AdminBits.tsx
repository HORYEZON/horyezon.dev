/**
 * components/admin/AdminBits.tsx — small server-rendered pieces of admin pages.
 */
import Link from "next/link";

/** The heading every admin page starts with. */
export function AdminPageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

/** Shown while there's no database: what you see is the built-in content. */
export function ReadOnlyNotice() {
  return (
    <div className="mb-6 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
      <strong className="font-semibold">Read-only:</strong> the database isn&apos;t connected, so this is the built-in content the site
      shows. Connect Neon to edit it (<Link href="/admin/system" className="underline">Admin → System</Link>).
    </div>
  );
}

/** A coloured state pill: ok / off / error. */
export function StatePill({ state }: { state: "ok" | "off" | "error" }) {
  const styles = {
    ok: "border-ok/40 text-ok",
    off: "text-subtle",
    error: "border-down/50 text-down",
  } as const;
  const labels = { ok: "OK", off: "Off", error: "Error" } as const;
  return <span className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase ${styles[state]}`}>{labels[state]}</span>;
}
