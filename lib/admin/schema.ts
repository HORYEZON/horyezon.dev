/**
 * lib/admin/schema.ts — turns a resource's fields into a Zod schema.
 *
 * The schema both validates what the admin sends AND converts it into what
 * the database stores: "" → null for optional columns, "2026-11-30" → a Date,
 * a list's blank lines dropped. Used by the /api/admin routes; the form
 * sends the plain values it shows.
 *
 *   inputSchema(resource)                   for create (every writable field)
 *   inputSchema(resource, { partial: true }) for update (only what was sent)
 */
import { z, type ZodTypeAny } from "zod";
import { ICON_NAMES } from "@/lib/icons";
import type { Field, ResourceDef } from "./resources";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "" → null, so an emptied optional field clears its column. */
const emptyToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value);

/** A URL, or a path on this site ("/images/x.webp"). */
const urlLike = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => value.startsWith("/") || /^https?:\/\/\S+$/i.test(value), "Must be a full URL (https://…) or a path starting with /");

/** "YYYY-MM-DD" (what the date picker sends) → that day at 00:00 UTC. */
const day = z
  .string()
  .regex(DAY, "Use YYYY-MM-DD")
  .transform((value) => new Date(`${value}T00:00:00.000Z`))
  .refine((date) => !Number.isNaN(date.getTime()), "Not a real date");

function textSchema(field: Field, fallback: number): ZodTypeAny {
  const max = field.max ?? fallback;
  if (field.required) return z.string().trim().min(1, `${field.label} is required`).max(max);
  if (field.nullable) return z.preprocess(emptyToNull, z.string().trim().max(max).nullable());
  return z.string().trim().max(max);
}

function optional(field: Field, schema: ZodTypeAny): ZodTypeAny {
  return field.required ? schema : z.preprocess(emptyToNull, schema.nullable());
}

export function fieldSchema(field: Field): ZodTypeAny {
  switch (field.type) {
    case "details":
      // Read-only: never written from a form.
      return z.unknown();
    case "text":
      return textSchema(field, 300);
    case "textarea":
    case "markdown":
      return textSchema(field, 20000);
    case "email":
      return optional(field, z.string().trim().email("Must be an email address"));
    case "url":
    case "image":
      return optional(field, urlLike);
    case "number":
      return z.coerce
        .number()
        .int()
        .min(field.min ?? -1_000_000, field.min !== undefined ? `At least ${field.min}` : undefined)
        .max(field.max ?? 1_000_000, field.max !== undefined ? `At most ${field.max}` : undefined);
    case "boolean":
      return z.boolean();
    case "select": {
      const values = (field.options ?? []).map((option) => option.value);
      const schema = z.string().refine((value) => values.includes(value), `${field.label}: choose one of the options`);
      return field.required ? schema : z.preprocess(emptyToNull, schema.nullable());
    }
    case "icon":
      return z.enum(ICON_NAMES);
    case "date":
      return field.required ? day : z.preprocess(emptyToNull, day.nullable());
    case "tags":
    case "list":
      return z
        .array(z.string())
        .max(60, "Too many items (60 at most)")
        .transform((items) => items.map((item) => item.trim()).filter(Boolean))
        .pipe(z.array(z.string().max(300)));
    case "images":
      return z.array(urlLike).max(20, "20 images at most");
    case "color":
      return z.string().regex(/^#[0-9a-fA-F]{6}$/, "A colour like #7AD6FA");
    case "metrics":
      return z
        .array(z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(40) }))
        .max(8, "8 numbers at most");
    case "slug":
      return z.string().trim().toLowerCase().regex(SLUG, "Lowercase letters, numbers and dashes only").max(80);
    case "project":
      return z.preprocess(emptyToNull, z.string().regex(SLUG).nullable());
  }
}

/** The schema for a create (every writable field) or an update (`partial`). */
export function inputSchema(resource: ResourceDef, { partial = false }: { partial?: boolean } = {}) {
  const shape: Record<string, ZodTypeAny> = {};
  for (const field of resource.fields) {
    if (field.readOnly) continue;
    const schema = fieldSchema(field);
    shape[field.name] = partial ? schema.optional() : schema;
  }
  // Unknown keys are dropped (never written).
  return z.object(shape);
}
