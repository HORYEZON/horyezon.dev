/**
 * lib/status/health.ts — this site's own health.
 *
 * Used by GET /api/health (for outside monitors), by the status page's row
 * for this site, and by Admin → System's database check. The site is checked
 * from inside rather than over HTTP: if this code runs, the site is serving;
 * what can still fail is the database. When it does, the public pages keep
 * working on the built-in content, so that's "degraded", not "down".
 */
import "server-only";
import packageJson from "@/package.json";
import { db } from "@/lib/db";
import { env, features } from "@/lib/env";
import { SELF, type CheckResult } from "./types";

export async function pingDatabase(): Promise<{ ok: boolean; ms: number; error?: string }> {
  const started = Date.now();
  try {
    await db!.$queryRaw`SELECT 1`;
    return { ok: true, ms: Date.now() - started };
  } catch (error) {
    return { ok: false, ms: Date.now() - started, error: error instanceof Error ? error.message.split("\n")[0] : String(error) };
  }
}

export type HealthReport = {
  status: "ok" | "degraded";
  version: string;
  commit: string | null;
  builtAt: string | null;
  environment: string;
  region: string | null;
  /** off: no database configured (the site serves its built-in content). */
  database: "ok" | "off" | "error";
  databaseMs: number | null;
};

export async function healthReport(): Promise<HealthReport> {
  const database = features.database ? await pingDatabase() : null;
  return {
    status: database && !database.ok ? "degraded" : "ok",
    version: packageJson.version,
    commit: env.build.commit ?? null,
    builtAt: env.build.time ?? null,
    environment: env.build.environment,
    region: env.build.region ?? null,
    database: database ? (database.ok ? "ok" : "error") : "off",
    databaseMs: database?.ms ?? null,
  };
}

/** This site's row on the status page. Its time is the database's round trip. */
export async function selfCheck(now: Date = new Date()): Promise<CheckResult> {
  const database = features.database ? await pingDatabase() : null;
  return {
    target: SELF,
    url: null,
    ok: !database || database.ok,
    statusCode: null,
    latencyMs: database?.ms ?? null,
    error: database && !database.ok ? "Database unreachable: serving the built-in content" : null,
    checkedAt: now.toISOString(),
  };
}
