/**
 * lib/openapi.ts — the OpenAPI 3 description of every API route.
 *
 * Served at GET /api/openapi.json (admin only) and shown by the Swagger UI at
 * /admin/api-docs. Structure ported from kalamari.arts. House rule: a new or
 * changed route under app/api/ updates this file in the same change.
 *
 * Admin routes are described by `adminPaths()` in lib/admin/openapi.ts, which
 * builds them from the resource registry, so they can't drift from the code.
 */
import type { OpenAPIV3 } from "openapi-types";

// ─── Shared fragments ─────────────────────────────────────────────────────────

export const errorResponse = (description: string): OpenAPIV3.ResponseObject => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string" },
          fieldErrors: {
            type: "object",
            additionalProperties: { type: "array", items: { type: "string" } },
            description: "Per-field messages (400 only)",
          },
        },
      },
    },
  },
});

export const okResponse: OpenAPIV3.ResponseObject = {
  description: "Done",
  content: {
    "application/json": {
      schema: { type: "object", properties: { ok: { type: "boolean", example: true } } },
    },
  },
};

/** Admin endpoints accept the session cookie or the x-api-key header. */
export const adminSecurity: OpenAPIV3.SecurityRequirementObject[] = [{ sessionCookie: [] }, { apiKey: [] }];

// ─── Public routes ────────────────────────────────────────────────────────────

const publicPaths: OpenAPIV3.PathsObject = {
  "/contact": {
    post: {
      tags: ["Public"],
      summary: "Send a message from the contact form",
      description:
        "Saved to Admin → Messages, with an optional email alert. Spam signals (the `website` honeypot filled, or sent less than 3 seconds after `startedAt`) get `{ ok: true }` without being saved. Rate limit: 5 per 10 minutes per visitor.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name", "email", "message", "startedAt"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 100 },
                email: { type: "string", format: "email" },
                company: { type: "string", maxLength: 120 },
                topic: { type: "string", description: "One of TOPIC_OPTIONS in lib/contact.ts" },
                budget: { type: "string", description: "One of BUDGET_OPTIONS in lib/contact.ts" },
                message: { type: "string", minLength: 20, maxLength: 5000 },
                website: { type: "string", maxLength: 0, description: "Honeypot: leave empty" },
                startedAt: { type: "integer", description: "Date.now() when the form was shown" },
              },
            },
          },
        },
      },
      responses: {
        "200": okResponse,
        "400": errorResponse("Invalid fields"),
        "403": errorResponse("Sent from another website"),
        "429": errorResponse("Too many messages; see Retry-After"),
        "503": errorResponse("The database isn't connected yet"),
      },
    },
  },
};

// ─── The document ─────────────────────────────────────────────────────────────

export function buildOpenApiSpec(extraPaths: OpenAPIV3.PathsObject = {}): OpenAPIV3.Document {
  return {
    openapi: "3.0.3",
    info: {
      title: "horyezon.dev API",
      version: "1.0.0",
      description:
        "The API behind horyezon.dev. Public routes need nothing. Admin routes need the session cookie (sign in at /admin/login) or the `x-api-key` header (`API_SECRET_KEY`).",
    },
    servers: [{ url: "/api", description: "This deployment" }],
    components: {
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "authjs.session-token",
          description: "Set by signing in at /admin/login (`__Secure-authjs.session-token` on HTTPS)",
        },
        apiKey: {
          type: "apiKey",
          in: "header",
          name: "x-api-key",
          description: "The `API_SECRET_KEY` environment variable, for scripts and CI",
        },
      },
    },
    paths: { ...publicPaths, ...extraPaths },
  };
}
