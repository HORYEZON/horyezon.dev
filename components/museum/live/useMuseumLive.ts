/**
 * components/museum/live/useMuseumLive.ts — the Museum Room's side of
 * Multiplayer, for MuseumScene: the visitor's character (from this device),
 * the first/third person switch, the chat and "My character" panels, and the
 * live connection.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/useMuseumLive.ts).
 * The connection is made only when the admin has Multiplayer on, and opened
 * only 1.5 s after the room is on screen, so a visitor who leaves at once
 * never connects. The client code itself is fetched on demand, so a room with
 * Multiplayer off never downloads it.
 */
"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LiveClient } from "@/lib/museum/live/client";
import type { LivePublicConfig } from "@/lib/museum/live/config";
import { VIEW_STORAGE_KEY, loadProfile, saveProfile, type StoredProfile } from "@/lib/museum/live/profileStorage";

/** Connection states with no live chat to open. */
const SHUT = new Set<string>(["kicked", "closed", "too-many", "full", "reset", "unreachable"]);

/** Wait this long after the room appears before connecting. */
const CONNECT_DELAY_MS = 1500;

export interface MuseumLive {
  config: LivePublicConfig;
  /** Anything to show at all (Multiplayer or "My character" on). */
  on: boolean;
  profile: StoredProfile | null;
  updateProfile: (profile: StoredProfile) => void;
  /** The visitor's choice (remembered on this device). */
  thirdPerson: boolean;
  toggleThirdPerson: () => void;
  client: LiveClient | null;
  /** Chat is on right now: follows the admin's switch live, not only the page's copy. */
  chatOn: boolean;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  characterOpen: boolean;
  setCharacterOpen: (open: boolean) => void;
}

function noopSubscribe() {
  return () => {};
}

export function useMuseumLive(config: LivePublicConfig, sceneReady: boolean): MuseumLive {
  const on = config.enabled || config.thirdPerson;
  const [profile, setProfile] = useState<StoredProfile | null>(null);
  const [thirdPerson, setThirdPerson] = useState(false);
  const [client, setClient] = useState<LiveClient | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [characterOpen, setCharacterOpen] = useState(false);
  const profileRef = useRef<StoredProfile | null>(null);

  // The visitor's own character and view, from this device.
  useEffect(() => {
    if (!on) return;
    const stored = loadProfile();
    profileRef.current = stored;
    setProfile(stored);
    if (config.thirdPerson) {
      try {
        setThirdPerson(window.localStorage.getItem(VIEW_STORAGE_KEY) === "third");
      } catch {
        // First person, as always.
      }
    }
  }, [on, config.thirdPerson]);

  // The live connection: built once the room is on screen.
  useEffect(() => {
    if (!config.enabled || !sceneReady) return;
    let made: LiveClient | null = null;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void import("@/lib/museum/live/client").then(({ LiveClient }) => {
        if (cancelled) return;
        const current = profileRef.current ?? loadProfile();
        made = new LiveClient("/api/museum-live/token", { name: current.name, look: current.look }, { chat: config.chat, bubbles: config.bubbles, slow: config.slowModeSeconds });
        made.start();
        setClient(made);
      });
    }, CONNECT_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      made?.stop();
      setClient(null);
    };
  }, [config.enabled, config.chat, config.bubbles, config.slowModeSeconds, sceneReady]);

  // The admin can switch the chat while visitors are in; the server says so.
  const liveChat = useSyncExternalStore(
    client ? client.subscribe : noopSubscribe,
    () => (client ? client.getSnapshot().flags.chat : config.chat),
    () => config.chat
  );
  // Removed, turned away or switched off: no chat to open until they're back in.
  const shut = useSyncExternalStore(
    client ? client.subscribe : noopSubscribe,
    () => (client ? SHUT.has(client.getSnapshot().status) : false),
    () => false
  );
  const chatOn = config.enabled && liveChat && !shut;

  const updateProfile = useCallback(
    (next: StoredProfile) => {
      profileRef.current = next;
      setProfile(next);
      saveProfile(next);
      client?.setProfile({ name: next.name, look: next.look });
    },
    [client]
  );

  const toggleThirdPerson = useCallback(() => {
    if (!config.thirdPerson) return;
    setThirdPerson((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(VIEW_STORAGE_KEY, next ? "third" : "first");
      } catch {
        // Not remembered, still switched.
      }
      return next;
    });
  }, [config.thirdPerson]);

  return {
    config,
    on,
    profile,
    updateProfile,
    thirdPerson: config.thirdPerson && thirdPerson,
    toggleThirdPerson,
    client,
    chatOn,
    chatOpen: chatOpen && chatOn,
    setChatOpen,
    characterOpen,
    setCharacterOpen,
  };
}
