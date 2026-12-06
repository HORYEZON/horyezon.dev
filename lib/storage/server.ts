/**
 * lib/storage/server.ts — what may be uploaded, and where it goes.
 *
 * The admin asks POST /api/admin/uploads for a signed URL, then the browser
 * PUTs the file straight to R2 (lib/storage/browser.ts). The bytes never pass
 * through this app, which also keeps large files clear of Vercel's ~4.5 MB
 * request limit.
 *
 * Paths are built here, never by the client:
 *   <folder>/<yyyy>/<mm>/<time>-<random>-<name>.<ext>
 * so a name is never reused and can be cached for a year.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { HttpError } from "@/lib/http";
import { IMMUTABLE_CACHE } from "./cache";
import { VIDEO_MAX_BYTES } from "@/lib/work";
import { createPresignedPut, publicUrl } from "./r2";

/** What may be uploaded. No SVG: it can carry scripts. */
const TYPES: Record<string, { ext: string; maxBytes: number }> = {
  "image/webp": { ext: "webp", maxBytes: 8 * 1024 * 1024 },
  "image/jpeg": { ext: "jpg", maxBytes: 8 * 1024 * 1024 },
  "image/png": { ext: "png", maxBytes: 8 * 1024 * 1024 },
  "image/gif": { ext: "gif", maxBytes: 8 * 1024 * 1024 },
  "image/avif": { ext: "avif", maxBytes: 8 * 1024 * 1024 },
  "application/pdf": { ext: "pdf", maxBytes: 10 * 1024 * 1024 },
  // Work cards' clips (v1.7): a minute at most (the browser checks the length before it asks).
  "video/mp4": { ext: "mp4", maxBytes: VIDEO_MAX_BYTES },
  "video/webm": { ext: "webm", maxBytes: VIDEO_MAX_BYTES },
};

export const UPLOAD_FOLDERS = ["projects", "people", "resume", "misc"] as const;

export const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().refine((type) => type in TYPES, "That file type can't be uploaded (images, a PDF, or an MP4 or WebM video)."),
  size: z.number().int().positive(),
  folder: z.enum(UPLOAD_FOLDERS).default("misc"),
});

export type UploadRequest = z.infer<typeof uploadRequestSchema>;

export type SignedUpload = {
  /** PUT the file here, with the Content-Type and Cache-Control below. */
  uploadUrl: string;
  /** Where it will be served from. Save this. */
  publicUrl: string;
  contentType: string;
  cacheControl: string;
};

/** "My Résumé (final).PDF" → "my-resume-final" */
function safeBaseName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "");
  return (
    base
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "file"
  );
}

export async function createSignedUpload(request: UploadRequest): Promise<SignedUpload> {
  const type = TYPES[request.contentType];
  if (request.size > type.maxBytes) {
    throw new HttpError(413, `That file is ${(request.size / 1048576).toFixed(1)} MB; the limit is ${type.maxBytes / 1048576} MB.`);
  }
  const now = new Date();
  const stamp = `${now.getTime().toString(36)}-${randomBytes(4).toString("hex")}`;
  const path = [
    request.folder,
    String(now.getUTCFullYear()),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    `${stamp}-${safeBaseName(request.fileName)}.${type.ext}`,
  ].join("/");

  return {
    uploadUrl: await createPresignedPut(path, request.contentType),
    publicUrl: publicUrl(path),
    contentType: request.contentType,
    cacheControl: IMMUTABLE_CACHE,
  };
}
