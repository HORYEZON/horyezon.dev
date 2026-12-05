/**
 * components/admin/MessagesInbox.tsx — the contact form's inbox.
 *
 * A list on the left and the open message on the right. Opening a new message
 * marks it read; Reply opens your email app addressed to them; Archive tidies
 * it away; Delete moves it to the Trash. Everything goes through the generic
 * /api/admin/messages routes.
 *
 * A Museum chat report (v1.2, lib/museum/live/reports.ts) has no address to
 * reply to; instead it offers "Remove this visitor", which keeps them out of
 * the live Museum Room for 30 minutes (POST /api/admin/multiplayer/moderate).
 */
"use client";

import { Archive, ArchiveRestore, Mail, MailOpen, Trash2, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import { reportedVisitor } from "@/lib/museum/live/reports";
import { cn, formatDay } from "@/lib/utils";
import { AdminConfirmModal } from "./AdminConfirmModal";
import { toast } from "./toast";

type Message = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  topic: string | null;
  budget: string | null;
  body: string;
  status: "NEW" | "READ" | "ARCHIVED";
  createdAt: string;
};

const TABS = [
  { key: "inbox", label: "Inbox", match: (m: Message) => m.status !== "ARCHIVED" },
  { key: "new", label: "New", match: (m: Message) => m.status === "NEW" },
  { key: "archived", label: "Archived", match: (m: Message) => m.status === "ARCHIVED" },
] as const;

export function MessagesInbox({ initialMessages, openId }: { initialMessages: Message[]; openId?: string }) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("inbox");
  const [selectedId, setSelectedId] = useState<string | null>(openId ?? initialMessages.find((m) => m.status !== "ARCHIVED")?.id ?? null);
  const [toDelete, setToDelete] = useState<Message | null>(null);
  const [toRemove, setToRemove] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const shown = useMemo(() => messages.filter(TABS.find((t) => t.key === tab)!.match), [messages, tab]);
  const selected = messages.find((m) => m.id === selectedId) ?? null;
  const reported = selected ? reportedVisitor(selected.topic, selected.body) : null;

  async function removeVisitor() {
    if (!toRemove) return;
    setRemoving(true);
    try {
      const result = await adminApi<{ found: boolean | null }>("/api/admin/multiplayer/moderate", { method: "POST", body: { action: "kick", id: toRemove } });
      toast.success(result.found === false ? "They'd already left long ago, so there was no one to remove." : "Removed from the live Museum Room for 30 minutes.");
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "The live server didn't answer.");
    } finally {
      setRemoving(false);
      setToRemove(null);
    }
  }

  async function setStatus(message: Message, status: Message["status"], quiet = false) {
    const previous = message.status;
    setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, status } : m)));
    try {
      await adminApi(`/api/admin/messages/${message.id}`, { method: "PATCH", body: { status } });
      if (!quiet) toast.success(status === "ARCHIVED" ? "Archived." : status === "NEW" ? "Marked as new." : "Moved back to the inbox.");
      router.refresh(); // the sidebar's badge
    } catch (error) {
      setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, status: previous } : m)));
      toast.error(error instanceof Error ? error.message : "Couldn't update it.");
    }
  }

  // Opening a new message marks it read.
  useEffect(() => {
    if (selected?.status === "NEW") void setStatus(selected, "READ", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  async function remove() {
    if (!toDelete) return;
    try {
      await adminApi(`/api/admin/messages/${toDelete.id}`, { method: "DELETE" });
      setMessages((list) => list.filter((m) => m.id !== toDelete.id));
      if (selectedId === toDelete.id) setSelectedId(null);
      toast.success("Moved to the Trash.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete it.");
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div>
      <div role="tablist" aria-label="Messages" className="mb-4 flex gap-1">
        {TABS.map((t) => {
          const count = messages.filter(t.match).length;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn("rounded-lg px-3 py-1.5 text-sm", tab === t.key ? "bg-raised text-fg" : "text-muted hover:text-fg")}
            >
              {t.label} <span className="font-mono text-xs text-subtle">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        <ul className="max-h-[70vh] divide-y overflow-y-auto rounded-2xl border" aria-label="Messages">
          {shown.length === 0 ? <li className="px-4 py-10 text-center text-sm text-subtle">Nothing here.</li> : null}
          {shown.map((message) => (
            <li key={message.id}>
              <button
                type="button"
                onClick={() => setSelectedId(message.id)}
                aria-current={message.id === selectedId ? "true" : undefined}
                className={cn("block w-full px-4 py-3 text-left transition-colors hover:bg-panel/60", message.id === selectedId && "bg-panel")}
              >
                <span className="flex items-center gap-2">
                  {message.status === "NEW" ? <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="New" /> : null}
                  <span className={cn("truncate text-sm", message.status === "NEW" ? "font-semibold" : "font-medium")}>{message.name}</span>
                  <span className="ml-auto shrink-0 font-mono text-[11px] text-subtle">{formatDay(message.createdAt)}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted">{message.topic ?? message.body}</span>
              </button>
            </li>
          ))}
        </ul>

        <article className="min-h-[50vh] rounded-2xl border p-6">
          {selected ? (
            <>
              <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
                <div>
                  <h2 className="text-lg font-semibold">{selected.name}</h2>
                  {selected.email ? (
                    <a href={`mailto:${selected.email}`} className="text-sm text-accent-text hover:underline">
                      {selected.email}
                    </a>
                  ) : (
                    <p className="text-sm text-muted">From the Museum Room&apos;s chat: no address to reply to.</p>
                  )}
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs text-subtle">
                    {selected.company ? <div><dt className="inline">company </dt><dd className="inline text-muted">{selected.company}</dd></div> : null}
                    {selected.topic ? <div><dt className="inline">topic </dt><dd className="inline text-muted">{selected.topic}</dd></div> : null}
                    {selected.budget ? <div><dt className="inline">budget </dt><dd className="inline text-muted">{selected.budget}</dd></div> : null}
                    <div><dt className="inline">received </dt><dd className="inline text-muted">{new Date(selected.createdAt).toLocaleString("en-US")}</dd></div>
                  </dl>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selected.email ? (
                    <a
                      href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.topic ?? "your message"}`)}`}
                      className="inline-flex h-8 items-center gap-2 rounded-lg bg-fg px-3 text-sm font-medium text-bg hover:bg-fg/85"
                    >
                      <Mail size={14} /> Reply
                    </a>
                  ) : null}
                  {reported ? (
                    <Button size="sm" variant="secondary" onClick={() => setToRemove(reported)} className="text-down">
                      <UserX size={14} /> Remove this visitor
                    </Button>
                  ) : null}
                  {selected.status === "ARCHIVED" ? (
                    <Button size="sm" variant="secondary" onClick={() => setStatus(selected, "READ")}>
                      <ArchiveRestore size={14} /> Unarchive
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setStatus(selected, "ARCHIVED")}>
                      <Archive size={14} /> Archive
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setStatus(selected, "NEW")} aria-label="Mark as new">
                    <MailOpen size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setToDelete(selected)} aria-label="Delete message" className="hover:text-down">
                    <Trash2 size={14} />
                  </Button>
                </div>
              </header>
              <p className="mt-5 whitespace-pre-wrap leading-relaxed text-fg/90">{selected.body}</p>
            </>
          ) : (
            <p className="grid h-full place-items-center text-sm text-subtle">Choose a message.</p>
          )}
        </article>
      </div>

      <AdminConfirmModal
        open={toDelete !== null}
        title={`Move ${toDelete?.name ?? ""}'s message to the Trash?`}
        description="You can restore it from the Trash."
        confirmLabel="Move to Trash"
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
      <AdminConfirmModal
        open={toRemove !== null}
        loading={removing}
        title="Remove this visitor from the live Museum Room?"
        description="They leave the live room at once (if they're still there), their messages disappear from everyone's chat, and they can't rejoin for 30 minutes. They can still walk the room on their own."
        confirmLabel="Remove"
        onConfirm={removeVisitor}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
