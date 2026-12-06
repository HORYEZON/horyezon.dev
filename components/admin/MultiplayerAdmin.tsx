/**
 * components/admin/MultiplayerAdmin.tsx — Admin → Multiplayer: the Museum
 * Room's live visitors, their chat, and the words it hides.
 *
 * Ported from kalamari.arts (admin/multiplayer: OverviewTab, SettingsTab,
 * ServerSetupCard), folded into one page in this admin's look:
 *
 *   1. Right now: who is in the room and the last chat lines, read from the
 *      live server every 15 seconds while the tab is in view, pausing 10
 *      minutes after the last click (each read is a call to the server, and a
 *      tab left open overnight shouldn't spend its free daily allowance).
 *      Before the server exists: the steps that set it up.
 *   2. Settings, saved with one Save (PATCH /api/admin/multiplayer), which
 *      also pushes them to the live server so they apply at once.
 *
 * Reports from visitors land in Messages (lib/museum/live/reports.ts).
 */
"use client";

import { Eraser, Eye, EyeOff, Loader2, MessageCircle, Power, RefreshCw, RotateCcw, Save, Server, UserX, Users, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import { LIVE_CAP_MAX, LIVE_CAP_MIN, type LiveConfig } from "@/lib/museum/live/config";
import { buildWordFilter, censorText } from "@/lib/museum/live/filter";
import { cn } from "@/lib/utils";
import { AdminConfirmModal } from "./AdminConfirmModal";
import { AdminSelect } from "./AdminSelect";
import { Switch } from "./FieldInput";
import { toast } from "./toast";
import { WordListField } from "./WordListField";

const SLOW_CHOICES = [1, 2, 3, 5, 10, 15, 30];
const REFRESH_MS = 15000;
const AUTO_REFRESH_FOR_MS = 10 * 60 * 1000;

type Visitor = { id: string; name: string; room: number; roomName?: string; since: number; tag: string };
type Line = { mid: string; id: string; name: string; text: string; at: number };
type StatusResponse = {
  serverReady: boolean;
  reachable: boolean;
  error?: string;
  status: { enabled: boolean; count: number; visitors: Visitor[]; chat: Line[]; kicked: number } | null;
};
type Confirm = { kind: "kick"; id: string; name: string } | { kind: "kickAll" } | { kind: "clearChat" } | { kind: "clearBans" } | null;

function timeAgo(ms: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

// ─── 1. Right now ─────────────────────────────────────────────────────────────

const SETUP_STEPS = [
  {
    title: "Deploy the live server to Cloudflare",
    body: "From the horyezon.dev folder: cd workers/horyezon-live, npm install, npx wrangler login (the Cloudflare account that has R2), then npx wrangler deploy. It prints the server's address, like https://horyezon-live.<your-name>.workers.dev.",
  },
  { title: "Give it this site's secret", body: "Make a long random password (openssl rand -hex 32) and run npx wrangler secret put SECRET_HORYEZON, pasting it in when asked." },
  {
    title: "Tell this site where it is",
    body: "In Vercel → horyezon.dev → Settings → Environment Variables, add MUSEUM_LIVE_URL (the address from step 1) and MUSEUM_LIVE_SECRET (the password from step 2), then redeploy.",
  },
  { title: "Switch Multiplayer on", body: "Below, turn on Multiplayer and save. Visitors connect a moment after they walk into the Museum Room." },
];

function SetupSteps() {
  return (
    <div className="space-y-4 rounded-2xl border bg-panel/40 p-5">
      <div className="flex items-start gap-3">
        <Server size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium">The live server isn&apos;t set up yet</p>
          <p className="mt-0.5 text-sm text-muted">
            Multiplayer runs on a small Cloudflare server (a Worker with a Durable Object) that every visitor in the room connects to: Vercel can&apos;t hold those
            connections open. It&apos;s free at this size: Cloudflare&apos;s free plan covers about 100,000 requests a day, and an evening with 20 visitors uses a
            small part of that. Until then, visitors still get &ldquo;My character&rdquo; and third person.
          </p>
        </div>
      </div>
      <ol className="space-y-3">
        {SETUP_STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/15 font-mono text-xs text-accent-text">{index + 1}</span>
            <div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="mt-0.5 break-words text-sm text-muted">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs text-subtle">The full steps are in workers/horyezon-live/README.md.</p>
    </div>
  );
}

const SMALL_BUTTON = "inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-xs hover:bg-raised disabled:opacity-50";

function RightNow({ config }: { config: LiveConfig }) {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [activeAt, setActiveAt] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await adminApi<StatusResponse>("/api/admin/multiplayer/status"));
    } catch {
      setData({ serverReady: true, reachable: false, error: "Couldn't ask the live server.", status: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    setPaused(false);
    const timer = window.setInterval(() => {
      if (Date.now() - activeAt > AUTO_REFRESH_FOR_MS) {
        setPaused(true);
        window.clearInterval(timer);
        return;
      }
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load, config.version, activeAt]);

  async function moderate(body: Record<string, unknown>, done: string) {
    setActiveAt(Date.now());
    setBusy(true);
    try {
      const result = await adminApi<{ found: boolean | null }>("/api/admin/multiplayer/moderate", { method: "POST", body });
      toast.success(body.action === "kick" && result.found === false ? "They had already left." : done);
      setConfirm(null);
      await load();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "The live server didn't answer.");
    } finally {
      setBusy(false);
    }
  }

  function runConfirm() {
    if (!confirm) return;
    if (confirm.kind === "kick") void moderate({ action: "kick", id: confirm.id }, `${confirm.name} was removed for 30 minutes.`);
    if (confirm.kind === "kickAll") void moderate({ action: "kickAll" }, "Everyone was disconnected.");
    if (confirm.kind === "clearChat") void moderate({ action: "clearChat" }, "The chat was cleared for everyone.");
    if (confirm.kind === "clearBans") void moderate({ action: "clearBans" }, "Removed visitors can come back now.");
  }

  if (loading && !data) {
    return (
      <p className="flex items-center justify-center gap-2 rounded-2xl border p-8 text-sm text-muted">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Asking the live server…
      </p>
    );
  }

  if (!data?.reachable || !data.status) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border p-5">
        <WifiOff size={18} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Can&apos;t reach the live server</p>
          <p className="mt-0.5 break-words text-sm text-muted">{data?.error ?? "It didn't answer."} Visitors still explore the room on their own meanwhile.</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setActiveAt(Date.now());
            }}
            className={cn(SMALL_BUTTON, "mt-3")}
          >
            <RefreshCw size={13} aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    );
  }

  const { status } = data;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border p-4">
          <p className="kicker">In the room now</p>
          <p className="mt-1 font-mono text-2xl">
            {status.count} <span className="text-sm text-subtle">of {config.cap}</span>
          </p>
        </div>
        <div className="rounded-2xl border p-4">
          <p className="kicker">Removed (30 min)</p>
          <p className="mt-1 font-mono text-2xl">{status.kicked}</p>
        </div>
      </div>

      {!config.enabled ? <p className="text-sm text-muted">Multiplayer is off, so nobody can join. Switch it on below.</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setActiveAt(Date.now())} className={SMALL_BUTTON} disabled={busy}>
          <RefreshCw size={13} aria-hidden="true" /> Refresh
        </button>
        <button type="button" onClick={() => setConfirm({ kind: "clearChat" })} className={SMALL_BUTTON} disabled={busy || status.chat.length === 0}>
          <Eraser size={13} aria-hidden="true" /> Clear chat
        </button>
        <button type="button" onClick={() => setConfirm({ kind: "kickAll" })} className={SMALL_BUTTON} disabled={busy || status.count === 0}>
          <Power size={13} aria-hidden="true" /> Disconnect everyone
        </button>
        {status.kicked > 0 ? (
          <button type="button" onClick={() => setConfirm({ kind: "clearBans" })} className={SMALL_BUTTON} disabled={busy}>
            <RotateCcw size={13} aria-hidden="true" /> Let removed visitors back
          </button>
        ) : null}
        <span className="ml-auto text-xs text-subtle">{paused ? "Paused after 10 minutes: press Refresh to keep watching." : "Updates every 15 seconds."}</span>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-label="Visitors" className="overflow-hidden rounded-2xl border">
          <header className="flex items-center justify-between border-b px-4 py-2.5">
            <h3 className="kicker">Visitors</h3>
            <span className="font-mono text-xs text-subtle">{status.count}</span>
          </header>
          {status.visitors.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-subtle">Nobody is in the room right now.</p>
          ) : (
            <ul className="divide-y">
              {status.visitors
                .slice()
                .sort((a, b) => a.since - b.since)
                .map((visitor) => (
                  <li key={visitor.id} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="size-2.5 shrink-0 rounded-full ring-1 ring-fg/20" style={{ background: visitor.tag }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{visitor.name}</span>
                      <span className="block truncate font-mono text-[11px] text-subtle">here {timeAgo(visitor.since)}</span>
                    </span>
                    <button type="button" onClick={() => setConfirm({ kind: "kick", id: visitor.id, name: visitor.name })} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs text-down hover:bg-down/10">
                      <UserX size={13} aria-hidden="true" /> Remove
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section aria-label="Live chat" className="overflow-hidden rounded-2xl border">
          <header className="flex items-center justify-between border-b px-4 py-2.5">
            <h3 className="kicker">Live chat</h3>
            <span className="font-mono text-xs text-subtle">last {status.chat.length}</span>
          </header>
          {!config.chat ? (
            <p className="px-4 py-6 text-center text-sm text-subtle">Chat is off.</p>
          ) : status.chat.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-subtle">
              <MessageCircle size={14} className="-mt-0.5 mr-1 inline" aria-hidden="true" />
              No messages yet. Chat isn&apos;t saved: this shows the last 30 lines while the room is busy.
            </p>
          ) : (
            <ul className="max-h-[420px] divide-y overflow-y-auto">
              {status.chat
                .slice()
                .reverse()
                .map((line) => (
                  <li key={line.mid} className="group flex items-start gap-3 px-4 py-2">
                    <span className="w-14 shrink-0 pt-0.5 font-mono text-[10px] text-subtle">{clock(line.at)}</span>
                    <p className="min-w-0 flex-1 break-words text-sm">
                      <strong className="font-medium">{line.name}:</strong> {line.text}
                    </p>
                    <button
                      type="button"
                      onClick={() => setConfirm({ kind: "kick", id: line.id, name: line.name })}
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-down opacity-70 hover:bg-down/10 group-hover:opacity-100"
                      title={`Remove ${line.name}`}
                      aria-label={`Remove ${line.name}`}
                    >
                      <UserX size={13} />
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>

      <AdminConfirmModal
        open={confirm !== null}
        loading={busy}
        danger={confirm?.kind === "kick" || confirm?.kind === "kickAll"}
        title={
          confirm?.kind === "kick"
            ? `Remove ${confirm.name}?`
            : confirm?.kind === "kickAll"
              ? "Disconnect everyone?"
              : confirm?.kind === "clearChat"
                ? "Clear the chat?"
                : "Let removed visitors back?"
        }
        description={
          confirm?.kind === "kick"
            ? "They leave the live room at once, their messages disappear from everyone's chat, and they can't rejoin for 30 minutes. They can still walk the room on their own."
            : confirm?.kind === "kickAll"
              ? "Everyone leaves the live room and the chat empties. They can come back with the Rejoin button."
              : confirm?.kind === "clearChat"
                ? "Every visitor's chat empties. Nobody is disconnected."
                : "Visitors removed in the last 30 minutes can join again right away."
        }
        confirmLabel={confirm?.kind === "kick" ? "Remove" : confirm?.kind === "kickAll" ? "Disconnect everyone" : confirm?.kind === "clearChat" ? "Clear chat" : "Let them back"}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

// ─── 2. Settings ──────────────────────────────────────────────────────────────

function Row({ id, title, hint, checked, onChange, disabled }: { id: string; title: string; hint: React.ReactNode; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="text-sm font-medium">
          {title}
        </label>
        <p className="mt-0.5 text-sm text-muted">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onChange={onChange} disabled={disabled} label={title} />
    </div>
  );
}

export function MultiplayerAdmin({ initial, serverReady, readOnly, builtInWords }: { initial: LiveConfig; serverReady: boolean; readOnly: boolean; builtInWords: readonly string[] }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [sample, setSample] = useState("");
  const [showBuiltIn, setShowBuiltIn] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (patch: Partial<LiveConfig>) => setValues((current) => ({ ...current, ...patch }));

  // The filter the live server runs, built from the unsaved form: "Try it" shows what visitors will see after Save.
  const filter = useMemo(
    () => buildWordFilter({ useDefaultWords: values.useDefaultWords, blockedWords: values.blockedWords, allowedWords: values.allowedWords, hideLinks: values.hideLinks }),
    [values.useDefaultWords, values.blockedWords, values.allowedWords, values.hideLinks]
  );
  const preview = sample.trim() ? censorText(sample, filter) : null;

  async function save() {
    setSaving(true);
    try {
      const result = await adminApi<{ config: LiveConfig; serverReady: boolean; pushed: boolean; pushError: string | null }>("/api/admin/multiplayer", { method: "PATCH", body: values });
      setValues(result.config);
      setSaved(result.config);
      if (!result.serverReady) toast.success("Saved. Multiplayer starts once the live server is set up (the steps above).");
      else if (!result.pushed) toast.error(`Saved here, but the live server didn't get it: ${result.pushError ?? "no answer"}. It's sent again when it answers.`);
      else toast.success(result.config.enabled ? "Saved. Visitors in the room have it now." : "Saved. Multiplayer is off: everyone was disconnected.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't save Multiplayer.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8 pb-28">
      <section aria-labelledby="right-now">
        <h2 id="right-now" className="mb-3 text-lg font-semibold">
          Right now
        </h2>
        {serverReady ? <RightNow config={saved} /> : <SetupSteps />}
      </section>

      <section aria-labelledby="live-settings" className="space-y-5">
        <h2 id="live-settings" className="text-lg font-semibold">
          Settings
        </h2>

        <fieldset className="space-y-5 rounded-2xl border bg-panel/40 p-5">
          <legend className="sr-only">Visitors</legend>
          <h3 className="kicker">Visitors</h3>
          <Row
            id="live-enabled"
            title="Multiplayer"
            hint={
              <>
                Visitors in the Museum Room at the same time see each other as characters with name tags, walking around live.
                {!serverReady ? " Needs the live server (the steps above): until then this is saved but nobody connects." : null}
              </>
            }
            checked={values.enabled}
            onChange={(enabled) => update({ enabled })}
            disabled={readOnly}
          />
          <div>
            <label htmlFor="live-cap" className="mb-1.5 flex justify-between text-sm font-medium">
              <span>Visitors at once</span>
              <span className="font-mono text-xs text-subtle">{values.cap}</span>
            </label>
            <input
              id="live-cap"
              type="range"
              min={LIVE_CAP_MIN}
              max={LIVE_CAP_MAX}
              step={1}
              value={values.cap}
              disabled={readOnly}
              onChange={(e) => update({ cap: Number(e.target.value) })}
              className="w-full accent-[rgb(var(--accent))]"
            />
            <p className="mt-1 text-xs text-subtle">Past this, a newcomer is told the room is full and explores on their own. Each phone draws at most the 24 nearest characters (8 on an older one).</p>
          </div>
          <Row
            id="live-third"
            title="My character and third person"
            hint="Visitors dress their own character (saved on their device, no account) and can press C, or the switch in the room's menu, to see it from behind. Works without Multiplayer too."
            checked={values.thirdPerson}
            onChange={(thirdPerson) => update({ thirdPerson })}
            disabled={readOnly}
          />
        </fieldset>

        <fieldset className={cn("space-y-5 rounded-2xl border bg-panel/40 p-5", !values.enabled && "opacity-70")}>
          <legend className="sr-only">Chat</legend>
          <h3 className="kicker">Chat</h3>
          <Row
            id="live-chat"
            title="Chat"
            hint="Visitors press T (or tap Chat) to talk to everyone in the room. Nothing is saved; a newcomer sees the last 30 lines. Turning it off closes every chat at once."
            checked={values.chat}
            onChange={(chat) => update({ chat })}
            disabled={readOnly}
          />
          <Row
            id="live-bubbles"
            title="Speech bubbles"
            hint="A visitor's message also floats over their character's head for a few seconds."
            checked={values.bubbles}
            onChange={(bubbles) => update({ bubbles })}
            disabled={readOnly}
          />
          <div>
            <label htmlFor="live-slow" className="mb-1.5 block text-sm font-medium">
              Slow mode
            </label>
            <AdminSelect id="live-slow" value={values.slowModeSeconds} disabled={readOnly} onChange={(e) => update({ slowModeSeconds: Number(e.target.value) })} wrapperClassName="max-w-xs">
              {SLOW_CHOICES.map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds} second{seconds === 1 ? "" : "s"} between messages
                </option>
              ))}
            </AdminSelect>
            <p className="mt-1.5 text-xs text-subtle">Anyone sending more than 5 in 15 seconds also waits, and the same message twice in a row is dropped.</p>
          </div>
          <p className="text-sm text-muted">
            A visitor can <strong className="font-medium text-fg">Report</strong> a line: it arrives in <Link href="/admin/messages" className="underline">Messages</Link> as a
            &ldquo;Museum chat report&rdquo; (with an email alert when those are set up), where <strong className="font-medium text-fg">Remove this visitor</strong> keeps them
            out for 30 minutes.
          </p>
        </fieldset>

        <fieldset className="space-y-5 rounded-2xl border bg-panel/40 p-5">
          <legend className="sr-only">Filter words</legend>
          <h3 className="kicker">Filter words</h3>
          <p className="text-sm text-muted">
            The way Roblox does it: the message still goes out, but each blocked word shows as one # per letter (&ldquo;you are a #####&rdquo;) for everyone, the sender
            too. Names get the same. Whole words only (&ldquo;ass&rdquo; doesn&apos;t touch &ldquo;class&rdquo;); stretched letters (&ldquo;fuuuck&rdquo;), look-alikes
            (&ldquo;sh1t&rdquo;), endings (&ldquo;bobong&rdquo;) and spaced-out letters (&ldquo;g a g o&rdquo;) are caught too.
          </p>
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <label htmlFor="live-default-words" className="text-sm font-medium">
                Built-in list
              </label>
              <p className="mt-0.5 text-sm text-muted">
                {builtInWords.length} swear words, slurs and adult words in English, Filipino and Bisaya: strict, since visitors may be young.{" "}
                <button type="button" onClick={() => setShowBuiltIn((v) => !v)} className="inline-flex items-center gap-1 underline">
                  {showBuiltIn ? <EyeOff size={12} aria-hidden="true" /> : <Eye size={12} aria-hidden="true" />}
                  {showBuiltIn ? "Hide the list" : "Show the list"}
                </button>
              </p>
              {showBuiltIn ? <p className="mt-2 break-words rounded-xl bg-raised p-3 font-mono text-[11px] leading-relaxed text-muted">{builtInWords.map((word) => word.replace(/^\*/, "")).join(" · ")}</p> : null}
            </div>
            <Switch id="live-default-words" checked={values.useDefaultWords} onChange={(useDefaultWords) => update({ useDefaultWords })} disabled={readOnly} label="Built-in list" />
          </div>
          <WordListField
            id="live-blocked"
            label="Your blocked words"
            hint="A word or a short phrase each (“pangit ka”). Enter or a comma adds it; paste a whole list to add it all. Capitals and accents don't matter."
            words={values.blockedWords}
            onChange={(blockedWords) => update({ blockedWords })}
            placeholder="Type a word to hide, then Enter"
            disabled={readOnly}
          />
          <WordListField
            id="live-allowed"
            label="Always allow"
            hint="Words that must never be hidden, even when the built-in list has them: a name, or a word that's harmless here."
            words={values.allowedWords}
            onChange={(allowedWords) => update({ allowedWords })}
            placeholder="Optional"
            tone="allow"
            disabled={readOnly}
          />
          <Row
            id="live-links"
            title="Hide links"
            hint="Web addresses (https://…, www…, something.com) show as ##### too, so nobody can send visitors elsewhere."
            checked={values.hideLinks}
            onChange={(hideLinks) => update({ hideLinks })}
            disabled={readOnly}
          />
          <div>
            <label htmlFor="live-try" className="mb-1.5 block text-sm font-medium">
              Try it
            </label>
            <input id="live-try" type="text" value={sample} onChange={(e) => setSample(e.target.value)} maxLength={140} placeholder="Type a message the way a visitor would…" className="admin-input" />
            <p className="mt-2 min-h-10 break-words rounded-xl bg-black/85 px-3 py-2.5 text-sm text-white" aria-live="polite">
              {preview ? (
                <>
                  <span className="font-medium text-sky-300">Visitor:</span> {preview.text}
                </>
              ) : (
                <span className="text-white/60">Visitors would see it here.</span>
              )}
            </p>
            {preview ? (
              <p className="mt-1 text-xs text-subtle">
                {preview.hits === 0 ? "Nothing hidden." : `${preview.hits} word${preview.hits === 1 ? "" : "s"} or link${preview.hits === 1 ? "" : "s"} hidden.`}
                {dirty ? " (With your unsaved changes.)" : ""}
              </p>
            ) : null}
          </div>
        </fieldset>
      </section>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          <a href="/museum" target="_blank" rel="noopener" className="ml-auto inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted hover:text-fg">
            <Users size={15} aria-hidden="true" /> Open the room
          </a>
          <Button disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
