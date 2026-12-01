/**
 * components/admin/ReleaseSyncButton.tsx — Admin → Ship log → "Sync now".
 *
 * Runs the daily release notes sync on demand (POST /api/admin/releases/sync)
 * and says what happened for each product, then reloads the list when
 * anything was added or changed.
 */
"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { adminApi } from "@/lib/admin/client";
import { cn } from "@/lib/utils";
import { toast } from "./toast";

type ProjectSync = {
  project: string;
  notes: number;
  changed: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: Array<{ noteId: string; reason: string }>;
  dropped: number;
  error?: string;
};

/** "3 added, 1 updated, 2 left alone (edited here)", plus notes the feed sent that made no sense. */
export function describeSync(result: ProjectSync): string {
  if (result.error) return `couldn't be read: ${result.error}`;
  const parts = [
    result.created ? `${result.created} added` : "",
    result.updated ? `${result.updated} updated` : "",
    result.skipped.length ? `${result.skipped.length} left alone (${[...new Set(result.skipped.map((skip) => skip.reason))].join(", ")})` : "",
  ].filter(Boolean);
  if (!parts.length) parts.push(result.notes ? `nothing new (${result.notes} ${result.notes === 1 ? "note" : "notes"})` : "no published notes yet");
  if (result.dropped) parts.push(`${result.dropped} unreadable`);
  return parts.join(", ");
}

export function ReleaseSyncButton() {
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Array<{ project: string; text: string; failed: boolean }>>([]);

  async function sync() {
    setBusy(true);
    try {
      const report = await adminApi<{ projects: ProjectSync[]; changed: boolean }>("/api/admin/releases/sync", { method: "POST" });
      setLines(report.projects.map((result) => ({ project: result.project, text: describeSync(result), failed: Boolean(result.error) })));
      if (report.projects.length === 0) toast.error("No project has a release notes feed (Admin → Projects → Release notes).");
      else if (report.changed) {
        toast.success("Release notes synced.");
        // The list below was rendered on the server: load it again to show the new releases.
        setTimeout(() => window.location.reload(), 1200);
      } else toast.success("Already up to date.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't sync.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="secondary" size="sm" onClick={sync} disabled={busy} aria-describedby={lines.length ? "release-sync-result" : undefined}>
        <RefreshCw size={14} className={cn(busy && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
        {busy ? "Syncing…" : "Sync release notes"}
      </Button>
      {lines.length ? (
        <ul id="release-sync-result" role="status" className="space-y-0.5 text-right text-xs">
          {lines.map((line) => (
            <li key={line.project} className={line.failed ? "text-down" : "text-muted"}>
              <span className="font-mono">{line.project}</span>: {line.text}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
