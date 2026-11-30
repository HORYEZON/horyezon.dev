/**
 * components/admin/TrashView.tsx — everything deleted, grouped by kind.
 *
 * Restore puts it back exactly as it was (published or not); Delete for good
 * removes it from the database, after a confirmation.
 */
"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { adminApi } from "@/lib/admin/client";
import { getResource, rowTitle } from "@/lib/admin/resources";
import { formatDay } from "@/lib/utils";
import { AdminConfirmModal } from "./AdminConfirmModal";
import { toast } from "./toast";

type Row = Record<string, unknown> & { id: string };
type Group = { key: string; rows: Row[] };

export function TrashView({ initialGroups }: { initialGroups: Group[] }) {
  const router = useRouter();
  const [groups, setGroups] = useState(initialGroups);
  const [toDestroy, setToDestroy] = useState<{ key: string; row: Row } | null>(null);
  const [busy, setBusy] = useState(false);

  const drop = (key: string, id: string) =>
    setGroups((current) => current.map((group) => (group.key === key ? { ...group, rows: group.rows.filter((row) => row.id !== id) } : group)));

  async function restore(key: string, row: Row) {
    try {
      await adminApi(`/api/admin/${key}/${row.id}/restore`, { method: "POST" });
      drop(key, row.id);
      toast.success(`Restored “${rowTitle(getResource(key)!, row)}”.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't restore it.");
    }
  }

  async function destroy() {
    if (!toDestroy) return;
    setBusy(true);
    try {
      await adminApi(`/api/admin/${toDestroy.key}/${toDestroy.row.id}?permanent=1`, { method: "DELETE" });
      drop(toDestroy.key, toDestroy.row.id);
      toast.success("Deleted for good.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete it.");
    } finally {
      setBusy(false);
      setToDestroy(null);
    }
  }

  const total = groups.reduce((sum, group) => sum + group.rows.length, 0);
  if (total === 0) return <p className="rounded-2xl border px-5 py-12 text-center text-sm text-subtle">The Trash is empty.</p>;

  return (
    <div className="space-y-8">
      {groups
        .filter((group) => group.rows.length > 0)
        .map((group) => {
          const resource = getResource(group.key)!;
          return (
            <section key={group.key} aria-label={resource.label}>
              <h2 className="kicker mb-3">
                {resource.label} <span className="text-subtle">· {group.rows.length}</span>
              </h2>
              <ul className="divide-y rounded-2xl border">
                {group.rows.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{rowTitle(resource, row)}</span>
                    <span className="font-mono text-xs text-subtle">deleted {formatDay(String(row.deletedAt))}</span>
                    <Button size="sm" variant="secondary" onClick={() => restore(group.key, row)}>
                      <RotateCcw size={14} /> Restore
                    </Button>
                    <Button size="sm" variant="ghost" className="hover:text-down" onClick={() => setToDestroy({ key: group.key, row })}>
                      <Trash2 size={14} /> Delete for good
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

      <AdminConfirmModal
        open={toDestroy !== null}
        title={`Delete “${toDestroy ? rowTitle(getResource(toDestroy.key)!, toDestroy.row) : ""}” for good?`}
        description="This can't be undone."
        confirmLabel="Delete for good"
        loading={busy}
        onConfirm={destroy}
        onCancel={() => setToDestroy(null)}
      />
    </div>
  );
}
