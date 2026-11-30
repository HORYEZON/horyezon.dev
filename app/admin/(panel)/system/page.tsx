/**
 * /admin/system — health: what's configured and working, which variables are
 * set (names only, never values), and the build that's running.
 */
import type { Metadata } from "next";
import { AdminPageHeader, StatePill } from "@/components/admin/AdminBits";
import { systemReport } from "@/lib/admin/system";

export const metadata: Metadata = { title: "System" };

export default async function SystemPage() {
  const { checks, variables, build } = await systemReport();
  const groups = Array.from(new Set(variables.map((v) => v.group)));

  return (
    <>
      <AdminPageHeader title="System" description="Checked live each time this page opens. Secrets are shown as set or not set, never their values." />

      <section aria-labelledby="checks">
        <h2 id="checks" className="mb-4 text-lg font-semibold">
          Services
        </h2>
        <ul className="divide-y rounded-2xl border">
          {checks.map((check) => (
            <li key={check.name} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-4">
              <StatePill state={check.state} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{check.name}</p>
                <p className="break-words text-sm text-muted">{check.detail}</p>
                {check.state !== "ok" && check.fix ? <p className="mt-1 font-mono text-xs text-subtle">→ {check.fix}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="build" className="mt-10">
        <h2 id="build" className="mb-4 text-lg font-semibold">
          Build
        </h2>
        <dl className="grid gap-px overflow-hidden rounded-2xl border bg-line sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Commit", build.commit ? build.commit.slice(0, 12) : "local"],
            ["Branch", build.branch ?? "—"],
            ["Environment", build.environment],
            ["Built", build.builtAt ? `${build.builtAt.slice(0, 16).replace("T", " ")} UTC` : "—"],
            ["Region", build.region ?? "—"],
            ["Node", build.node],
            ["Next.js", build.next],
            ["Prisma", build.prisma],
          ].map(([label, value]) => (
            <div key={label} className="bg-bg p-4">
              <dt className="kicker">{label}</dt>
              <dd className="mt-1.5 break-all font-mono text-sm">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="variables" className="mt-10">
        <h2 id="variables" className="mb-4 text-lg font-semibold">
          Environment variables
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <div key={group} className="rounded-2xl border p-4">
              <h3 className="kicker">{group}</h3>
              <ul className="mt-3 space-y-1.5">
                {variables
                  .filter((v) => v.group === group)
                  .map((v) => (
                    <li key={v.name} className="flex items-center justify-between gap-3 font-mono text-xs">
                      <span className="text-muted">{v.name}</span>
                      <span className={v.set ? "text-ok" : "text-subtle"}>{v.set ? "set" : "—"}</span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
