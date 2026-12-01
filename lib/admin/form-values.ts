/**
 * lib/admin/form-values.ts — between stored rows and what a form edits.
 *
 * A form works with plain, controlled values: "" for an empty text, "YYYY-MM-DD"
 * for a date, [] for an empty list. The API converts them back
 * (lib/admin/schema.ts). Client-safe.
 */
import type { Field, ResourceDef } from "./resources";

export type FormValues = Record<string, unknown>;

/** The value a new row starts with, per field. */
function emptyValue(field: Field): unknown {
  switch (field.type) {
    case "boolean":
      // New things are visible by default; "featured" isn't.
      return ["published", "doorEnabled"].includes(field.name);
    case "tags":
    case "list":
    case "images":
    case "metrics":
      return [];
    case "details":
      return {};
    case "color":
      return "#7AD6FA";
    case "select":
    case "icon":
      return field.required ? (field.options?.[0]?.value ?? "") : "";
    case "date":
      return field.required ? new Date().toISOString().slice(0, 10) : "";
    default:
      return "";
  }
}

export function emptyFormValues(resource: ResourceDef): FormValues {
  const values: FormValues = {};
  for (const field of resource.fields) values[field.name] = emptyValue(field);
  // Sensible starting points for the common case.
  if (resource.model === "project") values.status = "BUILDING";
  return values;
}

/** A stored row (from the API, dates as ISO strings) → form values. */
export function toFormValues(resource: ResourceDef, row: Record<string, unknown>): FormValues {
  const values: FormValues = {};
  for (const field of resource.fields) {
    const value = row[field.name];
    if (field.type === "date") values[field.name] = typeof value === "string" ? value.slice(0, 10) : "";
    else if (value === null || value === undefined) values[field.name] = emptyValue(field);
    else values[field.name] = value;
  }
  return values;
}

/** Only the fields the API accepts (read-only ones are never sent). */
export function writableValues(resource: ResourceDef, values: FormValues): FormValues {
  const out: FormValues = {};
  for (const field of resource.fields) if (!field.readOnly) out[field.name] = values[field.name];
  return out;
}
