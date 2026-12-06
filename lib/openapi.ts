/**
 * lib/openapi.ts — the OpenAPI 3 description of every API route.
 *
 * Served at GET /api/openapi.json (admin only) and shown by the Swagger UI at
 * /admin/api-docs. Structure ported from kalamari.arts. House rule: a new or
 * changed route under app/api/ updates this file in the same change, and
 * lib/openapi.test.ts fails `yarn test` when a route is missing here (v1.4.1).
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
  "/assistant": {
    post: {
      tags: ["Ask Rye"],
      summary: "Ask one question; the answer streams back as plain text",
      description:
        "Send the conversation so far, ending with the visitor's question (≤ 500 characters). The answer comes from the site's own content. Same-origin only. Rate limits: 10 questions per 10 minutes and 60 a day per visitor, and a daily cap for everyone together (Admin → Ask Rye).",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["messages"],
              properties: {
                messages: {
                  type: "array",
                  maxItems: 60,
                  items: { type: "object", required: ["role", "content"], properties: { role: { type: "string", enum: ["user", "assistant"] }, content: { type: "string" } } },
                },
                conversationId: { type: "string", description: "The x-assistant-conversation header from an earlier answer" },
                page: { type: "string", description: "The page it was asked on, e.g. /work" },
              },
            },
          },
        },
      },
      responses: {
        "200": {
          description: "The answer, streamed. When chats are kept, the `x-assistant-conversation` header carries the id to send back with the next question.",
          content: { "text/plain": { schema: { type: "string" } } },
        },
        "400": errorResponse("No question, or one that's too long"),
        "403": errorResponse("Asked from another website"),
        "429": errorResponse("Too many questions (see retryAfter), or the chat is too long (reason: long)"),
        "503": {
          description: "Answer from the saved questions instead. `reason`: off, faq (saved answers only), unconfigured (no AI key), capped (today's cap reached) or unavailable (the provider failed; try again)",
          content: {
            "application/json": {
              schema: { type: "object", properties: { error: { type: "string" }, mode: { type: "string", enum: ["faq"] }, reason: { type: "string", enum: ["off", "faq", "unconfigured", "capped", "unavailable"] } } },
            },
          },
        },
      },
    },
  },
};

// ─── Ops ──────────────────────────────────────────────────────────────────────

const opsPaths: OpenAPIV3.PathsObject = {
  "/health": {
    get: {
      tags: ["Ops"],
      summary: "Is the site up, and its database?",
      description:
        "For uptime monitors. Always 200 while the site runs; `status` is `degraded` when the database is configured but unreachable (the public pages serve their built-in content meanwhile). Rate limit: 60 a minute.",
      responses: {
        "200": {
          description: "The health report",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  status: { type: "string", enum: ["ok", "degraded"] },
                  version: { type: "string", example: "0.8.0" },
                  commit: { type: "string", nullable: true },
                  builtAt: { type: "string", format: "date-time", nullable: true },
                  environment: { type: "string", example: "production" },
                  region: { type: "string", nullable: true },
                  database: { type: "string", enum: ["ok", "off", "error"] },
                  databaseMs: { type: "integer", nullable: true },
                },
              },
            },
          },
        },
        "429": errorResponse("Too many requests"),
      },
    },
  },
  "/visitors": {
    get: {
      tags: ["Site"],
      summary: "The footer's visitor count",
      description: "Read-only; cached for a minute at the CDN. 404 while the count is switched off (Settings → Features), 503 without a database.",
      responses: {
        "200": { description: "{ count }", content: { "application/json": { schema: { type: "object", properties: { count: { type: "integer" } } } } } },
        "404": errorResponse("The visitor count is switched off"),
        "503": errorResponse("No database"),
      },
    },
    post: {
      tags: ["Site"],
      summary: "Count this browser (once) and answer the total",
      description:
        "Called by the footer on each page view. A browser without the `hz_seen` cookie is counted and gets the cookie (2 years, HttpOnly); automated visitors (crawlers, link previews, Lighthouse, headless browsers) are never counted. Same site only; 30 a minute per address.",
      responses: {
        "200": { description: "{ count, counted }", content: { "application/json": { schema: { type: "object", properties: { count: { type: "integer" }, counted: { type: "boolean" } } } } } },
        "403": errorResponse("Not from this site"),
        "404": errorResponse("The visitor count is switched off"),
        "429": errorResponse("Too many requests"),
        "503": errorResponse("No database"),
      },
    },
  },
  "/museum/map": {
    get: {
      tags: ["Museum Room"],
      summary: "The M map: kalamari.arts' and scriptovernovel.music's open rooms",
      description:
        "Read from each site's own GET /api/digital-museum/map (cached 5 minutes here and at the CDN). Each room's `href` lands a visitor in it (`/gallery/museum?roomId=<id>`). A site that doesn't answer is `state: \"unreachable\"` with no rooms; a closed museum is `\"closed\"`.",
      responses: {
        "200": {
          description: "{ museums: [{ slug, name, accentColor, href, state, rooms: [{ id, name, roomType, floor, href }] }] }",
        },
      },
    },
  },
  "/museum-live/token": {
    post: {
      tags: ["Museum Room"],
      summary: "A ticket into the live Museum Room (multiplayer)",
      description:
        "Called by the Museum Room a moment after a visitor walks in with Multiplayer on (Admin → Multiplayer). Reads or sets the visitor's anonymous `hz_player` cookie (HttpOnly, signed, a year) and answers with the live server's WebSocket address, a one-hour signed token inside it. `{ enabled: false }` while Multiplayer is off or the live server isn't set up. Nothing is stored. Same site only; 30 a minute per visitor.",
      responses: {
        "200": {
          description: "{ enabled, url?, expiresAt? }",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  enabled: { type: "boolean" },
                  url: { type: "string", example: "wss://horyezon-live.example.workers.dev/ws/horyezon/museum?t=…" },
                  expiresAt: { type: "integer", description: "Unix milliseconds" },
                },
              },
            },
          },
        },
        "403": errorResponse("Not from this site"),
        "429": errorResponse("Too many requests"),
      },
    },
  },
  "/museum-live/report": {
    post: {
      tags: ["Museum Room"],
      summary: "Report a line in the Museum Room's chat",
      description:
        "The line must be exactly as the live server sent it, with its signature, so a report can only quote what was really said. It arrives in Admin → Messages as a \"Museum chat report\" (with the email alert when set up); the same line reported again stays one message. Lines older than 6 hours can't be reported. Same site only; 10 per 10 minutes per visitor.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["line"],
              properties: {
                line: {
                  type: "object",
                  required: ["mid", "id", "name", "text", "at", "sig"],
                  properties: { mid: { type: "string" }, id: { type: "string" }, name: { type: "string" }, text: { type: "string" }, at: { type: "integer" }, sig: { type: "string" } },
                },
                reason: { type: "string", enum: ["rude", "inappropriate", "spam", "other"] },
                room: { type: "string", example: "Museum Room" },
              },
            },
          },
        },
      },
      responses: {
        "200": okResponse,
        "400": errorResponse("Not a line the live server sent, or too old"),
        "403": errorResponse("Not from this site"),
        "404": errorResponse("Multiplayer isn't set up"),
        "429": errorResponse("Too many requests"),
        "503": errorResponse("No database"),
      },
    },
  },
  "/cron/status": {
    get: {
      tags: ["Ops"],
      security: [{ cronSecret: [] }],
      summary: "Run the scheduled jobs",
      description:
        "Vercel Cron (daily) and GitHub Actions (every 30 minutes) call this. Jobs: `status` checks every product and this site and records the results, `history` deletes checks older than 90 days, `assistant` deletes Ask Rye conversations past their retention, `releases` copies the products' new and changed release notes into the ship log (a product that can't be reached is listed in `unreachable`, not a failure). Each runs on its own; the answer reports each, and is 500 if any failed.",
      responses: {
        "200": { description: "{ ranAt, results: { status, history, assistant, releases } }" },
        "401": errorResponse("Missing or wrong Bearer token"),
        "500": { description: "At least one job failed; its result has an `error`" },
        "503": errorResponse("CRON_SECRET isn't set"),
      },
    },
  },
};

// ─── Arcade ───────────────────────────────────────────────────────────────────

const gameParam: OpenAPIV3.ParameterObject = {
  name: "game",
  in: "path",
  required: true,
  schema: { type: "string", enum: ["pipeline-fix", "log-hunt", "pod-packer", "code-sprint", "guess-logo", "stack-sort", "pick-stack", "in-order"] },
};

const gamePaths: OpenAPIV3.PathsObject = {
  "/games/{game}/start": {
    post: {
      tags: ["Arcade"],
      summary: "Start a round",
      description:
        "Creates a server-side session. Answers `{ sessionId, seed }`. Log Hunt and Guess the Logo answer `{ sessionId, rounds }` and Where Does It Belong? `{ sessionId, items }` instead, and keep their answer keys on the server. Without a database: 503 (the browser plays offline), except the two logo games, which answer `{ sessionId: null, rounds|items, answers }` so the browser can play and score them itself. Rate limit: 30 a minute.",
      parameters: [gameParam],
      responses: {
        "200": { description: "The session", content: { "application/json": { schema: { type: "object", properties: { sessionId: { type: "string" }, seed: { type: "integer" }, rounds: { type: "array", items: { type: "object" } } } } } } },
        "404": errorResponse("No such game"),
        "429": errorResponse("Too many rounds"),
        "503": errorResponse("The database isn't connected yet"),
      },
    },
  },
  "/games/{game}/answer": {
    post: {
      tags: ["Arcade"],
      summary: "Log Hunt and Guess the Logo: judge one pick",
      description: "Rounds in order, once each. `line` is the pick's index (the log line, or the name); −1 means the round's time ran out.",
      parameters: [gameParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object", required: ["sessionId", "round", "line"], properties: { sessionId: { type: "string" }, round: { type: "integer" }, line: { type: "integer", minimum: -1 } } } } },
      },
      responses: {
        "200": { description: "The verdict", content: { "application/json": { schema: { type: "object", properties: { correct: { type: "boolean" }, answer: { type: "integer" } } } } } },
        "409": errorResponse("Round already answered"),
        "410": errorResponse("Session timed out"),
      },
    },
  },
  "/games/{game}/submit": {
    post: {
      tags: ["Arcade"],
      summary: "Finish a round and post the score",
      description:
        "`answer` per game: Pipeline Fix `{ turns: number[][] }` (taps per cell, per board), Pod Packer `{ placements: Record<podId, nodeId>[] }`, Code Sprint `{ typed: string }`, Log Hunt and Guess the Logo `{}` (their picks are already on the server), Where Does It Belong? `{ placements: Record<slug, \"frontend\"|\"backend\"|\"database\"|\"devops\"> }`, Pick the Stack `{ picks: number[5], reasons?: string[] }` (each reason ≤ 400 characters, graded 0–3 by the AI, or a flat 1 for a real sentence without it), Put It in Order `{ orders: string[][4] }`. The server rebuilds the puzzle from the session's seed, verifies the answer, times the round itself, then saves the score; Pick the Stack and Where Does It Belong? also answer a `review`. Rate limit: 20 a minute.",
      parameters: [gameParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object", required: ["sessionId", "name"], properties: { sessionId: { type: "string" }, name: { type: "string", description: "2–16 letters, numbers, spaces, . _ -" }, answer: { type: "object" } } } } },
      },
      responses: {
        "200": { description: "Saved", content: { "application/json": { schema: { type: "object", properties: { score: { type: "integer" }, rank: { type: "integer" }, details: { type: "object" }, review: { type: "array", items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" }, note: { type: "string" }, good: { type: "boolean" } } } } } } } } },
        "400": errorResponse("Bad name or answer shape"),
        "409": errorResponse("Already submitted"),
        "410": errorResponse("Session timed out"),
        "422": errorResponse("Not solved, or faster than a person can play"),
      },
    },
  },
  "/games/{game}/leaderboard": {
    get: {
      tags: ["Arcade"],
      summary: "The top ten",
      parameters: [gameParam],
      responses: {
        "200": {
          description: "Entries, best first",
          content: { "application/json": { schema: { type: "object", properties: { entries: { type: "array", items: { type: "object", properties: { name: { type: "string" }, score: { type: "integer" }, createdAt: { type: "string", format: "date-time" } } } } } } } },
        },
      },
    },
  },
};

// ─── The document ─────────────────────────────────────────────────────────────

/** How many operations (a method on a path) a document describes: the number Admin → Settings shows on its API Docs card. */
export function countOperations(spec: OpenAPIV3.Document): number {
  const methods = ["get", "put", "post", "delete", "options", "head", "patch", "trace"] as const;
  return Object.values(spec.paths).reduce((total, item) => total + methods.filter((method) => item?.[method]).length, 0);
}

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
        cronSecret: {
          type: "http",
          scheme: "bearer",
          description: "The `CRON_SECRET` environment variable (Vercel Cron sends it by itself)",
        },
      },
    },
    paths: { ...publicPaths, ...opsPaths, ...gamePaths, ...extraPaths },
  };
}
