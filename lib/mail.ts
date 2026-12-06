/**
 * lib/mail.ts — outbound email (v1.6), through Gmail with an app password,
 * as kalamari.arts sends its own: the owner's choice (12/06/26) for the
 * sign-in code and the account alerts (lib/security/notify.ts).
 *
 * Set GMAIL_USER and GMAIL_APP_PASSWORD in Vercel. Without them nothing is
 * sent: the login page then doesn't offer "Email a code", and the alerts are
 * skipped (they're best-effort anyway).
 */
import nodemailer from "nodemailer";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export function isMailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

let transporter: nodemailer.Transporter | null = null;

export async function sendMail(message: MailMessage): Promise<void> {
  if (!isMailConfigured()) throw new Error("Email isn't set up: set GMAIL_USER and GMAIL_APP_PASSWORD.");
  transporter ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  await transporter.sendMail({ from: `horyezon.dev <${process.env.GMAIL_USER}>`, ...message });
}
