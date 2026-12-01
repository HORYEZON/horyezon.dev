/**
 * components/admin/VisitorCountForm.tsx — Admin → Dashboard → Visitor count:
 * the footer's number (lib/visitors.ts), and setting it by hand, e.g. to
 * carry over a count from before (PUT /api/admin/visitors).
 */
"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import { toast } from "./toast";

export function VisitorCountForm({ initial, shown, readOnly }: { initial: number | null; shown: boolean; readOnly: boolean }) {
  const [count, setCount] = useState(initial ?? 0);
  const [draft, setDraft] = useState(String(initial ?? 0));
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await adminApi<{ count: number }>("/api/admin/visitors", { method: "PUT", body: { count: draft } });
      setCount(result.count);
      setDraft(String(result.count));
      toast.success(`The footer now counts from ${result.count.toLocaleString("en-US")}.`);
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't set the count.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-6 rounded-2xl border bg-panel/40 p-5">
      <div>
        <p className="text-3xl font-semibold tracking-tight">{readOnly ? "—" : count.toLocaleString("en-US")}</p>
        <p className="mt-1 text-sm text-fg">Visitors</p>
        <p className="mt-0.5 text-xs text-subtle">
          {readOnly ? "Needs the database." : "Each browser counted once."}{" "}
          {shown ? "Shown in the footer." : (
            <>
              Hidden: switch it on in <Link href="/admin/settings" className="underline">Settings → Features</Link>.
            </>
          )}
        </p>
      </div>
      <form onSubmit={save} className="flex items-end gap-2">
        <div>
          <label htmlFor="visitor-count" className="mb-1.5 block text-xs text-muted">
            Set the count
          </label>
          <input id="visitor-count" type="number" min={0} step={1} value={draft} disabled={readOnly} onChange={(e) => setDraft(e.target.value)} className="admin-input w-36 font-mono" />
        </div>
        <Button type="submit" variant="secondary" disabled={readOnly || saving || draft === String(count)}>
          {saving ? "Setting…" : "Set"}
        </Button>
      </form>
    </div>
  );
}
