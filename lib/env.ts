/**
 * lib/env.ts — the ONE place that reads process.env.
 *
 * Everything else imports `env` (typed values) or `features` (what's switched
 * on). That gives three things:
 *   - one list of every variable the app understands (mirrored in .env.example);
 *   - "is X configured?" answered the same way everywhere (the admin's Setup
 *     checklist reads `features`);
 *   - no secret reaches client code: this module is server-only and the build
 *     fails if a client component imports it.
 *
 * The site is built to run with NOTHING set (see Docs/Horyezon_Portfolio_Plan.md
 * §5, "Works before Neon and R2 exist"), so every value here is optional.
 */
import "server-only";

/** A trimmed variable, or undefined when it's unset or blank (Vercel can store ""). */
function read(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** The site's public origin, without a trailing slash. */
function resolveSiteUrl(): string {
  const explicit = read("NEXT_PUBLIC_SITE_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  // On Vercel, fall back to the production domain it assigns.
  const vercel = read("VERCEL_PROJECT_PRODUCTION_URL");
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const env = {
  siteUrl: resolveSiteUrl(),
  isProduction: process.env.NODE_ENV === "production",
  /** Running on Vercel (set there at build and at runtime). */
  isVercel: Boolean(read("VERCEL")),

  /** Neon: the pooled URL (runtime). DIRECT_URL is only read by prisma.config.ts. */
  databaseUrl: read("DATABASE_URL"),

  /** The one admin account, and the secret that signs its session cookie. */
  auth: {
    secret: read("AUTH_SECRET"),
    adminEmail: read("ADMIN_EMAIL")?.toLowerCase(),
    /** "scrypt:…" from `yarn admin:password` (never a plain password). */
    adminPasswordHash: read("ADMIN_PASSWORD_HASH"),
  },

  /** Cloudflare R2 (S3-compatible). All five are needed for uploads. */
  r2: {
    accountId: read("R2_ACCOUNT_ID"),
    accessKeyId: read("R2_ACCESS_KEY_ID"),
    secretAccessKey: read("R2_SECRET_ACCESS_KEY"),
    bucket: read("R2_BUCKET"),
    publicUrl: read("R2_PUBLIC_URL")?.replace(/\/+$/, ""),
  },

  /**
   * Ask Rye: Groq by default; any OpenAI-compatible Chat Completions API works.
   * The model is chosen in Admin → Ask Rye (a product choice, not a secret).
   */
  ai: {
    apiKey: read("AI_API_KEY") ?? read("GROQ_API_KEY"),
    baseUrl: (read("AI_BASE_URL") ?? "https://api.groq.com/openai/v1").replace(/\/+$/, ""),
    /** Optional second provider, tried when the first fails. */
    fallback: {
      apiKey: read("AI_FALLBACK_API_KEY"),
      baseUrl: read("AI_FALLBACK_BASE_URL")?.replace(/\/+$/, ""),
      model: read("AI_FALLBACK_MODEL"),
    },
  },

  /**
   * The Museum Room's live server (workers/horyezon-live, a Cloudflare Worker):
   * its address and the secret it shares with this site (its SECRET_HORYEZON).
   * Both server-side only; without them Multiplayer stays off for visitors.
   */
  live: {
    url: read("MUSEUM_LIVE_URL")?.replace(/\/+$/, ""),
    secret: read("MUSEUM_LIVE_SECRET"),
  },

  /** Contact form email alerts through Resend (optional: messages are always saved). */
  email: {
    resendApiKey: read("RESEND_API_KEY"),
    from: read("CONTACT_FROM_EMAIL"),
    notifyTo: read("CONTACT_NOTIFY_EMAIL"),
  },

  /**
   * The admin's sign-in email (v1.10, lib/mail.ts): Gmail with an app
   * password sends the "Email a code" codes and the security alerts. Separate
   * from Resend above, which only sends the contact form's alerts.
   */
  gmail: {
    user: read("GMAIL_USER"),
    appPassword: read("GMAIL_APP_PASSWORD"),
  },

  /**
   * Text a code (SMS, v1.12, lib/sms.ts) through Semaphore: the API key from
   * the owner's account turns it on. The sender name is optional (the
   * account's registered one otherwise); the URL is for local tests only.
   */
  semaphore: {
    apiKey: read("SEMAPHORE_API_KEY"),
    senderName: read("SEMAPHORE_SENDER_NAME"),
    apiUrl: (read("SEMAPHORE_API_URL") ?? "https://api.semaphore.co/api/v4").replace(/\/+$/, ""),
  },

  /** Protects /api/cron/* (Vercel Cron sends it as a Bearer token). */
  cronSecret: read("CRON_SECRET"),

  /**
   * STATUS_CHECKS="off" stops the site from requesting the products' URLs
   * (the status page, the home terminal, the cron). For runs that shouldn't
   * touch production: local builds, CI, preview deployments.
   */
  statusChecks: read("STATUS_CHECKS") !== "off",

  /**
   * True while `next build` prerenders the pages: nothing should reach out to
   * the products then (lib/status, and the products' maintenance feeds).
   */
  // A getter, read when asked: the phase is the running process's, not the module's first load.
  get building(): boolean {
    return read("NEXT_PHASE") === "phase-production-build";
  },

  /** Lets scripts and CI call the admin API with an `x-api-key` header (optional). */
  apiSecretKey: read("API_SECRET_KEY"),

  /** Salt for hashing visitor IPs before they're stored or rate-limited. */
  ipHashSalt: read("IP_HASH_SALT") ?? read("AUTH_SECRET") ?? "horyezon-dev-salt",

  /**
   * What's running: shown in the footer and Admin → System. BUILD_TIME and
   * BUILD_COMMIT come from next.config.ts `env`, which Next.js inlines at
   * build time, so they must be read as plain `process.env.X` (a dynamic
   * lookup like read("BUILD_TIME") would find nothing at runtime).
   */
  build: {
    commit: read("VERCEL_GIT_COMMIT_SHA") ?? (process.env.BUILD_COMMIT || undefined),
    branch: read("VERCEL_GIT_COMMIT_REF"),
    environment: read("VERCEL_ENV") ?? process.env.NODE_ENV ?? "development",
    time: process.env.BUILD_TIME || undefined,
    region: read("VERCEL_REGION"),
  },
} as const;

/** What's switched on. Each flag is true only when every variable it needs is set. */
export const features = {
  database: Boolean(env.databaseUrl),
  admin: Boolean(env.auth.secret && env.auth.adminEmail && env.auth.adminPasswordHash),
  uploads: Boolean(
    env.r2.accountId && env.r2.accessKeyId && env.r2.secretAccessKey && env.r2.bucket && env.r2.publicUrl
  ),
  ai: Boolean(env.ai.apiKey),
  emailAlerts: Boolean(env.email.resendApiKey && env.email.from && env.email.notifyTo),
  signInEmail: Boolean(env.gmail.user && env.gmail.appPassword),
  /** Texted sign-in codes (v1.12): SEMAPHORE_API_KEY is set. */
  sms: Boolean(env.semaphore.apiKey),
  cron: Boolean(env.cronSecret),
  apiKey: Boolean(env.apiSecretKey && env.apiSecretKey.length >= 24),
  /** The live server is set up: an http(s) address and a secret of 16+ characters (the Worker refuses shorter). */
  live: Boolean(env.live.url && /^https?:\/\//.test(env.live.url) && env.live.secret && env.live.secret.length >= 16),
} as const;

export type FeatureName = keyof typeof features;

/** Every variable the app reads (mirrors .env.example), grouped for Admin → System. */
const KNOWN_VARIABLES: Array<[group: string, names: string[]]> = [
  ["Site", ["NEXT_PUBLIC_SITE_URL"]],
  ["Database", ["DATABASE_URL", "DIRECT_URL"]],
  ["Admin", ["AUTH_SECRET", "ADMIN_EMAIL", "ADMIN_PASSWORD_HASH", "API_SECRET_KEY"]],
  ["Media (R2)", ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"]],
  ["Ask Rye", ["GROQ_API_KEY", "AI_API_KEY", "AI_BASE_URL", "AI_FALLBACK_API_KEY", "AI_FALLBACK_BASE_URL", "AI_FALLBACK_MODEL"]],
  ["Museum multiplayer", ["MUSEUM_LIVE_URL", "MUSEUM_LIVE_SECRET"]],
  ["Email alerts", ["RESEND_API_KEY", "CONTACT_FROM_EMAIL", "CONTACT_NOTIFY_EMAIL"]],
  ["Sign-in email (Gmail)", ["GMAIL_USER", "GMAIL_APP_PASSWORD"]],
  ["Sign-in texts (Semaphore)", ["SEMAPHORE_API_KEY", "SEMAPHORE_SENDER_NAME"]],
  ["Ops", ["CRON_SECRET", "IP_HASH_SALT", "STATUS_CHECKS"]],
];

/**
 * Which variables are set, by NAME only: values never leave this module.
 * Admin → System shows this so a missing variable is easy to spot.
 */
export function variablePresence(): Array<{ group: string; name: string; set: boolean }> {
  return KNOWN_VARIABLES.flatMap(([group, names]) => names.map((name) => ({ group, name, set: Boolean(read(name)) })));
}
