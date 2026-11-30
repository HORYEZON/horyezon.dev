/**
 * lib/storage/r2.ts — the one module that talks to Cloudflare R2.
 *
 * Ported from kalamari.arts (trimmed to what this site needs). Everything
 * above it speaks in bucket paths and public URLs; the S3 protocol stops here.
 *
 * Server-only: it holds the account's access key. The browser never gets R2
 * credentials. It gets a presigned PUT (createPresignedPut) scoped to one
 * exact path that expires in ten minutes. (House rule: media lives on R2,
 * and no R2 credential goes in client code.)
 */
import "server-only";
import { DeleteObjectsCommand, HeadBucketCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env, features } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { IMMUTABLE_CACHE } from "./cache";

let client: S3Client | null = null;

/** Created on first use, so the module can be imported without R2 configured. */
function r2(): S3Client {
  if (!features.uploads) {
    throw new HttpError(503, "Uploads aren't set up yet. Add the five R2_* variables (see .env.example), or paste an image URL instead.");
  }
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${env.r2.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.r2.accessKeyId!, secretAccessKey: env.r2.secretAccessKey! },
  });
  return client;
}

/** The public URL of a stored file. */
export function publicUrl(path: string): string {
  return `${env.r2.publicUrl}/${path.replace(/^\/+/, "")}`;
}

/** The bucket path of one of OUR public URLs, or null for anything else. */
export function pathFromPublicUrl(url: string): string | null {
  const origin = env.r2.publicUrl;
  if (!origin || !url.startsWith(`${origin}/`)) return null;
  const path = url.slice(origin.length + 1).split(/[?#]/)[0];
  return path ? decodeURIComponent(path) : null;
}

/**
 * A URL the browser can PUT one file to, and nothing else: one exact path,
 * one content type, one Cache-Control, valid for ten minutes. R2 rejects a
 * PUT whose headers don't match what was signed.
 */
export function createPresignedPut(path: string, contentType: string): Promise<string> {
  return getSignedUrl(
    r2(),
    new PutObjectCommand({ Bucket: env.r2.bucket, Key: path, ContentType: contentType, CacheControl: IMMUTABLE_CACHE }),
    { expiresIn: 600 }
  );
}

export async function deleteObjects(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await r2().send(
    new DeleteObjectsCommand({ Bucket: env.r2.bucket, Delete: { Objects: paths.map((Key) => ({ Key })), Quiet: true } })
  );
}

/** Admin → System: can we reach the bucket with these credentials? */
export async function pingBucket(): Promise<{ ok: boolean; ms: number; error?: string }> {
  const started = Date.now();
  try {
    await r2().send(new HeadBucketCommand({ Bucket: env.r2.bucket }));
    return { ok: true, ms: Date.now() - started };
  } catch (error) {
    return { ok: false, ms: Date.now() - started, error: error instanceof Error ? error.message : String(error) };
  }
}
