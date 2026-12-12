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

/** The second step's routes prove the password again (v1.12). */
const PASSWORD_PROOF: OpenAPIV3.SchemaObject = { type: "object", required: ["email", "password"], properties: { email: { type: "string" }, password: { type: "string" } } };
/** A change to how the admin signs in: the password again. */
const PASSWORD_ONLY: OpenAPIV3.SchemaObject = { type: "object", required: ["password"], properties: { password: { type: "string" } } };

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
      summary: "Check the admin password before signing in, and what comes after it",
      description:
        "Never issues a session; auth.ts checks everything again. Wrong passwords count against the sign-in's 5 per 15 minutes. Since v1.12 `secondStep` is null when Admin → Security → Ways to sign in asks for nothing after the password; otherwise { layer, others, recovery, emailHint, phoneHint }.",
      requestBody: { required: true, content: json(PASSWORD_PROOF) },
      responses: {
        "200": { description: "{ ok, secondStep }" },
        "401": errorResponse("Wrong email or password"),
        "429": errorResponse("Too many wrong passwords"),
      },
    },
  },
  "/auth/email-code": {
    post: {
      tags: ["Auth"],
      summary: "Email a one-time sign-in code for the second step",
      description:
        "Re-checks the password, then mails a 6-digit code good for 10 minutes and once (Gmail; GMAIL_USER and GMAIL_APP_PASSWORD). One a minute, five an hour. Since v1.12 only while Email a code is the second layer or one of its other ways.",
      requestBody: { required: true, content: json(PASSWORD_PROOF) },
      responses: {
        "200": { description: "{ ok, sentTo, expiresInMinutes }" },
        "400": errorResponse("Email a code isn't switched on, or no database"),
        "401": errorResponse("Wrong email or password"),
        "429": errorResponse("Too soon or too many"),
        "502": errorResponse("The email couldn't be sent"),
        "503": errorResponse("Email isn't set up"),
      },
    },
  },
  // v1.12 (kalamari.arts' Docs/Admin_SignInMethods_121226.md): Ways to sign in, Face ID / fingerprint, and texted codes.
  "/auth/sms-code": {
    post: {
      tags: ["Auth"],
      summary: "Text a one-time sign-in code for the second step",
      description:
        "Re-checks the password, then texts a 6-digit code through Semaphore to the confirmed number (SEMAPHORE_API_KEY). Only while Text a code is the second layer or one of its other ways. One a minute, five an hour, 20 texts a day; 10 requests per 15 minutes per visitor.",
      requestBody: { required: true, content: json(PASSWORD_PROOF) },
      responses: {
        "200": { description: "{ ok, sentTo, expiresInMinutes }" },
        "400": errorResponse("Text a code isn't switched on, or no confirmed number"),
        "401": errorResponse("Wrong email or password"),
        "429": errorResponse("Too soon, too many, or the day's 20"),
        "502": errorResponse("The text couldn't be sent"),
        "503": errorResponse("Texts aren't set up"),
      },
    },
  },
  "/auth/passkey/options": {
    post: {
      tags: ["Auth"],
      summary: "Options for the device's Face ID / fingerprint prompt at sign-in",
      description:
        "{ mode: \"one-tap\" } for Sign in with Face ID / fingerprint (only while one-tap is on), or { email, password } for the second step (only while Fingerprint / Face ID is the layer or one of its other ways). Sets a 5-minute challenge cookie; never a session. 30 per 15 minutes per visitor.",
      requestBody: {
        required: true,
        content: json({ oneOf: [{ type: "object", required: ["mode"], properties: { mode: { type: "string", enum: ["one-tap"] } } }, PASSWORD_PROOF] }),
      },
      responses: {
        "200": { description: "{ options } (PublicKeyCredentialRequestOptionsJSON)" },
        "400": errorResponse("Not switched on, or no device added on this address"),
        "401": errorResponse("Wrong email or password"),
        "429": errorResponse("Too many requests"),
      },
    },
  },
  "/admin/security/sign-in-policy": {
    get: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Ways to sign in: the second layer after the password, the other ways, one-tap",
      responses: { "200": { description: "{ policy, saved, ready }" }, "401": errorResponse("Not signed in"), "403": errorResponse("An API key") },
    },
    put: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Save Ways to sign in (the password again)",
      description: "Refuses a layer, another way or one-tap that isn't set up. Emailed to the admin.",
      requestBody: {
        required: true,
        content: json({
          type: "object",
          required: ["policy", "password"],
          properties: {
            policy: {
              type: "object",
              required: ["password"],
              properties: {
                password: {
                  type: "object",
                  required: ["layer", "others", "oneTapPasskey"],
                  properties: {
                    layer: { type: "string", enum: ["none", "authenticator", "passkey", "pin", "sms", "email"] },
                    others: { type: "array", items: { type: "string", enum: ["authenticator", "passkey", "pin", "sms", "email"] } },
                    oneTapPasskey: { type: "boolean" },
                  },
                },
              },
            },
            password: { type: "string" },
          },
        }),
      },
      responses: {
        "200": { description: "{ ok, policy }" },
        "400": errorResponse("Not set up, or no password"),
        "403": errorResponse("Wrong password, API key or another site"),
        "429": errorResponse("Too many changes"),
      },
    },
  },
  "/admin/security/passkeys": {
    get: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "The Face ID / fingerprint devices",
      description: "`elsewhere`: added on another address of the site, where alone it works.",
      responses: { "200": { description: "{ passkeys: [{ id, name, createdAt, lastUsedAt, backedUp, elsewhere }], max }" }, "401": errorResponse("Not signed in") },
    },
  },
  "/admin/security/passkeys/register/options": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Start adding this device's Face ID / fingerprint (the password again)",
      description: "Sets a 5-minute challenge cookie. Up to 10 devices.",
      requestBody: { required: true, content: json(PASSWORD_ONLY) },
      responses: {
        "200": { description: "{ options } (PublicKeyCredentialCreationOptionsJSON)" },
        "400": errorResponse("No password, or 10 devices already"),
        "403": errorResponse("Wrong password"),
      },
    },
  },
  "/admin/security/passkeys/register/verify": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Save the device's answer to the prompt",
      description: "Checked against this browser's challenge; named from the device. Emailed to the admin.",
      requestBody: {
        required: true,
        content: json({ type: "object", required: ["response"], properties: { response: { type: "object", additionalProperties: true }, device: { type: "string", description: "The browser's Client Hints, as JSON" } } }),
      },
      responses: {
        "200": { description: "{ ok, passkey }" },
        "400": errorResponse("Expired challenge, or the answer didn't check out"),
        "409": errorResponse("This device is already added"),
      },
    },
  },
  "/admin/security/passkeys/{id}": {
    patch: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Rename a device",
      parameters: [idParam],
      requestBody: { required: true, content: json({ type: "object", required: ["name"], properties: { name: { type: "string", minLength: 1, maxLength: 60 } } }) },
      responses: { "200": { description: "{ ok, name }" }, "404": errorResponse("No such device") },
    },
    delete: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Remove a device (the password again)",
      description: "The last one can't go while Fingerprint / Face ID is the second layer; one-tap goes off with it. Emailed to the admin.",
      parameters: [idParam],
      requestBody: { required: true, content: json(PASSWORD_ONLY) },
      responses: {
        "200": { description: "{ ok, oneTapTurnedOff }" },
        "403": errorResponse("Wrong password"),
        "404": errorResponse("No such device"),
        "409": errorResponse("It's the second layer"),
      },
    },
  },
  "/admin/security/phone": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Add or change the phone for texted codes, and text a code to confirm it (the password again)",
      description: "Philippine mobiles only. A confirmed number can't change while Text a code is the second layer.",
      requestBody: { required: true, content: json({ type: "object", required: ["phone", "password"], properties: { phone: { type: "string", example: "0917 123 4567" }, password: { type: "string" } } }) },
      responses: {
        "200": { description: "{ ok, phoneHint, sent, expiresInMinutes? | error?, retryAfterSec? }" },
        "400": errorResponse("Not a PH mobile, or the same number"),
        "403": errorResponse("Wrong password"),
        "409": errorResponse("It's the second layer"),
        "503": errorResponse("Texts aren't set up"),
      },
    },
    delete: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Remove the phone (the password again)",
      requestBody: { required: true, content: json(PASSWORD_ONLY) },
      responses: { "200": { description: "{ ok }" }, "403": errorResponse("Wrong password"), "404": errorResponse("No number"), "409": errorResponse("It's the second layer") },
    },
  },
  "/admin/security/phone/verify": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Confirm the number with the texted code, or text a new one",
      requestBody: {
        required: true,
        content: json({
          oneOf: [
            { type: "object", required: ["code"], properties: { code: { type: "string", pattern: "^\\d{6}$" } } },
            { type: "object", required: ["resend"], properties: { resend: { type: "boolean", enum: [true] } } },
          ],
        }),
      },
      responses: {
        "200": { description: "{ ok, phoneHint } | { ok, sent, expiresInMinutes }" },
        "400": errorResponse("Wrong or expired code, no number, or already confirmed"),
        "409": errorResponse("The number changed"),
        "429": errorResponse("Too soon, too many, or the day's 20"),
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
      responses: {
        "200": { description: "{ ok }" },
        "401": errorResponse("Not signed in"),
        "403": errorResponse("Wrong password, API key or another site"),
        "409": errorResponse("The authenticator is the second layer (v1.12)"),
      },
    },
  },
  "/admin/security/pin": {
    post: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Set or change the personal PIN (the password again)",
      description: "6 to 8 digits, not one digit repeated and not a straight run; kept as an scrypt hash. Asked as Ways to sign in says (the second layer, or under Try another way); five wrong lock it for 15 minutes.",
      requestBody: { required: true, content: json({ type: "object", required: ["pin", "password"], properties: { pin: { type: "string", pattern: "^\\d{6,8}$" }, password: { type: "string" } } }) },
      responses: { "200": { description: "{ ok, pinSetAt }" }, "400": errorResponse("Not a usable PIN"), "403": errorResponse("Wrong password") },
    },
    delete: {
      security: adminSecurity,
      tags: ["Admin · Security"],
      summary: "Remove the personal PIN (the password again)",
      requestBody: { required: true, content: json({ type: "object", required: ["password"], properties: { password: { type: "string" } } }) },
      responses: { "200": { description: "{ ok }" }, "403": errorResponse("Wrong password"), "409": errorResponse("The PIN is the second layer (v1.12)") },
    },
  },
};

export function adminPaths(): OpenAPIV3.PathsObject {
  return Object.assign({}, ...RESOURCES.map(resourcePaths), otherPaths);
}
