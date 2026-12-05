/**
 * lib/museum/live/client.ts — a visitor's connection to the live Museum Room.
 *
 * Ported from kalamari.arts unchanged. One WebSocket to the live server
 * (workers/horyezon-live), opened with a token from POST /api/museum-live/token.
 * Framework-free: useMuseumLive makes one and hands it to the HUD (through
 * subscribe/getSnapshot, i.e. useSyncExternalStore) and to the 3D scene, which
 * reads `peers` every frame without any React state.
 *
 * It reconnects on its own after a dropped network (backoff up to 30 s), gives
 * up after six failed tries so a page left open never keeps calling the site
 * (the visitor can Rejoin), pauses when the tab has been hidden for a minute,
 * and stops for good when the server says so (removed, Multiplayer off).
 */

import type { AvatarLook } from "./profile";
import {
  ANIM_IDLE,
  CHAT_HISTORY,
  MOVE_HZ,
  PING,
  PROFILE_MIN_MS,
  type Anim,
  type ChatLine,
  type Cm3,
  type LiveFlags,
  type NoticeKind,
  type Peer,
  type ServerMessage,
} from "./protocol";

export type LiveStatus =
  | "idle" // not started, or paused while the tab is hidden
  | "connecting"
  | "live"
  | "offline" // the network dropped; retrying
  | "full" // the museum is at its cap; retrying in a minute
  | "too-many" // too many tabs from this network
  | "kicked" // removed by the admin for a while
  | "reset" // the admin disconnected everyone; the visitor may rejoin
  | "closed" // Multiplayer is off
  | "unreachable"; // gave up retrying (the network or the live server is down); the visitor may Rejoin

/** A visitor seen by this one. The 3D layer smooths `target` into `view` every frame. */
export interface RemotePeer {
  id: string;
  name: string;
  look: AvatarLook;
  r: number;
  /** Where the last message put them (metres, feet), facing in radians. */
  target: { x: number; y: number; z: number; yaw: number };
  anim: Anim;
  /** Where they're drawn now — written by the 3D layer. */
  view: { x: number; y: number; z: number; yaw: number; speed: number; ready: boolean };
  bubble: { text: string; until: number } | null;
}

export interface RosterEntry {
  id: string;
  name: string;
  tag: string;
  r: number;
}

export interface LiveSnapshot {
  status: LiveStatus;
  you: string | null;
  /** The visitor's own name as others see it (blocked words as #s). */
  myName: string;
  count: number;
  roster: RosterEntry[];
  chat: ChatLine[];
  flags: LiveFlags;
  notice: { kind: NoticeKind; wait?: number; at: number } | null;
  /** Bumps when someone joins, leaves or changes their look. */
  rosterVersion: number;
  muted: string[];
}

export interface SelfState {
  r: number;
  rn: string;
  p: Cm3;
  y: number;
  a: Anim;
}

const BACKOFF_MS = [1000, 2000, 5000, 10000, 20000, 30000];
/**
 * Tries in a row before giving up (about a minute of backoff): a page left
 * open while the network or the live server is down must not keep calling the
 * site's ticket route forever — every try is a function call and a database
 * read. The visitor can press Rejoin; coming back online or to the tab retries.
 */
const MAX_TRIES = 6;
const FULL_RETRY_MS = 60000;
/** A full museum is retried once a minute, ten times at most. */
const MAX_FULL_TRIES = 10;
const PING_MS = 25000;
const HIDDEN_PAUSE_MS = 60000;
const BUBBLE_MS = 6000;

const DEG = Math.PI / 180;

function toTarget(p: Cm3, yawDeg: number) {
  return { x: p[0] / 100, y: p[1] / 100, z: p[2] / 100, yaw: yawDeg * DEG };
}

export class LiveClient {
  /** Everyone else in the museum, by connection id. Read by the 3D layer every frame. */
  readonly peers = new Map<string, RemotePeer>();

  private ws: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private snapshot: LiveSnapshot;
  private started = false;
  private attempt = 0;
  private fullTries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private hiddenTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSentAt = 0;
  private lastActivityAt = 0;
  private lastMove: SelfState | null = null;
  private profileSentAt = 0;
  private profileTimer: ReturnType<typeof setTimeout> | null = null;
  private self: SelfState = { r: 0, rn: "", p: [0, 0, 0], y: 0, a: ANIM_IDLE };
  private profile: { name: string; look: AvatarLook };
  private muted = new Set<string>();

  constructor(
    private readonly tokenUrl: string,
    profile: { name: string; look: AvatarLook },
    flags: LiveFlags
  ) {
    this.profile = profile;
    this.snapshot = {
      status: "idle",
      you: null,
      myName: profile.name,
      count: 0,
      roster: [],
      chat: [],
      flags,
      notice: null,
      rosterVersion: 0,
      muted: [],
    };
  }

  // ── For React (useSyncExternalStore) ──────────────────────────────────────

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): LiveSnapshot => this.snapshot;

  private update(patch: Partial<LiveSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }

  private rosterChanged(): void {
    const roster: RosterEntry[] = [];
    for (const peer of this.peers.values()) roster.push({ id: peer.id, name: peer.name, tag: peer.look.tag, r: peer.r });
    this.update({ roster, rosterVersion: this.snapshot.rosterVersion + 1 });
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  /** Connects (once; later calls are no-ops while connecting or live). */
  start(): void {
    if (typeof window === "undefined") return;
    if (!this.started) {
      this.started = true;
      document.addEventListener("visibilitychange", this.onVisibility);
      window.addEventListener("online", this.onOnline);
    }
    const { status } = this.snapshot;
    if (status === "connecting" || status === "live" || status === "kicked" || status === "closed" || status === "too-many") return;
    void this.connect();
  }

  /** "Rejoin" after the admin disconnected everyone, or after giving up. */
  rejoin(): void {
    const { status } = this.snapshot;
    if (status !== "reset" && status !== "full" && status !== "offline" && status !== "unreachable") return;
    this.attempt = 0;
    this.fullTries = 0;
    void this.connect();
  }

  /** The next try after a failure, or "unreachable" once MAX_TRIES have failed. */
  private retryLater(): void {
    if (this.attempt >= MAX_TRIES) {
      this.update({ status: "unreachable" });
      return;
    }
    this.scheduleRetry(BACKOFF_MS[Math.min(this.attempt++, BACKOFF_MS.length - 1)]);
  }

  stop(): void {
    this.started = false;
    if (typeof window !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisibility);
      window.removeEventListener("online", this.onOnline);
    }
    this.clearTimers();
    this.closeSocket();
    this.peers.clear();
    this.listeners.clear();
  }

  private clearTimers(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.hiddenTimer) clearTimeout(this.hiddenTimer);
    if (this.profileTimer) clearTimeout(this.profileTimer);
    this.retryTimer = this.pingTimer = this.hiddenTimer = this.profileTimer = null;
  }

  private closeSocket(): void {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      try {
        ws.close(1000, "bye");
      } catch {
        // Already closed.
      }
    }
  }

  private onVisibility = (): void => {
    if (document.visibilityState === "hidden") {
      if (this.hiddenTimer) clearTimeout(this.hiddenTimer);
      this.hiddenTimer = setTimeout(() => {
        // A tab left in the background for a minute stops counting as "in the museum".
        if (this.snapshot.status === "live" || this.snapshot.status === "connecting" || this.snapshot.status === "offline") {
          this.closeSocket();
          if (this.retryTimer) clearTimeout(this.retryTimer);
          this.peers.clear();
          this.update({ status: "idle", count: 0, roster: [], rosterVersion: this.snapshot.rosterVersion + 1 });
        }
      }, HIDDEN_PAUSE_MS);
    } else {
      if (this.hiddenTimer) clearTimeout(this.hiddenTimer);
      this.hiddenTimer = null;
      if (this.started && this.snapshot.status === "idle") void this.connect();
    }
  };

  private onOnline = (): void => {
    if (this.snapshot.status === "offline" || this.snapshot.status === "unreachable") {
      this.attempt = 0;
      void this.connect();
    }
  };

  private scheduleRetry(delay: number): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.connect(), delay + Math.random() * 500);
  }

  private async connect(): Promise<void> {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.closeSocket();
    this.update({ status: "connecting" });
    let url: string;
    try {
      const response = await fetch(this.tokenUrl, { method: "POST", cache: "no-store" });
      const data = (await response.json()) as { enabled?: boolean; url?: string };
      if (!response.ok) throw new Error(String(response.status));
      if (!data.enabled || !data.url) {
        this.update({ status: "closed" });
        return;
      }
      url = data.url;
    } catch {
      this.update({ status: "offline" });
      this.retryLater();
      return;
    }

    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this.send({
        t: "hello",
        name: this.profile.name,
        look: this.profile.look,
        r: this.self.r,
        rn: this.self.rn,
        p: this.self.p,
        y: this.self.y,
        a: this.self.a,
      });
      this.lastSentAt = performance.now();
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (performance.now() - this.lastSentAt > PING_MS - 1000) this.sendRaw(PING);
      }, PING_MS);
    };
    ws.onmessage = (event) => {
      if (typeof event.data !== "string" || event.data === "pong") return;
      try {
        this.onMessage(JSON.parse(event.data) as ServerMessage);
      } catch {
        // Not ours to understand.
      }
    };
    ws.onclose = (event) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
      this.peers.clear();
      const base = { count: 0, roster: [], rosterVersion: this.snapshot.rosterVersion + 1 };
      switch (event.code) {
        case 4001:
          this.update({ ...base, status: "full" });
          if (++this.fullTries < MAX_FULL_TRIES) this.scheduleRetry(FULL_RETRY_MS);
          break;
        case 4002:
          this.update({ ...base, status: "kicked", chat: [] });
          break;
        case 4003:
          this.update({ ...base, status: "closed", chat: [] });
          break;
        case 4004:
          this.update({ ...base, status: "too-many" });
          break;
        case 4005:
          this.update({ ...base, status: "reset", chat: [] });
          break;
        case 4006:
          this.update({ ...base, status: "closed" });
          break;
        default:
          this.update({ ...base, status: "offline" });
          this.retryLater();
      }
    };
  }

  private send(message: unknown): void {
    this.sendRaw(JSON.stringify(message));
  }

  private sendRaw(data: string): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(data);
      this.lastSentAt = performance.now();
    } catch {
      // The close handler takes it from here.
    }
  }

  // ── Incoming ──────────────────────────────────────────────────────────────

  private addPeer(peer: Peer): void {
    const target = toTarget(peer.p, peer.y);
    this.peers.set(peer.id, {
      id: peer.id,
      name: peer.name,
      look: peer.look,
      r: peer.r,
      target,
      anim: peer.a,
      view: { ...target, speed: 0, ready: false },
      bubble: null,
    });
  }

  private onMessage(message: ServerMessage): void {
    switch (message.t) {
      case "welcome": {
        this.attempt = 0;
        this.fullTries = 0;
        this.peers.clear();
        for (const peer of message.peers) this.addPeer(peer);
        this.update({
          status: "live",
          you: message.you,
          myName: message.name,
          count: message.count,
          chat: message.chat.filter((line) => !this.muted.has(line.id)),
          flags: message.flags,
          notice: null,
        });
        this.rosterChanged();
        return;
      }
      case "join":
        this.addPeer(message.peer);
        this.rosterChanged();
        return;
      case "leave":
        if (this.peers.delete(message.id)) this.rosterChanged();
        return;
      case "move": {
        const peer = this.peers.get(message.id);
        if (!peer) return;
        peer.target = toTarget(message.p, message.y);
        peer.anim = message.a;
        if (peer.r !== message.r) {
          peer.r = message.r;
          this.rosterChanged();
        }
        return;
      }
      case "profile": {
        if (message.id === this.snapshot.you) {
          this.update({ myName: message.name });
          return;
        }
        const peer = this.peers.get(message.id);
        if (!peer) return;
        peer.name = message.name;
        peer.look = message.look;
        this.rosterChanged();
        return;
      }
      case "chat": {
        const { line } = message;
        if (this.muted.has(line.id)) return;
        const chat = [...this.snapshot.chat, line].slice(-CHAT_HISTORY);
        const peer = this.peers.get(line.id);
        if (peer && this.snapshot.flags.bubbles) peer.bubble = { text: line.text, until: Date.now() + BUBBLE_MS };
        this.update({ chat });
        return;
      }
      case "count":
        this.update({ count: message.n });
        return;
      case "flags":
        this.update({
          flags: message.flags,
          chat: message.flags.chat ? this.snapshot.chat : [],
          notice: message.flags.chat === this.snapshot.flags.chat ? this.snapshot.notice : { kind: message.flags.chat ? "chat-on" : "chat-off", at: Date.now() },
        });
        return;
      case "cleared":
        for (const peer of this.peers.values()) peer.bubble = null;
        this.update({ chat: [], notice: { kind: "cleared", at: Date.now() } });
        return;
      case "unsay": {
        const peer = this.peers.get(message.id);
        if (peer) peer.bubble = null;
        this.update({ chat: this.snapshot.chat.filter((line) => line.id !== message.id) });
        return;
      }
      case "notice":
        this.update({ notice: { kind: message.kind, wait: message.wait, at: Date.now() } });
        return;
    }
  }

  // ── Outgoing ──────────────────────────────────────────────────────────────

  /**
   * Called every frame by the 3D layer with where the visitor is. Sends at
   * most MOVE_HZ times a second, only while something changed, plus one last
   * message when they stop.
   */
  reportSelf(state: SelfState): void {
    const roomChanged = state.r !== this.self.r;
    this.self = state;
    if (this.snapshot.status !== "live") return;
    const now = performance.now();
    const last = this.lastMove;
    const moved =
      !last ||
      roomChanged ||
      state.a !== last.a ||
      Math.abs(state.p[0] - last.p[0]) > 2 ||
      Math.abs(state.p[1] - last.p[1]) > 2 ||
      Math.abs(state.p[2] - last.p[2]) > 2 ||
      Math.abs(((state.y - last.y + 540) % 360) - 180) > 3;
    if (!moved) return;
    if (!roomChanged && now - this.lastActivityAt < 1000 / MOVE_HZ) return;
    this.lastActivityAt = now;
    this.lastMove = { ...state, p: [...state.p] as Cm3 };
    this.send({ t: "move", r: state.r, p: state.p, y: state.y, a: state.a, ...(roomChanged || !last ? { rn: state.rn } : {}) });
  }

  /** The visitor changed their name or look ("My character"). Sent at most every 5 s, the latest one winning. */
  setProfile(profile: { name: string; look: AvatarLook }): void {
    this.profile = profile;
    if (this.snapshot.status !== "live") return;
    if (this.profileTimer) return;
    const wait = Math.max(0, this.profileSentAt + PROFILE_MIN_MS + 100 - Date.now());
    this.profileTimer = setTimeout(() => {
      this.profileTimer = null;
      this.profileSentAt = Date.now();
      this.send({ t: "profile", name: this.profile.name, look: this.profile.look });
    }, wait);
  }

  /** False when it can't go out (not connected, or chat is off). */
  sendChat(text: string): boolean {
    if (this.snapshot.status !== "live" || !this.snapshot.flags.chat) return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    this.send({ t: "chat", text: trimmed });
    return true;
  }

  /** Hides this visitor's lines and bubble on this device, for this visit. */
  mute(id: string): void {
    this.muted.add(id);
    const peer = this.peers.get(id);
    if (peer) peer.bubble = null;
    this.update({ muted: [...this.muted], chat: this.snapshot.chat.filter((line) => line.id !== id) });
  }

  unmute(id: string): void {
    this.muted.delete(id);
    this.update({ muted: [...this.muted] });
  }

  clearNotice(): void {
    if (this.snapshot.notice) this.update({ notice: null });
  }
}
