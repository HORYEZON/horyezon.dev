/**
 * /admin — the dashboard: what's set up, what's there, and what's new.
 */
import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { AdminPageHeader, StatePill } from "@/components/admin/AdminBits";
import { VisitorCountForm } from "@/components/admin/VisitorCountForm";
import { ButtonLink } from "@/components/ui/Button";
import { countRows, listRows } from "@/lib/admin/data";
import { getResource } from "@/lib/admin/resources";
import { readSettings } from "@/lib/admin/settings";
import { healthChecks } from "@/lib/admin/system";
import { features } from "@/lib/env";
import { formatDay } from "@/lib/utils";
import { readVisitors } from "@/lib/visitors";

export default async function DashboardPage() {
  const projects = getResource("projects")!;
  const shipLog = getResource("ship-log")!;
  const experience = getResource("experience")!;
  const messages = getResource("messages")!;

  const [checks, liveProjects, allProjects, releases, draftExperience, newMessages, inbox, visitors, { settings }] = await Promise.all([
    healthChecks(),
    countRows(projects, { published: true }),
    countRows(projects),
    countRows(shipLog),
    countRows(experience, { published: false }),
    features.database ? countRows(messages, { status: "NEW" }) : Promise.resolve(0),
    features.database ? listRows(messages).then(({ rows }) => rows.slice(0, 5)) : Promise.resolve([]),
    readVisitors(),
    readSettings(),
  ]);
  const needsSetup = checks.filter((check) => check.state !== "ok").length;

  const stats = [
    { label: "Projects on the site", value: liveProjects, hint: `${allProjects - liveProjects} draft${allProjects - liveProjects === 1 ? "" : "s"}`, href: "/admin/projects" },
    { label: "Releases in the ship log", value: releases, hint: "Add one when you ship", href: "/admin/ship-log" },
    { label: "Experience drafts", value: draftExperience, hint: "Placeholders waiting for you", href: "/admin/experience" },
    { label: "New messages", value: newMessages, hint: features.database ? "From the contact form" : "Needs the database", href: "/admin/messages" },
  ];

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Everything on horyezon.dev, and what's left to set up."
        actions={
          <>
            <ButtonLink href="/admin/ship-log/new" variant="secondary" size="sm">
              <Plus size={14} /> Release
            </ButtonLink>
            <ButtonLink href="/admin/projects/new" size="sm">
              <Plus size={14} /> Project
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="rounded-2xl border bg-panel/40 p-5 transition-colors hover:border-line-strong">
            <p className="text-3xl font-semibold tracking-tight">{stat.value}</p>
            <p className="mt-1 text-sm text-fg">{stat.label}</p>
            <p className="mt-0.5 text-xs text-subtle">{stat.hint}</p>
          </Link>
        ))}
      </div>

      <section aria-labelledby="visitors" className="mt-10">
        <h2 id="visitors" className="mb-4 text-lg font-semibold">
          Visitor count
        </h2>
        <VisitorCountForm initial={visitors} shown={settings.features.visitorCount} readOnly={!features.database} />
      </section>

      <section aria-labelledby="setup" className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 id="setup" className="text-lg font-semibold">
            Setup
          </h2>
          <span className="font-mono text-xs text-subtle">{needsSetup === 0 ? "all set" : `${needsSetup} to go`}</span>
        </div>
        <ul className="divide-y rounded-2xl border">
          {checks.map((check) => (
            <li key={check.name} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-4">
              <StatePill state={check.state} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{check.name}</p>
                <p className="text-sm text-muted">{check.detail}</p>
                {check.state !== "ok" && check.fix ? <p className="mt-1 font-mono text-xs text-subtle">→ {check.fix}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="latest" className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 id="latest" className="text-lg font-semibold">
            Latest messages
          </h2>
          <Link href="/admin/messages" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
            Inbox <ArrowRight size={14} />
          </Link>
        </div>
        {inbox.length === 0 ? (
          <p className="rounded-2xl border px-5 py-8 text-center text-sm text-subtle">
            {features.database ? "No messages yet." : "Messages arrive once the database is connected."}
          </p>
        ) : (
          <ul className="divide-y rounded-2xl border">
            {inbox.map((message) => (
              <li key={message.id}>
                <Link href={`/admin/messages?open=${message.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-panel/50">
                  {message.status === "NEW" ? <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="New" /> : <span className="size-2 shrink-0" />}
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <span className="font-medium">{String(message.name)}</span>
                    <span className="text-muted"> · {String(message.body).slice(0, 80)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-subtle">{formatDay(String(message.createdAt))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
