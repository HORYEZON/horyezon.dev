/**
 * lib/pwa-install.ts (ported from kalamari.arts)
 *
 * Whether this browser can install the site as an app right now, for the
 * footer's "Install the app" button (components/pwa/InstallAppButton.tsx).
 *
 *   - Chrome, Edge, Samsung Internet: the browser offers a one-time
 *     `beforeinstallprompt` event once the manifest and service worker check
 *     out. It's caught (from the very first moment, by the inline script in
 *     app/layout.tsx, so it can't fire before React is listening) and kept,
 *     and the button calls its prompt().
 *   - iPhone/iPad: there's no such event; installing is Share → Add to Home
 *     Screen, so the button shows those steps instead.
 *   - Already running as the installed app, or just installed: no button.
 *
 * A tiny external store, read with useSyncExternalStore.
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export interface InstallState {
  /** False until the browser has been looked at (always false on the server). */
  ready: boolean;
  /** The browser's own install dialog can be opened. */
  canPrompt: boolean;
  /** iPhone/iPad, where installing is Share → Add to Home Screen. */
  ios: boolean;
  /** Running as the installed app, or installed during this visit. */
  installed: boolean;
}

const SERVER_STATE: InstallState = { ready: false, canPrompt: false, ios: false, installed: false };

let deferred: InstallPromptEvent | null = null;
let installedThisVisit = false;
let started = false;
let state: InstallState = SERVER_STATE;
const listeners = new Set<() => void>();

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as a Mac; a touch screen gives it away.
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function update() {
  state = {
    ready: true,
    canPrompt: deferred !== null,
    ios: isIos(),
    installed: installedThisVisit || isStandalone(),
  };
  listeners.forEach((listener) => listener());
}

/** Starts watching (once per page). Called by PwaRegister on mount. */
export function startInstallWatch() {
  if (started || typeof window === "undefined") return;
  started = true;
  const early = (window as Window & { __installPrompt?: InstallPromptEvent }).__installPrompt;
  if (early) deferred = early;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    update();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installedThisVisit = true;
    update();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener?.("change", update);
  update();
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getInstallState = () => state;
export const getServerInstallState = () => SERVER_STATE;

/** Opens the browser's install dialog. A prompt can only be used once, so it's spent either way. */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = deferred;
  if (!event) return "unavailable";
  deferred = null;
  update();
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return "dismissed";
  }
}
