/**
 * app/admin/(panel)/layout.tsx — every signed-in admin page.
 *
 * Middleware already keeps signed-out visitors out; this checks again on the
 * server (defence in depth) and loads the Messages badge.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { env, features } from "@/lib/env";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

// Admin pages always show the latest data.
export const dynamic = "force-dynamic";

async function newMessageCount(): Promise<number> {
  if (!db) return 0;
  try {
    return await db.message.count({ where: { status: "NEW", deletedAt: null } });
  } catch {
    return 0;
  }
}

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = features.admin ? await auth() : null;
  if (!session?.user) redirect("/admin/login");

  return (
    <AdminShell newMessages={await newMessageCount()} ownerEmail={env.auth.adminEmail ?? ""}>
      {children}
    </AdminShell>
  );
}
