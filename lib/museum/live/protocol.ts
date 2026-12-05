/**
 * lib/museum/live/protocol.ts — the messages between a visitor's browser and
 * the live server (workers/horyezon-live), and the limits both sides keep.
 *
 * Ported from kalamari.arts (lib/museum/live/protocol.ts, its Museum
 * Multiplayer plan §3.3), unchanged in shape so the two stay easy to compare.
 * Small JSON: positions in centimetres, angles in whole degrees, one-letter
 * keys on the frequent messages.
 *
 * Imported by the app (lib/museum/live/client.ts) AND bundled into the Worker,
 * so it must stay framework-free: no React, no Node, no `window`.
 *
 * Rooms: kalamari's museum is a corridor of rooms and sends moves only to the
 * rooms either side. The Museum Room here is one round room, so `r` is always
 * 0 and every visitor sees every other.
 */
import type { AvatarLook } from "./profile";

/** What a character is doing, for its animation. */
export type Anim = 0 | 1 | 2; // idle, walk, jump
export const ANIM_IDLE: Anim = 0;
export const ANIM_WALK: Anim = 1;
export const ANIM_JUMP: Anim = 2;

/** Position in whole centimetres [x, y (feet), z]. */
export type Cm3 = [number, number, number];

// ── Limits (both sides) ─────────────────────────────────────────────────────

export const CHAT_MAX = 140;
/** Chat lines a newcomer gets on arrival, and the panel keeps. */
export const CHAT_HISTORY = 30;
/** Moves sent per second at most, and only while moving. */
export const MOVE_HZ = 6;
/** The Worker drops a socket's moves past this per second. */
export const MOVE_HZ_LIMIT = 12;
/** A name or look change at most this often. */
export const PROFILE_MIN_MS = 5000;
/** Chat lines in a burst window, and its length. */
export const CHAT_BURST = 5;
export const CHAT_BURST_MS = 15000;
/** The same line again within this is dropped. */
export const CHAT_REPEAT_MS = 30000;
/** Connections from one network at once. */
export const PER_IP_MAX = 4;
/** A removed visitor can't rejoin for this long. */
export const KICK_BAN_MS = 30 * 60 * 1000;
/** A message longer than this is ignored. */
export const MESSAGE_MAX_BYTES = 2048;
/** Keep-alive text frame (answered by the Worker without waking it). */
export const PING = "ping";
export const PONG = "pong";

// ── Client → server ─────────────────────────────────────────────────────────

export interface HelloMessage {
  t: "hello";
  name: string;
  look: AvatarLook;
  /** Room index (always 0 here). */
  r: number;
  /** The room's name, for Admin → Multiplayer's Overview only. */
  rn?: string;
  p: Cm3;
  /** Facing, degrees. */
  y: number;
  a: Anim;
}

export interface MoveMessage {
  t: "move";
  r: number;
  /** Sent with the first move in a new room. */
  rn?: string;
  p: Cm3;
  y: number;
  a: Anim;
}

export interface ProfileMessage {
  t: "profile";
  name: string;
  look: AvatarLook;
}

export interface ChatMessage {
  t: "chat";
  text: string;
}

export type ClientMessage = HelloMessage | MoveMessage | ProfileMessage | ChatMessage;

// ── Server → client ─────────────────────────────────────────────────────────

export interface Peer {
  /** This connection's id: random per visit, never the visitor's player id. */
  id: string;
  name: string;
  look: AvatarLook;
  r: number;
  p: Cm3;
  y: number;
  a: Anim;
}

export interface ChatLine {
  /** Message id. */
  mid: string;
  /** Sender's connection id. */
  id: string;
  name: string;
  /** The sender's name tag colour. */
  tag: string;
  /** Already filtered: blocked words are #s. */
  text: string;
  at: number;
  /** The Worker's signature over this line, so a report can't be made up (lib/museum/live/token.ts). */
  sig: string;
}

export interface LiveFlags {
  chat: boolean;
  bubbles: boolean;
  slow: number;
}

export type NoticeKind =
  | "full" // the museum is at its cap
  | "kicked" // removed by the admin (also "banned" for a while after)
  | "closed" // the admin turned Multiplayer off
  | "chat-off"
  | "chat-on"
  | "slow" // too fast; `wait` seconds
  | "repeat" // the same line again
  | "cleared" // the admin cleared the chat
  | "too-many" // too many tabs from one network
  | "reset"; // the admin pressed "Disconnect everyone"

export type ServerMessage =
  | { t: "welcome"; you: string; name: string; peers: Peer[]; chat: ChatLine[]; count: number; flags: LiveFlags }
  | { t: "join"; peer: Peer }
  | { t: "leave"; id: string }
  | { t: "move"; id: string; r: number; p: Cm3; y: number; a: Anim }
  | { t: "profile"; id: string; name: string; look: AvatarLook }
  | { t: "chat"; line: ChatLine }
  | { t: "notice"; kind: NoticeKind; wait?: number }
  | { t: "count"; n: number }
  | { t: "flags"; flags: LiveFlags }
  /** The admin cleared the chat. */
  | { t: "cleared" }
  /** A removed visitor's lines leave everyone's chat. */
  | { t: "unsay"; id: string };

// ── Validation helpers (the Worker trusts nothing) ──────────────────────────

const LIMIT_CM = 100000; // 1 km: far past any museum

export function isCm3(value: unknown): value is Cm3 {
  return Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= LIMIT_CM);
}

export function cleanCm3(value: Cm3): Cm3 {
  return [Math.round(value[0]), Math.round(value[1]), Math.round(value[2])];
}

export function cleanYaw(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0;
  return ((n % 360) + 360) % 360;
}

export function cleanAnim(value: unknown): Anim {
  return value === 1 || value === 2 ? value : 0;
}

export function cleanRoom(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 200 ? value : 0;
}

/** Control characters, zero-width and direction marks: nothing a chat line needs. */
const INVISIBLE = new RegExp("[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u206f\\ufeff]", "g");

/** A room name as the admin's Overview shows it: plain text, at most 40 characters. */
export function cleanRoomName(value: unknown): string {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(INVISIBLE, "").replace(/\s+/g, " ").trim()).slice(0, 40).join("");
}

/** Text a visitor typed, as it may go into the filter: no control characters, spaces collapsed, at most CHAT_MAX. */
export function cleanChat(value: unknown): string {
  if (typeof value !== "string") return "";
  return Array.from(value.normalize("NFC").replace(INVISIBLE, "").replace(/\s+/g, " ").trim())
    .slice(0, CHAT_MAX)
    .join("");
}
