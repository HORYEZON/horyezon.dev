/**
 * workers/horyezon-live/src/museum.ts — the Museum Room's Durable Object
 * ("horyezon:museum"): every visitor's socket, where each one stands, the last
 * chat lines, and the settings as last pushed by the site.
 *
 * Ported from kalamari.arts (workers/museum-live/src/museum.ts) unchanged but
 * for its comments, so a fix there can be copied here line for line. (Its
 * room fan-out is still here: in the one round room every visitor is in
 * room 0, so every move reaches everyone.)
 *
 * It uses the WebSocket Hibernation API, so a quiet room costs nothing: the
 * Object may be evicted between messages while sockets stay open. What must
 * survive that is kept on each socket (serializeAttachment: who it is, where it
 * last stood still) and in storage (settings, removals). The chat lines and
 * rate counters live in memory only; losing them on a wake-up is fine.
 *
 * Everything a visitor sends is checked here, where it can't be skipped:
 * names and looks are whitelisted, chat is filtered (blocked words become #s),
 * slowed and de-duplicated, and moves are capped.
 */

import { DurableObject } from "cloudflare:workers";
import { DEFAULT_LIVE_CONFIG, OFF_LIVE_CONFIG, sanitizeLiveConfig, type LiveConfig } from "../../../lib/museum/live/config";
import { buildWordFilter, censorText, type WordFilter } from "../../../lib/museum/live/filter";
import { DEFAULT_LOOK, cleanName, fallbackName, sanitizeLook, type AvatarLook } from "../../../lib/museum/live/profile";
import {
  CHAT_BURST,
  CHAT_BURST_MS,
  CHAT_HISTORY,
  CHAT_REPEAT_MS,
  KICK_BAN_MS,
  MESSAGE_MAX_BYTES,
  MOVE_HZ_LIMIT,
  PER_IP_MAX,
  PING,
  PONG,
  PROFILE_MIN_MS,
  cleanAnim,
  cleanChat,
  cleanCm3,
  cleanRoom,
  cleanRoomName,
  cleanYaw,
  isCm3,
  type Anim,
  type ChatLine,
  type Cm3,
  type LiveFlags,
  type NoticeKind,
  type Peer,
  type ServerMessage,
} from "../../../lib/museum/live/protocol";
import { signChatLine } from "../../../lib/museum/live/token";
import { siteSecret, type Env } from "./env";

interface Session {
  id: string;
  pid: string;
  net: string;
  /** The name as typed (cleaned), so a new word list can re-filter it. */
  rawName: string;
  /** The name others see (filtered). */
  name: string;
  look: AvatarLook;
  r: number;
  /** The room's name, as the visitor's page knows it (Admin → Overview only). */
  rn: string;
  p: Cm3;
  y: number;
  a: Anim;
  joined: number;
  /** True once "hello" arrived; until then the socket is invisible to others. */
  ready: boolean;
}

interface Rate {
  moveSecond: number;
  moves: number;
  chatTimes: number[];
  lastChatAt: number;
  lastText: string;
  lastTextAt: number;
  profileAt: number;
  strikes: number;
}

// Close codes the app's client reads (lib/museum/live/client.ts).
export const CLOSE_FULL = 4001;
export const CLOSE_KICKED = 4002;
export const CLOSE_OFF = 4003;
export const CLOSE_TOO_MANY = 4004;
export const CLOSE_RESET = 4005;
export const CLOSE_ABUSE = 4006;

/** A socket that never says hello is dropped after this. */
const HELLO_TIMEOUT_MS = 30000;
/** Recently gone visitors, so a report can still kick them. */
const RECENT_MAX = 500;
/** Strikes (bad messages) before a socket is closed. */
const STRIKES_MAX = 30;

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function newId(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let id = "";
  for (const byte of bytes) id += ALPHABET[byte % ALPHABET.length];
  return id;
}

function peerOf(session: Session): Peer {
  return { id: session.id, name: session.name, look: session.look, r: session.r, p: session.p, y: session.y, a: session.a };
}

function safeSend(ws: WebSocket, data: string): void {
  try {
    ws.send(data);
  } catch {
    // Already closing: its webSocketClose will tidy up.
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export class MuseumLive extends DurableObject<Env> {
  private sessions = new Map<WebSocket, Session>();
  private rates = new Map<WebSocket, Rate>();
  /** Off until the site pushes its settings (Admin → Multiplayer's Save). */
  private config: LiveConfig = OFF_LIVE_CONFIG;
  private filter: WordFilter = buildWordFilter(OFF_LIVE_CONFIG);
  private bans: Record<string, number> = {};
  private chat: ChatLine[] = [];
  private recent = new Map<string, string>();
  private site = "";
  private museum = "";

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keep-alives are answered without waking the Object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    for (const ws of ctx.getWebSockets()) {
      const session = ws.deserializeAttachment() as Session | null;
      if (session) this.sessions.set(ws, session);
    }
    void ctx.blockConcurrencyWhile(async () => {
      const [config, bans, meta] = await Promise.all([
        ctx.storage.get<LiveConfig>("config"),
        ctx.storage.get<Record<string, number>>("bans"),
        ctx.storage.get<{ site: string; museum: string }>("meta"),
      ]);
      if (config) this.applyConfig(sanitizeLiveConfig(config, DEFAULT_LIVE_CONFIG));
      if (bans) this.bans = bans;
      if (meta) {
        this.site = meta.site;
        this.museum = meta.museum;
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    const site = request.headers.get("x-live-site") ?? "";
    const museum = request.headers.get("x-live-museum") ?? "";
    if (site && (site !== this.site || museum !== this.museum)) {
      this.site = site;
      this.museum = museum;
      await this.ctx.storage.put("meta", { site, museum });
    }
    const path = new URL(request.url).pathname;
    if (path === "/connect") return this.join(request);
    if (path === "/admin") {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "bad json" }, 400);
      }
      return this.admin(body as Record<string, unknown>);
    }
    return new Response("not found", { status: 404 });
  }

  // ── Connecting ────────────────────────────────────────────────────────────

  private join(request: Request): Response {
    const pid = request.headers.get("x-live-pid") ?? "";
    const net = request.headers.get("x-live-net") ?? "";
    const now = Date.now();
    this.pruneBans(now);
    this.dropSilent(now);

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const refuse = (kind: NoticeKind, code: number): Response => {
      server.accept();
      safeSend(server, JSON.stringify({ t: "notice", kind } satisfies ServerMessage));
      server.close(code, kind);
      return new Response(null, { status: 101, webSocket: client });
    };

    if (!this.config.enabled) return refuse("closed", CLOSE_OFF);
    if ((this.bans[pid] ?? 0) > now) return refuse("kicked", CLOSE_KICKED);
    let sameNetwork = 0;
    for (const session of this.sessions.values()) if (session.net === net) sameNetwork++;
    if (sameNetwork >= PER_IP_MAX) return refuse("too-many", CLOSE_TOO_MANY);
    if (this.sessions.size >= this.config.cap) return refuse("full", CLOSE_FULL);

    this.ctx.acceptWebSocket(server);
    const session: Session = {
      id: newId(10),
      pid,
      net,
      rawName: "",
      name: "",
      look: DEFAULT_LOOK,
      r: 0,
      rn: "",
      p: [0, 0, 0],
      y: 0,
      a: 0,
      joined: now,
      ready: false,
    };
    server.serializeAttachment(session);
    this.sessions.set(server, session);
    return new Response(null, { status: 101, webSocket: client });
  }

  // ── Messages ──────────────────────────────────────────────────────────────

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const session = this.sessions.get(ws);
    if (!session) {
      ws.close(1011, "unknown");
      return;
    }
    const rate = this.rateOf(ws);
    if (typeof raw !== "string" || raw.length > MESSAGE_MAX_BYTES) return this.strike(ws, rate);
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(raw);
    } catch {
      return this.strike(ws, rate);
    }
    if (!message || typeof message !== "object") return this.strike(ws, rate);
    switch (message.t) {
      case "hello":
        return this.onHello(ws, session, message);
      case "move":
        return this.onMove(ws, session, rate, message);
      case "profile":
        return this.onProfile(ws, session, rate, message);
      case "chat":
        return this.onChat(ws, session, rate, message);
      default:
        return this.strike(ws, rate);
    }
  }

  private onHello(ws: WebSocket, session: Session, message: Record<string, unknown>): void {
    if (session.ready) return;
    session.rawName = cleanName(message.name);
    session.name = this.visibleName(session.rawName, session.id);
    session.look = sanitizeLook(message.look);
    session.r = cleanRoom(message.r);
    session.rn = cleanRoomName(message.rn);
    session.p = isCm3(message.p) ? cleanCm3(message.p) : [0, 0, 0];
    session.y = cleanYaw(message.y);
    session.a = cleanAnim(message.a);
    session.ready = true;
    ws.serializeAttachment(session);

    const peers: Peer[] = [];
    for (const [other, s] of this.sessions) if (other !== ws && s.ready) peers.push(peerOf(s));
    this.send(ws, {
      t: "welcome",
      you: session.id,
      name: session.name,
      peers,
      chat: this.config.chat ? this.chat : [],
      count: this.readyCount(),
      flags: this.flags(),
    });
    this.broadcast({ t: "join", peer: peerOf(session) }, ws);
    this.broadcastCount();
  }

  private onMove(ws: WebSocket, session: Session, rate: Rate, message: Record<string, unknown>): void {
    if (!session.ready) return;
    const second = Math.floor(Date.now() / 1000);
    if (rate.moveSecond !== second) {
      rate.moveSecond = second;
      rate.moves = 0;
    }
    if (++rate.moves > MOVE_HZ_LIMIT) return;
    if (!isCm3(message.p)) return this.strike(ws, rate);

    const oldRoom = session.r;
    session.r = cleanRoom(message.r);
    if (typeof message.rn === "string") session.rn = cleanRoomName(message.rn);
    session.p = cleanCm3(message.p);
    session.y = cleanYaw(message.y);
    session.a = cleanAnim(message.a);

    // Only the rooms either side of the mover (and of where they just were,
    // so those visitors see them leave) hear about it.
    const out = JSON.stringify({ t: "move", id: session.id, r: session.r, p: session.p, y: session.y, a: session.a } satisfies ServerMessage);
    for (const [other, s] of this.sessions) {
      if (other === ws || !s.ready) continue;
      if (Math.abs(s.r - session.r) <= 1 || Math.abs(s.r - oldRoom) <= 1) safeSend(other, out);
    }

    const roomChanged = oldRoom !== session.r;
    // Kept on the socket when it matters after a wake-up: a new room, or where they stopped.
    if (roomChanged || session.a === 0) ws.serializeAttachment(session);
    if (roomChanged) {
      // Who is around the new room now — their moves never reached this visitor.
      for (const [other, s] of this.sessions) {
        if (other === ws || !s.ready || Math.abs(s.r - session.r) > 1) continue;
        safeSend(ws, JSON.stringify({ t: "move", id: s.id, r: s.r, p: s.p, y: s.y, a: s.a } satisfies ServerMessage));
      }
    }
  }

  private onProfile(ws: WebSocket, session: Session, rate: Rate, message: Record<string, unknown>): void {
    if (!session.ready) return;
    const now = Date.now();
    if (now - rate.profileAt < PROFILE_MIN_MS) return;
    rate.profileAt = now;
    session.rawName = cleanName(message.name);
    session.name = this.visibleName(session.rawName, session.id);
    session.look = sanitizeLook(message.look);
    ws.serializeAttachment(session);
    // To the sender too, so they see their name as others do.
    this.broadcast({ t: "profile", id: session.id, name: session.name, look: session.look });
  }

  private async onChat(ws: WebSocket, session: Session, rate: Rate, message: Record<string, unknown>): Promise<void> {
    if (!session.ready) return;
    if (!this.config.chat) return this.send(ws, { t: "notice", kind: "chat-off" });
    const text = cleanChat(message.text);
    if (!text) return;

    const now = Date.now();
    const slowMs = this.config.slowModeSeconds * 1000;
    if (now - rate.lastChatAt < slowMs) {
      return this.send(ws, { t: "notice", kind: "slow", wait: Math.max(1, Math.ceil((slowMs - (now - rate.lastChatAt)) / 1000)) });
    }
    rate.chatTimes = rate.chatTimes.filter((at) => now - at < CHAT_BURST_MS);
    if (rate.chatTimes.length >= CHAT_BURST) {
      return this.send(ws, { t: "notice", kind: "slow", wait: Math.max(1, Math.ceil((CHAT_BURST_MS - (now - rate.chatTimes[0])) / 1000)) });
    }
    const key = text.toLowerCase();
    if (key === rate.lastText && now - rate.lastTextAt < CHAT_REPEAT_MS) return this.send(ws, { t: "notice", kind: "repeat" });
    rate.lastChatAt = now;
    rate.chatTimes.push(now);
    rate.lastText = key;
    rate.lastTextAt = now;

    const fields = { mid: newId(12), id: session.id, name: session.name, text: censorText(text, this.filter).text, at: now };
    const secret = siteSecret(this.env, this.site);
    const line: ChatLine = { ...fields, tag: session.look.tag, sig: secret ? await signChatLine(fields, secret) : "" };
    this.chat.push(line);
    if (this.chat.length > CHAT_HISTORY) this.chat.splice(0, this.chat.length - CHAT_HISTORY);
    this.broadcast({ t: "chat", line });
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    this.drop(ws);
    try {
      ws.close(code === 1005 || code === 1006 || code < 1000 ? 1000 : code, "bye");
    } catch {
      // Already closed.
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.drop(ws);
  }

  // ── The site's admin calls ────────────────────────────────────────────────

  private async admin(body: Record<string, unknown>): Promise<Response> {
    switch (body.action) {
      case "config": {
        const next = sanitizeLiveConfig(body.config, DEFAULT_LIVE_CONFIG);
        const before = this.config;
        this.applyConfig(next);
        await this.ctx.storage.put("config", next);
        if (!next.enabled) {
          this.closeAll("closed", CLOSE_OFF);
          this.chat = [];
        } else {
          if (before.chat !== next.chat || before.bubbles !== next.bubbles || before.slowModeSeconds !== next.slowModeSeconds) {
            this.broadcast({ t: "flags", flags: this.flags() });
          }
          if (before.chat && !next.chat) this.chat = [];
          // Names follow the new word list.
          for (const [ws, session] of this.sessions) {
            if (!session.ready) continue;
            const name = this.visibleName(session.rawName, session.id);
            if (name === session.name) continue;
            session.name = name;
            ws.serializeAttachment(session);
            this.broadcast({ t: "profile", id: session.id, name, look: session.look });
          }
        }
        return json({ ok: true, version: next.version });
      }
      case "status": {
        const visitors = [];
        for (const session of this.sessions.values()) {
          if (session.ready) visitors.push({ id: session.id, name: session.name, room: session.r, roomName: session.rn, since: session.joined, tag: session.look.tag });
        }
        const now = Date.now();
        this.pruneBans(now);
        return json({
          ok: true,
          version: this.config.version,
          enabled: this.config.enabled,
          count: visitors.length,
          visitors,
          chat: this.chat.map((line) => ({ mid: line.mid, id: line.id, name: line.name, text: line.text, at: line.at })),
          kicked: Object.keys(this.bans).length,
        });
      }
      case "kick": {
        const id = typeof body.id === "string" ? body.id : "";
        let pid: string | undefined;
        for (const session of this.sessions.values()) if (session.id === id) pid = session.pid;
        pid ??= this.recent.get(id);
        if (!pid) return json({ ok: true, found: false });
        this.bans[pid] = Date.now() + KICK_BAN_MS;
        await this.ctx.storage.put("bans", this.bans);
        const gone: string[] = [];
        for (const [ws, session] of [...this.sessions]) {
          if (session.pid !== pid) continue;
          gone.push(session.id);
          this.send(ws, { t: "notice", kind: "kicked" });
          ws.close(CLOSE_KICKED, "kicked");
          this.drop(ws);
        }
        if (!gone.includes(id)) gone.push(id);
        // Their lines leave everyone's chat.
        this.chat = this.chat.filter((line) => !gone.includes(line.id));
        for (const goneId of gone) this.broadcast({ t: "unsay", id: goneId });
        return json({ ok: true, found: true });
      }
      case "kickAll": {
        this.closeAll("reset", CLOSE_RESET);
        this.chat = [];
        return json({ ok: true });
      }
      case "clearChat": {
        this.chat = [];
        this.broadcast({ t: "cleared" });
        return json({ ok: true });
      }
      case "clearBans": {
        this.bans = {};
        await this.ctx.storage.put("bans", this.bans);
        return json({ ok: true });
      }
      default:
        return json({ ok: false, error: "unknown action" }, 400);
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private applyConfig(config: LiveConfig): void {
    this.config = config;
    this.filter = buildWordFilter(config);
  }

  private visibleName(rawName: string, id: string): string {
    return censorText(rawName || fallbackName(id), this.filter).text;
  }

  private flags(): LiveFlags {
    return { chat: this.config.chat, bubbles: this.config.chat && this.config.bubbles, slow: this.config.slowModeSeconds };
  }

  private readyCount(): number {
    let count = 0;
    for (const session of this.sessions.values()) if (session.ready) count++;
    return count;
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    safeSend(ws, JSON.stringify(message));
  }

  private broadcast(message: ServerMessage, except?: WebSocket): void {
    const data = JSON.stringify(message);
    for (const [ws, session] of this.sessions) if (ws !== except && session.ready) safeSend(ws, data);
  }

  private broadcastCount(): void {
    this.broadcast({ t: "count", n: this.readyCount() });
  }

  private rateOf(ws: WebSocket): Rate {
    let rate = this.rates.get(ws);
    if (!rate) {
      rate = { moveSecond: 0, moves: 0, chatTimes: [], lastChatAt: 0, lastText: "", lastTextAt: 0, profileAt: 0, strikes: 0 };
      this.rates.set(ws, rate);
    }
    return rate;
  }

  private strike(ws: WebSocket, rate: Rate): void {
    if (++rate.strikes <= STRIKES_MAX) return;
    ws.close(CLOSE_ABUSE, "too many bad messages");
    this.drop(ws);
  }

  private drop(ws: WebSocket): void {
    const session = this.sessions.get(ws);
    this.sessions.delete(ws);
    this.rates.delete(ws);
    if (!session) return;
    this.recent.set(session.id, session.pid);
    if (this.recent.size > RECENT_MAX) this.recent.delete(this.recent.keys().next().value as string);
    if (session.ready) {
      this.broadcast({ t: "leave", id: session.id });
      this.broadcastCount();
    }
  }

  private closeAll(kind: NoticeKind, code: number): void {
    for (const ws of [...this.sessions.keys()]) {
      this.send(ws, { t: "notice", kind });
      try {
        ws.close(code, kind);
      } catch {
        // Already closed.
      }
      this.sessions.delete(ws);
      this.rates.delete(ws);
    }
  }

  /** Sockets that connected but never said hello. */
  private dropSilent(now: number): void {
    for (const [ws, session] of [...this.sessions]) {
      if (session.ready || now - session.joined < HELLO_TIMEOUT_MS) continue;
      try {
        ws.close(1000, "no hello");
      } catch {
        // Already closed.
      }
      this.drop(ws);
    }
  }

  private pruneBans(now: number): void {
    let changed = false;
    for (const [pid, until] of Object.entries(this.bans)) {
      if (until <= now) {
        delete this.bans[pid];
        changed = true;
      }
    }
    if (changed) void this.ctx.storage.put("bans", this.bans);
  }
}
