/**
 * lib/admin/system.ts — the health report behind Admin → System and the
 * dashboard's setup checklist. (Pattern from kalamari's SystemHealthPanel.)
 *
 * It checks what's configured, actually reaches the database and the bucket
 * (with timings), and reports the running build. It never includes a secret's
 * value: variables are reported as set / not set.
 */
import "server-only";
import { Prisma } from "@prisma/client";
import nextPackage from "next/package.json";
import { env, features, variablePresence } from "@/lib/env";
import { pingDatabase } from "@/lib/status/health";
import { pingBucket } from "@/lib/storage/r2";

export type Check = {
  name: string;
  /** "ok" works · "off" not configured (optional) · "error" configured but failing */
  state: "ok" | "off" | "error";
  detail: string;
  /** What to do about it, when it isn't ok. */
  fix?: string;
};

export async function healthChecks(): Promise<Check[]> {
  const [database, storage] = await Promise.all([
    features.database ? pingDatabase() : null,
    features.uploads ? pingBucket() : null,
  ]);

  const checks: Check[] = [
    database
      ? database.ok
        ? { name: "Database (Neon)", state: "ok", detail: `Connected · ${database.ms} ms` }
        : { name: "Database (Neon)", state: "error", detail: database.error ?? "Unreachable", fix: "Check DATABASE_URL, and that `yarn db:push` has run." }
      : {
          name: "Database (Neon)",
          state: "off",
          detail: "Not connected: the site serves its built-in content, and the admin is read-only.",
          fix: "Set DATABASE_URL and DIRECT_URL, then run `yarn db:push` and `yarn db:seed`.",
        },
    features.admin
      ? { name: "Admin sign-in", state: "ok", detail: `Owner: ${env.auth.adminEmail}` }
      : { name: "Admin sign-in", state: "off", detail: "Not set up.", fix: "Run `yarn admin:password`; set AUTH_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD_HASH." },
    storage
      ? storage.ok
        ? { name: "Uploads (Cloudflare R2)", state: "ok", detail: `Bucket reachable · ${storage.ms} ms` }
        : { name: "Uploads (Cloudflare R2)", state: "error", detail: storage.error ?? "Unreachable", fix: "Check the five R2_* variables and the token's permissions." }
      : { name: "Uploads (Cloudflare R2)", state: "off", detail: "Image fields take pasted URLs instead.", fix: "Set the five R2_* variables (see .env.example)." },
    features.ai
      ? { name: "Ask Rye (AI)", state: "ok", detail: `Key set for ${new URL(env.ai.baseUrl).host}. Test the connection in Admin → Ask Rye.` }
      : { name: "Ask Rye (AI)", state: "off", detail: "Answers from saved answers only.", fix: "Set GROQ_API_KEY (free tier at console.groq.com)." },
    features.live
      ? { name: "Museum multiplayer (live server)", state: "ok", detail: `Set for ${new URL(env.live.url!).host}. Who's in the room shows in Admin → Multiplayer.` }
      : {
          name: "Museum multiplayer (live server)",
          state: "off",
          detail: "Visitors explore alone; “My character” still works.",
          fix: "Deploy workers/horyezon-live (its README), then set MUSEUM_LIVE_URL and MUSEUM_LIVE_SECRET.",
        },
    features.emailAlerts
      ? { name: "Email alerts (Resend)", state: "ok", detail: `New messages are emailed to ${env.email.notifyTo}` }
      : { name: "Email alerts (Resend)", state: "off", detail: "Messages are saved, not emailed.", fix: "Set RESEND_API_KEY, CONTACT_FROM_EMAIL and CONTACT_NOTIFY_EMAIL." },
    features.signInEmail
      ? { name: "Sign-in email (Gmail)", state: "ok", detail: `Sign-in codes and security alerts are sent from ${env.gmail.user}.` }
      : {
          name: "Sign-in email (Gmail)",
          state: "off",
          detail: "The login page doesn't offer an emailed code; the personal PIN and recovery codes still work.",
          fix: "Set GMAIL_USER and GMAIL_APP_PASSWORD (a Gmail app password).",
        },
    features.sms
      ? { name: "Sign-in texts (Semaphore)", state: "ok", detail: "Texted sign-in codes can be used once a phone number is confirmed in Admin → Security." }
      : {
          name: "Sign-in texts (Semaphore)",
          state: "off",
          detail: "Text a code (SMS) stays off; the other ways to sign in still work.",
          fix: "Set SEMAPHORE_API_KEY (semaphore.co; about ₱1.12 a code).",
        },
    features.cron
      ? { name: "Status checks (cron)", state: "ok", detail: "CRON_SECRET is set." }
      : { name: "Status checks (cron)", state: "off", detail: "No uptime history yet.", fix: "Set CRON_SECRET (Vercel Cron uses it automatically)." },
    {
      name: "Site URL",
      state: env.siteUrl.startsWith("http://localhost") && env.isProduction && env.isVercel ? "error" : "ok",
      detail: env.siteUrl,
      fix: "Set NEXT_PUBLIC_SITE_URL to the real domain.",
    },
  ];
  return checks;
}

export function buildInfo() {
  return {
    commit: env.build.commit ?? null,
    branch: env.build.branch ?? null,
    environment: env.build.environment,
    builtAt: env.build.time ?? null,
    region: env.build.region ?? null,
    node: process.version,
    next: nextPackage.version,
    prisma: Prisma.prismaVersion.client,
  };
}

export async function systemReport() {
  return {
    checks: await healthChecks(),
    variables: variablePresence(),
    build: buildInfo(),
  };
}
