// components/admin/SignInList.tsx (horyezon.dev)
//
// The sign-in history's rows (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md):
// Admin → Security and its full list draw the same rows. Each
// says, at a glance: in or not, how, from where, on what, and when. The words
// come made from the server (lib/login-history/server.ts).
import { CheckCircle2, Laptop, Smartphone, Tablet, XCircle } from "lucide-react";
import type { SignInRow } from "@/lib/login-history/server";
import { cn } from "@/lib/utils";

function DeviceIcon({ type }: { type: string | null }) {
  const Icon = type === "phone" ? Smartphone : type === "tablet" ? Tablet : Laptop;
  return <Icon size={13} className="shrink-0" aria-hidden="true" />;
}

export function SignInList({ rows, emptyText = "No sign-ins recorded yet." }: { rows: SignInRow[]; emptyText?: string }) {
  if (rows.length === 0) {
    return <p className="text-sm text-subtle">{emptyText}</p>;
  }
  return (
    <ul className="divide-y divide-line" data-sign-in-list="">
      {rows.map((row) => (
        <li key={row.id} className="py-3 flex items-start gap-3" data-sign-in={row.succeeded ? "succeeded" : "failed"}>
          <span className={cn("mt-0.5 shrink-0", row.succeeded ? "text-ok" : "text-down")}>
            {row.succeeded ? <CheckCircle2 size={18} aria-label="Signed in" /> : <XCircle size={18} aria-label="Failed" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-medium text-fg">
                {row.succeeded ? "Signed in" : row.reasonLabel ?? "Failed"}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-raised text-[11px] text-muted">
                {row.methodLabel}
              </span>
              {row.newDevice && (
                <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn text-[11px]">
                  New device
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted break-words" title={row.placeDetail ?? undefined}>
              {row.flag && <span aria-hidden="true">{row.flag} </span>}
              {row.place}
            </p>
            <p className="mt-0.5 text-xs text-subtle flex items-center gap-1.5 min-w-0">
              <DeviceIcon type={row.deviceType} />
              <span className="break-words min-w-0">{row.device}</span>
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-subtle break-all">
              {row.ip ?? "IP unknown"}
              {!row.succeeded && <span className="font-body"> · {row.email}</span>}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs text-fg whitespace-nowrap">{row.ago}</p>
            <p className="mt-0.5 text-[11px] text-subtle whitespace-nowrap">{row.when}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
