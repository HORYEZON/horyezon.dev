/**
 * components/admin/AdminConfirmModal.tsx — the admin's "are you sure?" dialog.
 *
 * Ported from kalamari.arts (without its sound effect). Locks the page behind
 * it (house rule), Escape backs out, and the caller keeps the open state.
 */
"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { cn } from "@/lib/utils";

export function AdminConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button (most of these are deletes). */
  danger?: boolean;
  /** Disables both buttons while the caller's request runs. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // The listener belongs to the opening; loading/onCancel are read fresh each press.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => !loading && onCancel()}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md rounded-2xl border border-line-strong bg-panel p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={cn("mx-auto flex size-12 items-center justify-center rounded-full", danger ? "bg-down/10 text-down" : "bg-accent/10 text-accent-text")}>
          <AlertTriangle size={22} aria-hidden="true" />
        </div>
        <p id="confirm-title" className="mt-4 text-lg font-semibold">
          {title}
        </p>
        {description ? <div className="mt-2 text-sm text-muted">{description}</div> : null}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white transition-colors disabled:opacity-50",
              danger ? "bg-red-600 hover:bg-red-700" : "bg-sky-700 hover:bg-sky-800"
            )}
          >
            {loading ? <span className="size-3.5 animate-spin rounded-full border border-white/40 border-t-white" /> : null}
            {confirmLabel}
          </button>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
