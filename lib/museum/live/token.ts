/**
 * lib/museum/live/token.ts — the signatures between this site and its live
 * server (workers/horyezon-live).
 *
 * Ported from kalamari.arts unchanged. One shared secret (MUSEUM_LIVE_SECRET
 * here, SECRET_HORYEZON in the Worker), HMAC-SHA256 through WebCrypto, which
 * both Node and Workers have, so this one file serves both sides.
 *
 * - A visitor's token: the site signs { pid, site, museum, exp } after reading
 *   the visitor's signed anonymous cookie (player.ts); the Worker checks it on
 *   connect. The pid is a hash of the cookie's id, so the Worker can rate-limit
 *   and remove a visitor without ever holding the cookie.
 * - The site's admin calls (save, remove, status) carry a timestamped signature.
 * - Every chat line the Worker sends carries a signature, so a report sent to
 *   the site proves the line really was said.
 */

export interface LiveTokenPayload {
  v: 1;
  /** The visitor: a hash of their anonymous player id. */
  pid: string;
  /** The site, as the Worker knows it: "horyezon". */
  s: string;
  /** The room on that site: "museum". */
  m: string;
  /** Expiry, Unix seconds. */
  exp: number;
}

export const TOKEN_TTL_SECONDS = 60 * 60;
/** How far an admin call's timestamp may be from the Worker's clock. */
export const REQUEST_SKEW_MS = 5 * 60 * 1000;

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const keyCache = new Map<string, Promise<CryptoKey>>();

function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keyCache.get(secret);
  if (!key) {
    key = crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    keyCache.set(secret, key);
  }
  return key;
}

/** HMAC-SHA256 of `data`, base64url. */
export async function hmac(secret: string, data: string): Promise<string> {
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(data));
  return toBase64Url(new Uint8Array(signature));
}

/** Compares without stopping at the first difference. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The pid a visitor is known by in the Worker: their player id, hashed with the site's secret. */
export async function livePid(playerId: string, secret: string): Promise<string> {
  return (await hmac(secret, `pid:${playerId}`)).slice(0, 24);
}

export async function signLiveToken(payload: Omit<LiveTokenPayload, "v">, secret: string): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify({ v: 1, ...payload })));
  return `${body}.${await hmac(secret, `token:${body}`)}`;
}

/** The token's payload when its signature holds and it hasn't expired, else null. */
export async function verifyLiveToken(token: string, secret: string, nowMs = Date.now()): Promise<LiveTokenPayload | null> {
  if (typeof token !== "string" || token.length > 1024) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  if (!safeEqual(await hmac(secret, `token:${body}`), signature)) return null;
  try {
    const payload = JSON.parse(fromBase64Url(body)) as LiveTokenPayload;
    if (payload.v !== 1 || typeof payload.pid !== "string" || typeof payload.s !== "string" || typeof payload.m !== "string") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < nowMs) return null;
    return payload;
  } catch {
    return null;
  }
}

/** The header an admin call to the Worker carries: "<ms>.<signature>". */
export async function signLiveRequest(body: string, secret: string, nowMs = Date.now()): Promise<string> {
  return `${nowMs}.${await hmac(secret, `admin:${nowMs}.${body}`)}`;
}

export async function verifyLiveRequest(header: string | null, body: string, secret: string, nowMs = Date.now()): Promise<boolean> {
  if (!header) return false;
  const dot = header.indexOf(".");
  if (dot < 1) return false;
  const ts = Number(header.slice(0, dot));
  if (!Number.isFinite(ts) || Math.abs(nowMs - ts) > REQUEST_SKEW_MS) return false;
  return safeEqual(await hmac(secret, `admin:${ts}.${body}`), header.slice(dot + 1));
}

/** What a chat line's signature covers. */
export interface SignedLineFields {
  mid: string;
  id: string;
  name: string;
  text: string;
  at: number;
}

export async function signChatLine(line: SignedLineFields, secret: string): Promise<string> {
  return (await hmac(secret, `line:${line.mid}|${line.id}|${line.name}|${line.text}|${line.at}`)).slice(0, 32);
}

export async function verifyChatLine(line: SignedLineFields & { sig: string }, secret: string): Promise<boolean> {
  if (typeof line.sig !== "string") return false;
  return safeEqual(await signChatLine(line, secret), line.sig);
}
