/**
 * lib/admin/routes.ts — small helpers shared by the /api/admin/[resource] routes.
 */
import "server-only";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { HttpError } from "@/lib/http";
import { getResource, type ResourceDef } from "./resources";

/** The resource named in the URL, or a 404. */
export function resourceFrom(key: string): ResourceDef {
  const resource = getResource(key);
  if (!resource) throw new HttpError(404, `There's no "${key}" in the admin.`);
  return resource;
}

/** After any write: the public site (and the dashboard) shows it right away. */
export function afterWrite(resource: ResourceDef) {
  const tag =
    resource.model === "message" ? CACHE_TAGS.messages : resource.model === "gameScore" ? CACHE_TAGS.leaderboard : CACHE_TAGS.content;
  revalidateTag(tag);
}
