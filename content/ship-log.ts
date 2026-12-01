/**
 * content/ship-log.ts — recent releases across the products (built-in content).
 *
 * Taken from each repo's release commits ("v7.8: …"), newest first. After
 * `yarn db:seed`, new entries are added in Admin → Ship log.
 */
import type { ShipLogEntry } from "@/lib/content/types";

/** Keeps the list below readable: one line per release. */
function release(
  projectSlug: string,
  version: string,
  date: string,
  title: string
): ShipLogEntry {
  return {
    id: `ship-${projectSlug}-${version.replace(/\./g, "-")}`,
    projectSlug,
    version,
    title,
    body: "",
    url: null,
    shippedAt: `${date}T00:00:00.000Z`,
    category: "",
    published: true,
  };
}

export const builtInShipLog: ShipLogEntry[] = [
  release("kalamari-arts", "v7.8", "2026-11-29", "Digital Museum: the About room's Calling Card flips without going through the wall"),
  release("scriptovernovel-music", "v6.28", "2026-11-29", "Digital Museum: the About room's Calling Card flips without going through the wall"),
  release("kstudio", "v1.30", "2026-11-29", "Multiplayer: guests see each other, with name tags, chat and third person (Pro and up)"),
  release("kalamari-arts", "v7.7", "2026-11-29", "Draw with Kalamari: Graffiti — walls to spray, with spray cans, drips, stencils, a paint marker, a roller, stickers and tag lettering"),
  release("kstudio", "v1.29", "2026-11-29", "The Lyrics Wall in eight styles, a size for each, and the guest's own pick"),
  release("scriptovernovel-music", "v6.27", "2026-11-29", "Digital Museum: Multiplayer — visitors see each other, name tags, chat, third person, and Admin → Multiplayer with Filter words"),
  release("kstudio", "v1.28", "2026-11-29", "The Music Room's Lyrics Wall: bigger words, the lines closer, and a sample line in the Scene Editor"),
  release("kalamari-arts", "v7.6", "2026-11-23", "Digital Museum: Multiplayer — visitors see each other, name tags, chat, third person, and Admin → Multiplayer with Filter words"),
  release("kalamari-arts", "v7.5", "2026-11-23", "Digital Museum: the Co-Drawing Room — your own drawings on easels, drawn on right in the museum"),
  release("scriptovernovel-music", "v6.26", "2026-11-23", "Digital Museum: share lyrics as a card from the Vinyl Room's deck"),
  release("scriptovernovel-music", "v6.25", "2026-11-23", "Digital Museum: the Lyrics Wall gets a size for each lyric style, Focus closes up, and Blur fade loses its dark ghost"),
  release("kalamari-arts", "v7.4", "2026-11-22", "Digital Museum: Save in the Scene Editor's toolbar, and a history of what was done"),
  release("kstudio", "v1.27", "2026-11-22", "The Scene Editor: Save in the toolbar, and a history of what was done"),
  release("scriptovernovel-music", "v6.24", "2026-11-22", "Digital Museum: the Recording Room's stations are on the minimap"),
  release("kstudio", "v1.25", "2026-11-21", "Search and notifications: ⌘K and a bell, on the dashboard and in the Superadmin"),
];
