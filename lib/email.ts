/**
 * lib/email.ts — optional email alerts through Resend's HTTP API.
 *
 * Only used to tell the owner a contact message arrived. The message is
 * always saved to the database first, so an email that fails to send loses
 * nothing: it's logged and the visitor still sees "sent".
 *
 * Plain fetch, no SDK: one endpoint doesn't need a dependency.
 */
import "server-only";
import { env, features } from "@/lib/env";

type Alert = { subject: string; text: string; replyTo?: string };

/** Sends an alert to CONTACT_NOTIFY_EMAIL. Returns false (never throws) when it can't. */
export async function sendOwnerAlert({ subject, text, replyTo }: Alert): Promise<boolean> {
  if (!features.emailAlerts) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.email.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.email.from,
        to: [env.email.notifyTo],
        subject,
        text,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error("[email] Resend refused the alert:", response.status, await response.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] couldn't reach Resend:", error);
    return false;
  }
}
