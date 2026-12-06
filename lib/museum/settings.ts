/**
 * lib/museum/settings.ts — the Museum Room's visitor tools and their looks
 * (Admin → Museum Room, v1.3): which tools a visitor gets, Filter Vision's
 * looks, the minimap in the corner, and the light the room opens in; and
 * since v1.5 the Scene editor's choices: each door's own colour, description
 * and lock, and where the Calling Card hangs.
 *
 * The owner, 12/05/26: reuse kalamari.arts' and scriptovernovel.music's museum
 * buttons (right joystick, filter, dark mode, screenshot with a watermark,
 * 360 share, jump, gyroscope, gamepad, a key guide) and their minimap, with
 * the minimap's settings in the admin "same codebase ng UI layout sa
 * kalamari.arts". The shapes follow kalamari's (lib/museum/minimapHud.ts,
 * lib/museum/visionFilters.ts), trimmed to what one round room has: no
 * artworks, floors or counters; doors and other visitors instead.
 *
 * Stored as the `museum` section of the site settings (lib/content/site.ts
 * validates it), so it needed no database change. Plain types and numbers,
 * no zod, so the Museum Room's client code can import it cheaply.
 */
import { DEFAULT_VISION_FILTER_CONFIG, type CustomVisionFilter } from "./visionFilters";

// ─── The minimap ────────────────────────────────────────────────────────────

export const MINIMAP_LABEL_POSITIONS = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"] as const;
export type MinimapLabelPosition = (typeof MINIMAP_LABEL_POSITIONS)[number];

export const MINIMAP_LABEL_STYLES = ["normal", "bold", "italic", "bold-italic"] as const;
export type MinimapLabelStyle = (typeof MINIMAP_LABEL_STYLES)[number];

/** The two faces this site loads (kalamari offers its theme's six). */
export const MINIMAP_LABEL_FONTS = { sans: "Sans (Geist)", mono: "Mono (Geist Mono)" } as const;
export type MinimapLabelFont = keyof typeof MINIMAP_LABEL_FONTS;

export const MINIMAP_MIN_SIZE = 120;
export const MINIMAP_MAX_SIZE = 360;
export const MINIMAP_MIN_LABEL_SIZE = 8;
export const MINIMAP_MAX_LABEL_SIZE = 20;
export const MINIMAP_MIN_LABEL_SPACING = 0;
export const MINIMAP_MAX_LABEL_SPACING = 20;
export const MINIMAP_MAX_LABEL_LENGTH = 32;

/** The radar card in the corner: kalamari's Minimap HUD, fitted to one round room. */
export type MinimapConfig = {
  /** Shown at all (a phone shows it smaller, and a tap hides it). */
  enabled: boolean;
  /** Card size in CSS pixels on a computer; phones use 70% of it. */
  width: number;
  height: number;
  /** The visitor's own facing wedge. */
  playerColor: string;
  /** A door's mark on the wall. */
  doorColor: string;
  /** The glow on the door the visitor is aiming at, close enough to open. */
  activeColor: string;
  /** Other visitors (Multiplayer). */
  peerColor: string;
  /** The round wall. */
  roomColor: string;
  /** The room's name in the card's padding band. */
  labelEnabled: boolean;
  label: string;
  labelFont: MinimapLabelFont;
  labelStyle: MinimapLabelStyle;
  /** Font size in CSS pixels. */
  labelSize: number;
  labelColor: string;
  labelPosition: MinimapLabelPosition;
  /** Room around the label, between it and the card's edge and the room. */
  labelSpacing: number;
  /** Capitals with a little tracking, the signage look. */
  labelUppercase: boolean;
};

export const MINIMAP_DEFAULTS: MinimapConfig = {
  enabled: true,
  width: 200,
  height: 200,
  playerColor: "#34d399",
  doorColor: "#a3a3ad",
  activeColor: "#7ad6fa",
  peerColor: "#facc15",
  roomColor: "#ffffff",
  labelEnabled: true,
  label: "Museum Room",
  labelFont: "mono",
  labelStyle: "normal",
  labelSize: 10,
  labelColor: "#a3a3ad",
  labelPosition: "top-center",
  labelSpacing: 5,
  labelUppercase: true,
};

// ─── Light ──────────────────────────────────────────────────────────────────

export const LIGHT_MODES = ["dark", "dim", "light"] as const;
export type LightMode = (typeof LIGHT_MODES)[number];
export const LIGHT_MODE_LABELS: Record<LightMode, string> = { dark: "Dark", dim: "Dim", light: "Light" };

/** What each light mode does to the room (components/museum/Room.tsx). Dark is the room as it always was. */
export const LIGHT_PRESETS: Record<
  LightMode,
  { background: string; fog: [number, number]; ambient: number; hemisphere: number; sky: string; ground: string; point: number; wall: string; floor: string; ceiling: string }
> = {
  dark: { background: "#040205", fog: [8, 20], ambient: 0.5, hemisphere: 0.7, sky: "#cdefff", ground: "#08070b", point: 26, wall: "#15141b", floor: "#0c0b10", ceiling: "#09080c" },
  dim: { background: "#0e1016", fog: [10, 26], ambient: 0.85, hemisphere: 1, sky: "#dceffa", ground: "#121319", point: 34, wall: "#2a2c36", floor: "#1b1c23", ceiling: "#14151b" },
  light: { background: "#e6ebf1", fog: [14, 38], ambient: 1.35, hemisphere: 1.3, sky: "#ffffff", ground: "#c4ccd6", point: 30, wall: "#dfe4ea", floor: "#c9cfd7", ceiling: "#f3f5f8" },
};

// ─── The Scene editor (v1.5) ────────────────────────────────────────────────

/**
 * One door's look in the room, set in Admin → Museum Room → Scene editor.
 * The door itself (which project, where it leads, whether it's there at all)
 * stays the project's (Admin → Projects); this only changes how it looks and
 * whether it opens.
 *   color        the door's light, or null for the project's accent colour
 *   description  the words on the door, or null for the project's tagline
 *   locked       shown, but it won't open: it rattles and says lockedMessage
 */
export type DoorStyle = {
  color: string | null;
  description: string | null;
  locked: boolean;
  lockedMessage: string;
};

export const DEFAULT_DOOR_STYLE: DoorStyle = { color: null, description: null, locked: false, lockedMessage: "" };
export const DEFAULT_LOCKED_MESSAGE = "Closed for now. Come back soon.";
export const DOOR_DESCRIPTION_MAX = 160;
export const DOOR_MESSAGE_MAX = 120;

/**
 * Where the Calling Card (Admin → Settings → Calling Card) hangs on the
 * round wall. `angle` is degrees clockwise from where a visitor first looks,
 * like the doors' (lib/museum/layout.ts), or null for "between the first two
 * doors"; `height` is the card's middle above the floor, metres; `scale`
 * multiplies its 1.75 m width (kalamari.arts' About room card, fitted here).
 */
export type CallingCardPlacement = { enabled: boolean; angle: number | null; height: number; scale: number };

export const CARD_HEIGHT_MIN = 0.9;
export const CARD_HEIGHT_MAX = 3.4;
export const CARD_SCALE_MIN = 0.4;
export const CARD_SCALE_MAX = 2.5;
export const CALLING_CARD_DEFAULTS: CallingCardPlacement = { enabled: true, angle: null, height: 1.65, scale: 1 };

// ─── The tools, and the whole section ───────────────────────────────────────

/** Each tool a visitor can be given, with what the admin calls it. */
export const MUSEUM_TOOLS = {
  map: "Map of the other museums (M)",
  filters: "Filter Vision (Q)",
  lightModes: "Light / Dim / Dark (L)",
  screenshot: "Save photo, with the watermark (R)",
  share360: "360° photo to share",
  jump: "Jump (Space, or the button on a phone)",
  gyroscope: "Gyroscope: tilt the phone to look",
  gamepad: "Gamepad: walk, look, jump and open with a controller",
} as const;
export type MuseumTool = keyof typeof MUSEUM_TOOLS;

export type MuseumSettings = {
  tools: Record<MuseumTool, boolean>;
  /** Filter Vision's looks: which built-ins, plus the admin's own colours (kalamari's VisionFilterConfig). */
  filters: { enabledBuiltIns: string[]; custom: CustomVisionFilter[] };
  minimap: MinimapConfig;
  /** The light a first-time visitor walks into; after that, their own pick is remembered. */
  defaultLight: LightMode;
  /** The words in a saved photo's corner, beside the logo. */
  watermarkText: string;
  /** Each door's own look, by project slug (Scene editor, v1.5). A door not listed looks as its project says. */
  doors: Record<string, DoorStyle>;
  /** The Calling Card on the wall (Scene editor, v1.5). */
  callingCard: CallingCardPlacement;
};

export const DEFAULT_MUSEUM_SETTINGS: MuseumSettings = {
  tools: { map: true, filters: true, lightModes: true, screenshot: true, share360: true, jump: true, gyroscope: true, gamepad: true },
  filters: { enabledBuiltIns: [...DEFAULT_VISION_FILTER_CONFIG.enabledBuiltIns], custom: [] },
  minimap: MINIMAP_DEFAULTS,
  defaultLight: "dark",
  watermarkText: "horyezon.dev",
  doors: {},
  callingCard: CALLING_CARD_DEFAULTS,
};

/** The fields Admin → Museum Room → General settings saves (the Scene editor saves `doors` and `callingCard`). */
export const GENERAL_MUSEUM_FIELDS = ["tools", "filters", "minimap", "defaultLight", "watermarkText"] as const;

/** Where a visitor's own light pick is remembered. */
export const LIGHT_STORAGE_KEY = "horyezon:museum:light";
