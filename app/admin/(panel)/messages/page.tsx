/**
 * /admin/messages — what visitors sent through the contact form.
 */
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/AdminBits";
import { MessagesInbox } from "@/components/admin/MessagesInbox";
import { listRows } from "@/lib/admin/data";
import { getResource } from "@/lib/admin/resources";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  const { rows } = await listRows(getResource("messages")!);

  return (
    <>
      <AdminPageHeader
        title="Messages"
        description="From the contact form. New ones are also emailed to you when Resend is set up (Admin → System)."
      />
      {features.database ? (
        <MessagesInbox initialMessages={rows as unknown as Parameters<typeof MessagesInbox>[0]["initialMessages"]} openId={open} />
      ) : (
        <p className="rounded-2xl border px-5 py-10 text-center text-sm text-muted">
          Messages are saved in the database, so the inbox opens once Neon is connected.
        </p>
      )}
    </>
  );
}
