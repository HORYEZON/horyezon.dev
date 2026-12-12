/**
 * lib/security/notify.ts — the admin's sign-in emails (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): the sign-in code (not best-effort: the
 * admin is waiting on it), and alerts for a PIN sign-in, a PIN change and
 * two-factor turned off, or (v1.11) turned on or set up again (best-effort: a
 * mail hiccup never undoes the change).
 */
import { isMailConfigured, sendMail } from "@/lib/mail";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function wrap(heading: string, body: string, footer: string): string {
  return `<div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
    <h2 style="margin-bottom: 8px;">${escapeHtml(heading)}</h2>${body}
    <p style="font-size: 13px; color: #666; margin-top: 24px;">${escapeHtml(footer)}</p></div>`;
}

export async function sendLoginCodeEmail(to: string, code: string, minutes: number): Promise<boolean> {
  if (!isMailConfigured()) return false;
  const footer = "If you didn't just try to sign in, someone has your password: change ADMIN_PASSWORD_HASH now (yarn admin:password).";
  try {
    await sendMail({
      to,
      subject: "Your horyezon.dev sign-in code",
      text: `Your sign-in code is ${code}\n\nIt works once, for the next ${minutes} minutes, on the horyezon.dev admin login.\n\n${footer}`,
      html: wrap(
        "Your sign-in code",
        `<p style="font-size: 32px; font-weight: 700; letter-spacing: 8px; margin: 16px 0; font-family: monospace;">${escapeHtml(code)}</p><p>It works once, for the next ${minutes} minutes, on the horyezon.dev admin login.</p>`,
        footer
      ),
    });
    return true;
  } catch (error) {
    console.error("[mail] failed to send the sign-in code", error);
    return false;
  }
}

async function alert(to: string, subject: string, heading: string, lines: string[]): Promise<void> {
  if (!isMailConfigured()) return;
  const footer = "If this wasn't you, change ADMIN_PASSWORD_HASH now (yarn admin:password) and check Admin → Security.";
  try {
    await sendMail({
      to,
      subject,
      text: `${lines.join("\n")}\n\n${footer}`,
      html: wrap(heading, lines.map((line) => `<p>${escapeHtml(line)}</p>`).join(""), footer),
    });
  } catch (error) {
    console.error(`[mail] failed to send "${subject}"`, error);
  }
}

export function notifyPinChange(to: string, change: "set" | "changed" | "removed"): Promise<void> {
  const what = { set: "was set", changed: "was changed", removed: "was removed" }[change];
  return alert(to, `Your horyezon.dev personal PIN ${what}`, `Personal PIN ${what}`, [
    `The personal PIN for the horyezon.dev admin ${what}.`,
  ]);
}

export function notifyPinSignIn(to: string, details: { when: string; place: string; ip: string | null; device: string }): Promise<void> {
  return alert(to, "Signed in with your personal PIN", "Signed in with your personal PIN", [
    "The horyezon.dev admin was just signed in to with its personal PIN, in place of an authenticator code.",
    `When: ${details.when}`,
    `Where: ${details.place}`,
    `IP: ${details.ip ?? "unknown"}`,
    `Device: ${details.device}`,
  ]);
}

export function notifyTotpDisabled(to: string): Promise<void> {
  return alert(to, "Two-factor authentication was turned off", "Two-factor authentication turned off", [
    "Two-factor authentication for the horyezon.dev admin was just turned off.",
  ]);
}

/** v1.11: two-factor turned on, or set up again on a new authenticator (the old one's codes stop working). */
export function notifyTotpSetUp(to: string, again: boolean, details: { when: string; place: string; ip: string | null; device: string }): Promise<void> {
  const subject = again ? "Two-factor authentication was set up again" : "Two-factor authentication was turned on";
  return alert(to, subject, subject, [
    again
      ? "Two-factor authentication for the horyezon.dev admin was just set up on a new authenticator. Codes from the one used before no longer work."
      : "Two-factor authentication was just turned on for the horyezon.dev admin.",
    `When: ${details.when}`,
    `Where: ${details.place}`,
    `IP: ${details.ip ?? "unknown"}`,
    `Device: ${details.device}`,
  ]);
}
