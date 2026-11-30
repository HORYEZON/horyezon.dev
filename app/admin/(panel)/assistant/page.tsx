/**
 * /admin/assistant — Ask Ryan, the site's AI assistant.
 *
 * Top to bottom: whether it's connected and showing, its settings (the
 * "assistant" section of the site settings), the last 14 days of use, and
 * recent conversations (when they're kept).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, ReadOnlyNotice, StatePill } from "@/components/admin/AdminBits";
import { AssistantForm } from "@/components/admin/AssistantForm";
import { assistantOverview } from "@/lib/admin/assistant";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Ask Ryan" };

const manilaTime = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });
const count = (n: number) => n.toLocaleString("en-US");

export default async function AssistantPage() {
  const [{ settings, source }, overview] = await Promise.all([readSettings(), assistantOverview()]);
  const assistant = settings.assistant;
  const today = overview.usage[0];
  const showing = settings.features.assistant && assistant.mode !== "off";
  const kept = source === "database" && assistant.saveTranscripts;

  return (
    <>
      <AdminPageHeader
        title="Ask Ryan"
        description="The assistant on every page. It answers from the site's own content (projects, ship log, services, About), redacts emails and phone numbers, and stays on the topic of your work."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}

      <section aria-labelledby="connection" className="mb-8">
        <h2 id="connection" className="sr-only">
          Connection
        </h2>
        <ul className="divide-y rounded-2xl border">
          <li className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-4">
            <StatePill state={overview.connected ? "ok" : "off"} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">AI provider</p>
              <p className="text-sm text-muted">
                {overview.connected
                  ? overview.providers
                      .map((p) => (p.fallback ? `${p.label} as the fallback (${p.model})` : `${p.label} with ${assistant.model}`))
                      .join(", then ")
                  : "No key yet, so it answers with the saved answers only."}
              </p>
              {!overview.connected ? (
                <p className="mt-1 font-mono text-xs text-subtle">→ Set AI_API_KEY (or GROQ_API_KEY) in Vercel and redeploy. A free Groq key works.</p>
              ) : null}
            </div>
          </li>
          <li className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-4">
            <StatePill state={showing ? "ok" : "off"} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">On the site</p>
              <p className="text-sm text-muted">
                {!settings.features.assistant ? (
                  <>
                    Hidden: switched off under <Link href="/admin/settings" className="underline">Settings → Features</Link>.
                  </>
                ) : assistant.mode === "off" ? (
                  "Hidden: the mode below is Off."
                ) : (
                  `Showing, ${assistant.mode === "ai" && overview.connected ? "answering typed questions" : "with the saved answers only"}.`
                )}
              </p>
            </div>
          </li>
          <li className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-4">
            <StatePill state={today.answers >= assistant.dailyCap && assistant.dailyCap > 0 ? "error" : "ok"} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Today (Manila)</p>
              <p className="text-sm text-muted">
                {count(today.answers)} of {count(assistant.dailyCap)} typed answers used
                {today.capped ? `, ${count(today.capped)} turned away at the cap` : ""}
                {today.failures ? `, ${count(today.failures)} provider failures` : ""}.
              </p>
            </div>
          </li>
        </ul>
      </section>

      <AssistantForm initial={assistant} readOnly={source === "built-in"} connected={overview.connected} />

      <section aria-labelledby="usage" className="mt-4">
        <h2 id="usage" className="mb-1 text-lg font-semibold">
          The last 14 days
        </h2>
        <p className="mb-4 text-sm text-muted">
          {source === "database" ? "Manila days, newest first." : "Without the database this is counted in memory and starts over when the server restarts."}
        </p>
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="border-b text-left">
              <tr className="font-mono text-[11px] uppercase tracking-wider text-subtle">
                <th scope="col" className="px-4 py-2.5 font-medium">Day</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Answers</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">At the cap</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Failures</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Tokens in</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Tokens out</th>
              </tr>
            </thead>
            <tbody className="divide-y font-mono text-xs">
              {overview.usage.map((day) => (
                <tr key={day.day} className={day.answers || day.capped || day.failures ? "" : "text-subtle"}>
                  <th scope="row" className="px-4 py-2 text-left font-normal">{day.day}</th>
                  <td className="px-4 py-2 text-right">{count(day.answers)}</td>
                  <td className="px-4 py-2 text-right">{count(day.capped)}</td>
                  <td className={day.failures ? "px-4 py-2 text-right text-down" : "px-4 py-2 text-right"}>{count(day.failures)}</td>
                  <td className="px-4 py-2 text-right">{count(day.promptTokens)}</td>
                  <td className="px-4 py-2 text-right">{count(day.completionTokens)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="conversations" className="mt-10 pb-24">
        <h2 id="conversations" className="mb-1 text-lg font-semibold">
          Recent conversations
        </h2>
        <p className="mb-4 text-sm text-muted">
          {source !== "database"
            ? "Kept only once the database is connected."
            : !assistant.saveTranscripts
              ? "Not being kept: turn on “Keep conversations” above. Earlier ones stay until they're older than the retention."
              : `Typed questions and their answers, kept ${assistant.retentionDays} day${assistant.retentionDays === 1 ? "" : "s"} with emails and phone numbers removed. Saved answers that were tapped aren't recorded.`}
        </p>
        {overview.conversations.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-5 py-8 text-center text-sm text-subtle">{kept ? "No conversations yet." : "Nothing kept."}</p>
        ) : (
          <ul className="space-y-2">
            {overview.conversations.map((conversation) => {
              const questions = conversation.messages.filter((m) => m.role === "user");
              return (
                <li key={conversation.id}>
                  <details className="group rounded-xl border">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                      <span className="min-w-0 flex-1 truncate font-medium">{questions[0]?.content ?? "(empty)"}</span>
                      <span className="font-mono text-xs text-subtle">
                        {questions.length} question{questions.length === 1 ? "" : "s"}
                        {conversation.pagePath ? ` · ${conversation.pagePath}` : ""} · {manilaTime.format(new Date(conversation.createdAt))}
                      </span>
                    </summary>
                    <ol className="space-y-3 border-t px-4 py-4 text-sm">
                      {conversation.messages.map((message, i) => (
                        <li key={i} className={message.role === "user" ? "font-medium" : "whitespace-pre-wrap text-muted"}>
                          <span className="mr-2 font-mono text-[11px] uppercase text-subtle">{message.role === "user" ? "Q" : "A"}</span>
                          {message.content}
                        </li>
                      ))}
                    </ol>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
