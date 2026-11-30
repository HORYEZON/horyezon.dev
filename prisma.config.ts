/**
 * prisma.config.ts — Prisma CLI configuration (Prisma 7).
 *
 * Schema commands (`yarn db:push`, `yarn db:studio`) connect with DIRECT_URL:
 * Neon's pooled endpoint (DATABASE_URL) can't run schema changes reliably.
 *
 * Reads process.env directly instead of Prisma's env() helper: env() THROWS
 * when a variable is missing, which would fail `prisma generate` (and so the
 * Vercel build) before Neon is set up. Same fix as KStudio's v0.1.
 */
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
