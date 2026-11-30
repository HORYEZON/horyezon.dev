/**
 * lib/http.ts — small helpers every API route uses.
 *
 *   clientIp(request)      best-effort visitor IP (Vercel sets x-forwarded-for)
 *   hashIp(ip)             salted SHA-256: what gets stored, never the IP itself
 *   isSameOrigin(request)  rejects writes posted from other websites
 *   readJson(request, schema)  parse + validate a JSON body with Zod
 *   apiError(error)        maps known errors to clear JSON responses
 */
import "server-only";
import { createHash } from "node:crypto";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { DatabaseUnavailableError } from "@/lib/db";
import { env } from "@/lib/env";

/** Best-effort client IP. Locally every request is one host, which is correct. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/** A salted hash of an IP: enough to rate-limit and spot repeats, useless to anyone else. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${env.ipHashSalt}:${ip}`).digest("hex").slice(0, 32);
}

/**
 * True when a write comes from this site's own pages. Browsers always send
 * Origin on POST/PUT/DELETE; a missing one (curl, scripts) is allowed, since
 * those still face validation and rate limits.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** A JSON error response: { error } plus any extra fields (e.g. field errors). */
export function jsonError(status: number, error: string, extra?: Record<string, unknown>): Response {
  return Response.json({ error, ...extra }, { status });
}

/** An error that already knows its HTTP status. apiError() answers with it (plus `extra` fields). */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra?: Record<string, unknown>
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** Thrown by readJson when the body isn't valid; apiError turns it into a 400. */
export class BadRequestError extends HttpError {
  constructor(
    message: string,
    readonly fieldErrors?: Record<string, string[] | undefined>
  ) {
    super(400, message);
    this.name = "BadRequestError";
  }
}

/**
 * Parses a JSON body and validates it. Throws BadRequestError on bad input.
 * Returns the schema's OUTPUT type (defaults applied, transforms run).
 */
export async function readJson<S extends ZodTypeAny>(request: Request, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new BadRequestError("The request body must be JSON.");
  }
  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      // A rule about the whole body ("End with the visitor's question.") says
      // more than the generic line; field problems come back per field.
      const { formErrors, fieldErrors } = error.flatten();
      throw new BadRequestError(formErrors[0] ?? "Some fields need another look.", fieldErrors);
    }
    throw error;
  }
}

/** Turns an error thrown in a route into the right response (and logs the unexpected ones). */
export function apiError(error: unknown): Response {
  if (error instanceof BadRequestError) {
    return jsonError(400, error.message, error.fieldErrors ? { fieldErrors: error.fieldErrors } : undefined);
  }
  if (error instanceof HttpError) {
    return jsonError(error.status, error.message, error.extra);
  }
  if (error instanceof DatabaseUnavailableError) {
    return jsonError(503, error.message);
  }
  console.error("[api] unexpected error", error);
  return jsonError(500, "Something went wrong on our side. Please try again.");
}
