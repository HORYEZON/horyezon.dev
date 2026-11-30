/**
 * lib/storage/browser.ts — uploading from the admin, in the browser.
 *
 *   const url = await uploadImage(file, { folder: "projects" });
 *
 * Images are resized and re-encoded to WebP here first (at most 1920px on the
 * long side, quality 0.85). A 6 MB phone screenshot becomes a few hundred KB
 * before it ever leaves the laptop, and no server image processing is needed
 * (kalamari needs sharp for that; this site doesn't). GIFs are uploaded as
 * they are, so they keep their animation.
 *
 * Then: ask the API for a signed URL → PUT straight to R2 → return the public URL.
 */
"use client";

import { IMMUTABLE_CACHE } from "./cache";

type Folder = "projects" | "people" | "resume" | "misc";

type Signed = { uploadUrl: string; publicUrl: string; contentType: string; cacheControl: string };

async function sign(fileName: string, contentType: string, size: number, folder: Folder): Promise<Signed> {
  const response = await fetch("/api/admin/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName, contentType, size, folder }),
  });
  const body = (await response.json().catch(() => ({}))) as Partial<Signed> & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Upload refused (${response.status}).`);
  return body as Signed;
}

/** Uploads any allowed file (e.g. a PDF résumé) as it is. */
export async function uploadFile(file: File | Blob, fileName: string, folder: Folder = "misc"): Promise<string> {
  const contentType = file.type || "application/octet-stream";
  const signed = await sign(fileName, contentType, file.size, folder);
  // Both headers are part of the signature: they must match exactly.
  const response = await fetch(signed.uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": signed.contentType, "Cache-Control": IMMUTABLE_CACHE },
  });
  if (!response.ok) throw new Error(`Upload to storage failed (${response.status}). Check the bucket's CORS settings.`);
  return signed.publicUrl;
}

/** Resizes to fit `maxSide` and re-encodes as WebP. */
async function toWebp(file: File, maxSide: number, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("This browser couldn't encode WebP."))), "image/webp", quality)
  );
}

export async function uploadImage(
  file: File,
  { folder = "misc", maxSide = 1920, quality = 0.85 }: { folder?: Folder; maxSide?: number; quality?: number } = {}
): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("That isn't an image.");
  if (file.type === "image/gif") return uploadFile(file, file.name, folder);
  const webp = await toWebp(file, maxSide, quality);
  return uploadFile(webp, file.name.replace(/\.[^.]+$/, "") + ".webp", folder);
}
