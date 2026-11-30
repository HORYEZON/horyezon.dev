/**
 * components/admin/toast.tsx — tiny "Saved" / "Couldn't save" notices.
 *
 *   toast.success("Saved");      toast.error("That slug is taken");
 *
 * <Toaster /> sits once in the admin layout. No dependency: a module-level
 * list of listeners is all a toast needs.
 */
"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type ToastItem = { id: number; kind: "success" | "error"; message: string };

const listeners = new Set<(item: ToastItem) => void>();
let nextId = 1;

function emit(kind: ToastItem["kind"], message: string) {
  const item = { id: nextId++, kind, message };
  listeners.forEach((listener) => listener(item));
}

export const toast = {
  success: (message: string) => emit("success", message),
  error: (message: string) => emit("error", message),
};

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const add = (item: ToastItem) => {
      setItems((current) => [...current, item]);
      setTimeout(() => setItems((current) => current.filter((x) => x.id !== item.id)), item.kind === "error" ? 7000 : 3500);
    };
    listeners.add(add);
    return () => {
      listeners.delete(add);
    };
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          role={item.kind === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-xl border bg-panel px-4 py-3 text-sm shadow-xl",
            item.kind === "error" ? "border-down/40" : "border-line-strong"
          )}
        >
          {item.kind === "error" ? (
            <CircleAlert size={17} className="mt-px shrink-0 text-down" aria-hidden="true" />
          ) : (
            <CircleCheck size={17} className="mt-px shrink-0 text-ok" aria-hidden="true" />
          )}
          <span className="text-fg">{item.message}</span>
        </div>
      ))}
    </div>
  );
}
