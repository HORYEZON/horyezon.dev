/**
 * lib/museum/live/profileStorage.ts — the visitor's own character on their
 * device (localStorage), and their first/third person choice.
 *
 * Ported from kalamari.arts (lib/museum/live/profileStorage.ts) with this
 * site's keys. Browser-only, and kept apart from profile.ts so the Worker,
 * which bundles profile.ts, never sees `window`.
 */
import { cleanName, randomLook, sanitizeLook, type LiveProfile } from "./profile";

export const PROFILE_STORAGE_KEY = "horyezon:live-profile";
export const VIEW_STORAGE_KEY = "horyezon:live-view";

export interface StoredProfile extends LiveProfile {
  /** False until the visitor opens "My character" and changes something: the name stays "Visitor 1234" until then. */
  chosen: boolean;
}

export function loadProfile(): StoredProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredProfile>;
      return { name: cleanName(parsed.name), look: sanitizeLook(parsed.look), chosen: parsed.chosen === true };
    }
  } catch {
    // Storage blocked or the value unreadable: a fresh look below.
  }
  const fresh: StoredProfile = { name: "", look: randomLook(), chosen: false };
  saveProfile(fresh);
  return fresh;
}

export function saveProfile(profile: StoredProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ name: cleanName(profile.name), look: sanitizeLook(profile.look), chosen: profile.chosen }));
  } catch {
    // Private mode: the look lasts for this visit only.
  }
}
