/**
 * lib/admin/openapi.ts — the admin API's OpenAPI paths, built from the
 * resource registry so the docs can't drift from the routes.
 *
 * lib/openapi.ts holds the public routes and assembles the full document.
 */
import type { OpenAPIV3 } from "openapi-types";
import { adminSecurity, errorResponse, okResponse } from "@/lib/openapi";
import { RESOURCES, type Field, type ResourceDef } from "./resources";

function fieldToSchema(field: Field): OpenAPIV3.SchemaObject {
  const base = (schema: OpenAPIV3.SchemaObject): OpenAPIV3.SchemaObject => ({
    ...schema,
    description: field.help ?? field.label,
    ...(field.nullable ? { nullable: true } : {}),
    ...(field.readOnly ? { readOnly: true } : {}),
  });
  switch (field.type) {
    case "boolean":
      return base({ type: "boolean" });
    case "number":
      return base({ type: "integer" });
    case "date":
      return base({ type: "string", format: "date", example: "2026-11-30" });
    case "url":
    case "image":
      return base({ type: "string", format: "uri" });
    case "email":
      return base({ type: "string", format: "email" });
    case "select":
    case "icon":
      return base({ type: "string", enum: (field.options ?? []).map((option) => option.value) });
    case "color":
      return base({ type: "string", pattern: "^#[0-9a-fA-F]{6}$", example: "#7AD6FA" });
    case "tags":
    case "list":
    case "images":
      return base({ type: "array", items: { type: "string" } });
    case "details":
      return base({ type: "object", additionalProperties: true });
    case "metrics":
      return base({
        type: "array",
        items: { type: "object", required: ["label", "value"], properties: { label: { type: "string" }, value: { type: "string" } } },
      });
    default:
      return base({ type: "string" });
  }
}

function inputSchema(resource: ResourceDef, partial: boolean): OpenAPIV3.SchemaObject {
  const writable = resource.fields.filter((field) => !field.readOnly);
  return {
    type: "object",
    properties: Object.fromEntries(writable.map((field) => [field.name, fieldToSchema(field)])),
    ...(partial ? {} : { required: writable.filter((field) => field.required).map((field) => field.name) }),
  };
}

const rowSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  description: "The stored row: every field, plus id, createdAt, updatedAt and deletedAt",
  additionalProperties: true,
};

const json = (schema: OpenAPIV3.SchemaObject) => ({ "application/json": { schema } });

const idParam: OpenAPIV3.ParameterObject = { name: "id", in: "path", required: true, schema: { type: "string" } };

function resourcePaths(resource: ResourceDef): OpenAPIV3.PathsObject {
  const tags = [`Admin · ${resource.label}`];
  const base = `/admin/${resource.key}`;
  const common = { security: adminSecurity, tags };
  const errors = {
    "400": errorResponse("Invalid fields"),
    "401": errorResponse("Not signed in / bad API key"),
    "404": errorResponse("Not found"),
    "503": errorResponse("The database isn't connected yet"),
  };

  const paths: OpenAPIV3.PathsObject = {
    [base]: {
      get: {
        ...common,
        summary: `List ${resource.label.toLowerCase()}`,
        description: `${resource.description} Drafts included; the Trash only with ?trash=1. Without a database, the built-in content (source: "built-in").`,
        parameters: [{ name: "trash", in: "query", schema: { type: "string", enum: ["1"] } }],
        responses: {
          "200": {
            description: "The rows",
            content: json({
              type: "object",
              properties: { rows: { type: "array", items: rowSchema }, source: { type: "string", enum: ["database", "built-in"] } },
            }),
          },
          ...errors,
        },
      },
      ...(resource.creatable
        ? {
            post: {
              ...common,
              summary: `Add a ${resource.singular.toLowerCase()}`,
              requestBody: { required: true, content: json(inputSchema(resource, false)) },
              responses: { "201": { description: "Created", content: json({ type: "object", properties: { row: rowSchema } }) }, ...errors, "409": errorResponse("A unique field is taken") },
            },
          }
        : {}),
    },
    [`${base}/{id}`]: {
      get: { ...common, summary: `One ${resource.singular.toLowerCase()}`, parameters: [idParam], responses: { "200": { description: "The row", content: json({ type: "object", properties: { row: rowSchema } }) }, ...errors } },
      patch: {
        ...common,
        summary: `Update a ${resource.singular.toLowerCase()}`,
        description: "Only the fields sent are changed.",
        parameters: [idParam],
        requestBody: { required: true, content: json(inputSchema(resource, true)) },
        responses: { "200": { description: "Updated", content: json({ type: "object", properties: { row: rowSchema } }) }, ...errors },
      },
      delete: {
        ...common,
        summary: `Move a ${resource.singular.toLowerCase()} to the Trash`,
        description: "With ?permanent=1, deletes for good: only a row already in the Trash.",
        parameters: [idParam, { name: "permanent", in: "query", schema: { type: "string", enum: ["1"] } }],
        responses: { "200": okResponse, ...errors, "409": errorResponse("Not in the Trash yet") },
      },
    },
    [`${base}/{id}/restore`]: {
      post: { ...common, summary: `Restore a ${resource.singular.toLowerCase()} from the Trash`, parameters: [idParam], responses: { "200": { description: "Restored", content: json({ type: "object", properties: { row: rowSchema } }) }, ...errors } },
    },
  };

  if (resource.sortable) {
    paths[`${base}/reorder`] = {
      post: {
        ...common,
        summary: `Reorder ${resource.label.toLowerCase()}`,
        requestBody: { required: true, content: json({ type: "object", required: ["ids"], properties: { ids: { type: "array", items: { type: "string" } } } }) },
        responses: { "200": okResponse, ...errors },
      },
    };
  }
  return paths;
}

const otherPaths: OpenAPIV3.PathsObject = {
  "/admin/settings": {
    get: { security: adminSecurity, tags: ["Admin · Settings"], summary: "The site settings", responses: { "200": { description: "{ settings, source }" }, "401": errorResponse("Not signed in") } },
    put: {
      security: adminSecurity,
      tags: ["Admin · Settings"],
      summary: "Save the site settings",
      description: "The whole document, validated strictly (lib/content/site.ts). Field errors come back keyed by path, e.g. `person.email`.",
      requestBody: { required: true, content: json({ type: "object", additionalProperties: true }) },
      responses: { "200": { description: "{ settings }" }, "400": errorResponse("Invalid settings"), "503": errorResponse("The database isn't connected yet") },
    },
    patch: {
      security: adminSecurity,
      tags: ["Admin · Settings"],
      summary: "Save some sections of the site settings",
      description:
        "Top-level sections only (`brand`, `person`, `availability`, `socials`, `seo`, `home`, `features`, `assistant`, `logo`, `entrance`, `hero`, `live`, `museum`, `maintenance`, `work`). An object section is merged field by field with the stored one, so send only the fields to change (`{ person: { title } }` keeps the rest of `person`); a list (`socials`) is replaced whole. Sections not sent stay as they are. The merged document is validated like PUT.",
      requestBody: { required: true, content: json({ type: "object", additionalProperties: true, example: { person: { title: "Software Full-Stack AI Engineer" }, hero: { effect: "retype", letterMs: 80 } } }) },
      responses: { "200": { description: "{ settings }" }, "400": errorResponse("Invalid settings or an unknown section"), "503": errorResponse("The database isn't connected yet") },
    },
  },
  "/admin/assistant": {
    get: {
      security: adminSecurity,
      tags: ["Admin · Ask Rye"],
      summary: "Ask Rye: connection, the last 14 days of usage and recent conversations",
      description: "Its settings are the `assistant` section of /admin/settings.",
      responses: { "200": { description: "{ connected, providers, usage, conversations }" }, "401": errorResponse("Not signed in") },
    },
  },
  "/admin/assistant/test": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Ask Rye"],
      summary: "Ask the AI provider for a one-word reply",
      description: "Tests the key and the model. `model` defaults to the saved one, so a new model can be tried before saving it.",
      requestBody: { content: json({ type: "object", properties: { model: { type: "string", example: "openai/gpt-oss-20b" } } }) },
      responses: {
        "200": { description: "{ ok, ms, provider?, reply?, error? }: ok false carries the provider's error" },
        "400": errorResponse("Not a model id"),
        "503": errorResponse("No AI key is set"),
      },
    },
  },
  "/admin/releases/sync": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Ship log"],
      summary: "Copy the products' release notes into the ship log now",
      description:
        "The daily `releases` job, run on demand. For each project with a release notes feed: fetches its published notes, and adds or updates the ones changed since the last sync. Releases edited here or in the Trash are left alone. A product that can't be reached has an `error` in its result; the request still answers 200.",
      responses: {
        "200": {
          description: "{ projects: [{ project, notes, changed, created, updated, unchanged, skipped, dropped, error? }], changed }",
        },
        "401": errorResponse("Not signed in"),
        "503": errorResponse("The database isn't connected yet"),
      },
    },
  },
  "/admin/multiplayer": {
    get: {
      security: adminSecurity,
      tags: ["Admin · Multiplayer"],
      summary: "The Museum Room's multiplayer settings, and whether its live server is set up",
      responses: { "200": { description: "{ config, serverReady }" }, "401": errorResponse("Not signed in") },
    },
    patch: {
      security: adminSecurity,
      tags: ["Admin · Multiplayer"],
      summary: "Save the multiplayer settings and push them to the live server",
      description:
        "Any of: `enabled`, `chat`, `bubbles`, `thirdPerson`, `cap` (2–100), `slowModeSeconds` (1–30), `useDefaultWords`, `blockedWords`, `allowedWords` (up to 500 each, 40 characters a word), `hideLinks`. Out-of-range numbers are brought into range and word lists are cleaned. Saved as the `live` section of the site settings, then pushed: chat on/off and the word lists apply at once, and turning Multiplayer off disconnects everyone. `pushed: false` (with `pushError`) when the live server couldn't be reached; it gets the settings again on the next status read.",
      requestBody: { required: true, content: json({ type: "object", additionalProperties: true, example: { enabled: true, chat: true, blockedWords: ["pangit ka"] } }) },
      responses: {
        "200": { description: "{ config, serverReady, pushed, pushError }" },
        "400": errorResponse("Not an object"),
        "401": errorResponse("Not signed in"),
        "503": errorResponse("The database isn't connected yet"),
      },
    },
  },
  "/admin/multiplayer/status": {
    get: {
      security: adminSecurity,
      tags: ["Admin · Multiplayer"],
      summary: "Who is in the Museum Room now, and the last chat lines",
      description: "Read from the live server. If it holds older settings than the site, they're pushed again first (`resynced`).",
      responses: { "200": { description: "{ serverReady, reachable, resynced?, error?, status: { enabled, count, visitors, chat, kicked } | null }" }, "401": errorResponse("Not signed in") },
    },
  },
  "/admin/multiplayer/moderate": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Multiplayer"],
      summary: "Remove a visitor, disconnect everyone, clear the chat, or let removed visitors back",
      requestBody: {
        required: true,
        content: json({
          type: "object",
          required: ["action"],
          properties: { action: { type: "string", enum: ["kick", "kickAll", "clearChat", "clearBans"] }, id: { type: "string", description: "The visitor's connection id (kick only)" } },
        }),
      },
      responses: {
        "200": { description: "{ ok, found }" },
        "400": errorResponse("Unknown action, or no visitor id"),
        "401": errorResponse("Not signed in"),
        "502": errorResponse("The live server didn't answer"),
      },
    },
  },
  "/admin/visitors": {
    put: {
      security: adminSecurity,
      tags: ["Admin · Dashboard"],
      summary: "Set the footer's visitor count",
      description: "E.g. to carry over a count from before. The footer shows it from the next page view.",
      requestBody: { required: true, content: json({ type: "object", required: ["count"], properties: { count: { type: "integer", minimum: 0, example: 1200 } } }) },
      responses: { "200": { description: "{ count }" }, "400": errorResponse("Not a whole number of zero or more"), "401": errorResponse("Not signed in"), "503": errorResponse("The database isn't connected yet") },
    },
  },
  "/admin/uploads": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Uploads"],
      summary: "Get a signed URL to upload one file to R2",
      requestBody: {
        required: true,
        content: json({
          type: "object",
          required: ["fileName", "contentType", "size"],
          properties: {
            fileName: { type: "string" },
            contentType: { type: "string", enum: ["image/webp", "image/jpeg", "image/png", "image/gif", "image/avif", "application/pdf", "video/mp4", "video/webm"] },
            size: { type: "integer", description: "Bytes (images ≤ 8 MB, PDFs ≤ 10 MB, videos ≤ 60 MB: the work cards' clips, v1.7)" },
            folder: { type: "string", enum: ["projects", "people", "resume", "misc"] },
          },
        }),
      },
      responses: {
        "200": { description: "PUT the file to uploadUrl with the same Content-Type and Cache-Control, then save publicUrl", content: json({ type: "object", properties: { uploadUrl: { type: "string" }, publicUrl: { type: "string" }, contentType: { type: "string" }, cacheControl: { type: "string" } } }) },
        "413": errorResponse("Too big"),
        "503": errorResponse("R2 isn't set up yet"),
      },
    },
  },
  "/admin/system": {
    get: { security: adminSecurity, tags: ["Admin · System"], summary: "Health checks, variables (set or not) and the running build", responses: { "200": { description: "{ checks, variables, build }" } } },
  },
  "/openapi.json": {
    get: { security: adminSecurity, tags: ["Admin · System"], summary: "This document", responses: { "200": { description: "OpenAPI 3.0" } } },
  },
  // v1.10 (kalamari.arts' Docs/Admin_LoginSecurity_120626.md): two-factor, the personal PIN and the sign-in's other ways in.
  "/auth/check-password": {
    post: {
      tags: ["Auth"],
      summary: "Check the admin password before signing in, and which second steps there are",
      description: "Never issues a session; auth.ts checks everything again. Wrong passwords count against the sign-in's 5 per 15 minutes.",
      requestBody: { required: true, content: json({ type: "object", required: ["email", "password"], properties: { email: { type: "string" }, password: { type: "string" } } }) },
      responses: {
        "200": { description: "{ ok, totpRequired, pinAvailable?, emailCodeAvailable?, emailHint? }" },
        "401": errorResponse("Wrong email or password"),
        "429": errorResponse("Too many wrong passwords"),
      },
    },
  },
  "/auth/email-code": {
    post: {
      tags: ["Auth"],
      summary: "Email a one-time sign-in code for the second step",
      description: "Re-checks the password, then mails a 6-digit code good for 10 minutes and once (Gmail; GMAIL_USER and GMAIL_APP_PASSWORD). One a minute, five an hour.",
      requestBody: { required: true, content: json({ type: "object", required: ["email", "password"], properties: { email: { type: "string" }, password: { type: "string" } } }) },
      responses: {
        "200": { description: "{ ok, sentTo, expiresInMinutes }" },
        "400": errorResponse("Two-factor is off, or no database"),
        "401": errorResponse("Wrong email or password"),
        "429": errorResponse("Too soon or too many"),
        "502": errorResponse("The email couldn't be sent"),
        "503": errorResponse("Email isn't set up"),
      },
    },
  },
  "/admin/security/totp/setup": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Start two-factor enrolment: a pending secret and its QR code",
      description: "A signed-in session only, never an API key, and (since v1.11) the password again. The secret stays pending, so a two-factor already on keeps working until …/verify.",
      requestBody: { required: true, content: json({ type: "object", required: ["password"], properties: { password: { type: "string" } } }) },
      responses: { "200": { description: "{ secret, qrCodeDataUrl }" }, "400": errorResponse("No password"), "401": errorResponse("Not signed in"), "403": errorResponse("Wrong password, API key or another site") },
    },
  },
  "/admin/security/totp/verify": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Finish enrolment with a current code; returns 10 recovery codes once",
      description: "Emails the admin (v1.11): two-factor turned on, or set up again on a new authenticator.",
      requestBody: { required: true, content: json({ type: "object", required: ["code"], properties: { code: { type: "string", pattern: "^\\d{6}$" } } }) },
      responses: { "200": { description: "{ ok, recoveryCodes }" }, "400": errorResponse("No setup started, or the code didn't match"), "401": errorResponse("Not signed in") },
    },
  },
  "/admin/security/totp/disable": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Turn two-factor off (the password again)",
      requestBody: { required: true, content: json({ type: "object", required: ["password"], properties: { password: { type: "string" } } }) },
      responses: { "200": { description: "{ ok }" }, "401": errorResponse("Not signed in"), "403": errorResponse("Wrong password, API key or another site") },
    },
  },
  "/admin/security/pin": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Set or change the personal PIN (the password again)",
      description: "6 to 8 digits, not one digit repeated and not a straight run; kept as an scrypt hash. Offered on the login page after three wrong codes; five wrong lock it for 15 minutes.",
      requestBody: { required: true, content: json({ type: "object", required: ["pin", "password"], properties: { pin: { type: "string", pattern: "^\\d{6,8}$" }, password: { type: "string" } } }) },
      responses: { "200": { description: "{ ok, pinSetAt }" }, "400": errorResponse("Not a usable PIN"), "403": errorResponse("Wrong password") },
    },
    delete: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Remove the personal PIN (the password again)",
      requestBody: { required: true, content: json({ type: "object", required: ["password"], properties: { password: { type: "string" } } }) },
      responses: { "200": { description: "{ ok }" }, "403": errorResponse("Wrong password") },
    },
  },
};

export function adminPaths(): OpenAPIV3.PathsObject {
  return Object.assign({}, ...RESOURCES.map(resourcePaths), otherPaths);
}
