/**
 * components/museum/live/LiveHud.tsx — Multiplayer's buttons in the Museum
 * Room's top bar.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/LiveHud.tsx)
 * without framer-motion. "👥 3": who is in the room, with "My character" and
 * the third-person switch in its menu; and "Chat". With only "My character" on
 * (Multiplayer off, or its server not set up yet), the first button is "Me"
 * with just those two.
 */
"use client";

import { MessageCircle, RefreshCw, Shirt, UserRound, Users, Video } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LiveClient, LiveSnapshot } from "@/lib/museum/live/client";
import { cn } from "@/lib/utils";
import type { MuseumLive } from "./useMuseumLive";

const PILL = "pointer-events-auto relative inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm backdrop-blur transition-colors";
const IDLE = "border-white/15 bg-black/40 text-white/80 hover:text-white";
const ON = "border-white/40 bg-white/15 text-white";

function noopSubscribe() {
  return () => {};
}
function noSnapshot(): LiveSnapshot | null {
  return null;
}

export function statusLine(snapshot: LiveSnapshot | null): string {
  if (!snapshot) return "Connecting…";
  switch (snapshot.status) {
    case "live":
      return snapshot.count <= 1 ? "Only you right now. Others appear here when they walk in." : `${snapshot.count} people in the Museum Room`;
    case "connecting":
    case "idle":
      return "Connecting…";
    case "offline":
      return "Reconnecting…";
    case "full":
      return "The room is full right now, so you're exploring on your own. Trying again in a minute.";
    case "too-many":
      return "Too many tabs from your network are in the room. This one explores on its own.";
    case "kicked":
      return "The host removed you from the live room for a while. You can still explore on your own.";
    case "reset":
      return "The host disconnected everyone.";
    case "closed":
      return "Live visitors are off right now.";
    case "unreachable":
      return "Can't reach the live room right now. You're exploring on your own.";
  }
}

export default function LiveHud({ live, isTouch }: { live: MuseumLive; isTouch: boolean }) {
  const client: LiveClient | null = live.client;
  const snapshot = useSyncExternalStore(client ? client.subscribe : noopSubscribe, client ? client.getSnapshot : noSnapshot, noSnapshot);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const multiplayer = live.config.enabled;

  // Unread lines while the chat is closed: a dot on the Chat button.
  const [seen, setSeen] = useState(0);
  const total = snapshot?.chat.length ?? 0;
  const lastAt = snapshot?.chat[total - 1]?.at ?? 0;
  useEffect(() => {
    if (live.chatOpen) setSeen(lastAt);
  }, [live.chatOpen, lastAt]);
  const unread = !live.chatOpen && lastAt > seen && snapshot?.chat[total - 1]?.id !== snapshot?.you;

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!live.on) return null;
  const count = snapshot?.status === "live" ? snapshot.count : null;

  return (
    <>
      <div className="relative" ref={menu}>
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            client?.start();
          }}
          title={multiplayer ? "Who's here, my character and the camera" : "My character and the camera"}
          aria-label={multiplayer ? (count !== null ? `${count} in the room: who's here, my character` : "Who's here, my character") : "Me: my character"}
          aria-expanded={open}
          data-live-count={count ?? undefined}
          className={cn(PILL, open ? ON : IDLE)}
        >
          {multiplayer ? <Users size={15} aria-hidden="true" /> : <UserRound size={15} aria-hidden="true" />}
          {multiplayer ? <span className="font-mono text-xs tabular-nums">{count ?? "·"}</span> : <span className="hidden sm:inline">Me</span>}
        </button>
        {open ? (
          <div role="dialog" aria-label={multiplayer ? "In the room" : "Me"} className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[80vw] overflow-hidden rounded-2xl border border-white/10 bg-black/85 text-left text-white shadow-2xl backdrop-blur-md">
            {multiplayer ? (
              <div className="border-b border-white/10 p-3">
                <p className="text-xs text-white/70">{statusLine(snapshot)}</p>
                {snapshot?.status === "reset" || snapshot?.status === "unreachable" || snapshot?.status === "full" ? (
                  <button type="button" onClick={() => client?.rejoin()} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-black hover:bg-white/85">
                    <RefreshCw size={12} /> Rejoin
                  </button>
                ) : null}
                {snapshot?.status === "live" ? (
                  <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto">
                    <li className="flex items-center gap-2 text-xs">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: live.profile?.look.tag ?? "#fff" }} aria-hidden="true" />
                      <span className="truncate font-medium">{snapshot.myName}</span>
                      <span className="ml-auto shrink-0 text-white/60">you</span>
                    </li>
                    {snapshot.roster.map((peer) => (
                      <li key={peer.id} className="flex items-center gap-2 text-xs">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: peer.tag }} aria-hidden="true" />
                        <span className="truncate">{peer.name}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <div className="space-y-1 p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  live.setCharacterOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10"
              >
                <Shirt size={15} className="text-white/70" aria-hidden="true" />
                My character
                <span className="ml-auto truncate text-xs text-white/60">{live.profile?.chosen ? live.profile.name || "" : "Pick a name"}</span>
              </button>
              {live.config.thirdPerson ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={live.thirdPerson}
                  onClick={live.toggleThirdPerson}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10"
                >
                  <Video size={15} className="text-white/70" aria-hidden="true" />
                  Third person{isTouch ? "" : " [C]"}
                  <span className={cn("ml-auto h-5 w-9 rounded-full p-0.5 transition-colors", live.thirdPerson ? "bg-emerald-400" : "bg-white/20")}>
                    <span className={cn("block size-4 rounded-full bg-white transition-transform", live.thirdPerson && "translate-x-4")} />
                  </span>
                </button>
              ) : null}
              {!isTouch && live.chatOn ? <p className="px-3 pb-1 pt-1 text-[11px] text-white/60">T opens the chat · Enter sends · Esc closes</p> : null}
            </div>
          </div>
        ) : null}
      </div>

      {live.chatOn ? (
        <button
          type="button"
          onClick={() => {
            client?.start();
            live.setChatOpen(!live.chatOpen);
          }}
          title={isTouch ? "Chat" : "Chat [T]"}
          aria-label={unread ? "Chat, new messages" : "Chat"}
          aria-pressed={live.chatOpen}
          className={cn(PILL, live.chatOpen ? ON : IDLE)}
        >
          <MessageCircle size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Chat</span>
          {unread ? <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-emerald-400 ring-2 ring-black" aria-hidden="true" /> : null}
        </button>
      ) : null}
    </>
  );
}
