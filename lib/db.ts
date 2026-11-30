/**
 * lib/db.ts — the Prisma client, or `null` when there's no database.
 *
 * The site is built to run before Neon exists (plan §5), so code never assumes
 * a database. Two ways to use it:
 *
 *   withFallback("projects", (db) => db.project.findMany(), () => builtIn)
 *     → for READS that have a built-in answer. Returns the fallback when
 *       there's no database OR the query fails (Neon asleep, schema not
 *       pushed yet). This is what keeps the public site up no matter what.
 *
 *   requireDb()
 *     → for WRITES. Throws DatabaseUnavailableError, which API routes turn
 *       into a clear 503 ("Connect Neon to …").
 *
 * Connection: `@prisma/adapter-pg` over Neon's POOLED URL (DATABASE_URL), the
 * same adapter kalamari.arts and KStudio use (ported from kalamari's
 * lib/prisma.ts).
 */
import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { env } from "@/lib/env";

function createClient(connectionString: string): PrismaClient {
  const adapter = new PrismaPg({
    connectionString,
    // Serverless functions are short-lived: keep each one's pool small.
    max: 5,
    // A suspended Neon compute can take a few seconds to wake up.
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter, log: env.isProduction ? ["error"] : ["warn", "error"] });
}

// In development, Next.js reloads modules on every edit; keeping the client on
// globalThis stops each reload from opening a new pool.
const globalForDb = globalThis as unknown as { horyezonDb?: PrismaClient };

/** The database client, or null when DATABASE_URL isn't set. */
export const db: PrismaClient | null = env.databaseUrl
  ? (globalForDb.horyezonDb ??= createClient(env.databaseUrl))
  : null;

/** Thrown by requireDb() when there's no database. API routes map it to 503. */
export class DatabaseUnavailableError extends Error {
  constructor(message = "The database isn't connected yet. Set DATABASE_URL (Neon) to enable this.") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

/** The database client, for writes. Throws DatabaseUnavailableError when there isn't one. */
export function requireDb(): PrismaClient {
  if (!db) throw new DatabaseUnavailableError();
  return db;
}

/**
 * A read with a built-in answer. The fallback is used when there's no
 * database, or when the query throws (logged, so it shows in Vercel's logs).
 */
export async function withFallback<T>(
  label: string,
  read: (client: PrismaClient) => Promise<T>,
  fallback: () => T
): Promise<T> {
  if (!db) return fallback();
  try {
    return await read(db);
  } catch (error) {
    console.error(`[db] "${label}" failed; serving built-in content instead.`, error);
    return fallback();
  }
}
