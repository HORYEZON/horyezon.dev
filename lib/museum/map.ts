/**
 * lib/museum/map.ts — the Museum Room's "M" map (v1.3): kalamari.arts' and
 * scriptovernovel.music's museums side by side, every room a link that lands
 * the visitor in that room.
 *
 * The owner, 12/05/26: "combined maps ng kalamari.arts and s/n tapos once nag
 * click ako redirected ako sa specific room na pinindot ko dynamically". Each
 * site lists its open rooms at GET /api/digital-museum/map (kalamari v7.14,
 * S/N v6.30, added for this), and walks a visitor into one with
 * /gallery/museum?roomId=<id>. So the map follows each museum as its owner
 * changes it, with nothing kept by hand here.
 *
 * parseRoomFeed() is pure (tested); getMuseumMap() fetches, server-side, with
 * a 5-minute cache and a 5-second limit, and never throws: a site that
 * doesn't answer is shown as "can't reach it right now".
 */
import "server-only";
import { getProject } from "@/lib/content";

/** The museums on the map, by their project's slug (the base address is the project's live URL). */
export const MUSEUM_MAP_SOURCES = [
  { projectSlug: "kalamari-arts", path: "/gallery/museum" },
  { projectSlug: "scriptovernovel-music", path: "/gallery/museum" },
] as const;

export type MapRoom = { id: string; name: string; roomType: string; floor: number; href: string };

export type MapMuseum = {
  slug: string;
  name: string;
  accentColor: string;
  /** The museum's front door (its first room). */
  href: string;
  state: "open" | "closed" | "unreachable";
  rooms: MapRoom[];
};

const ID = /^[\w-]{1,64}$/;
const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** A site's feed to rooms with their links. Anything malformed is dropped; nothing is trusted to be HTML. */
export function parseRoomFeed(body: unknown, base: string, path: string): { enabled: boolean; rooms: MapRoom[] } {
  const feed = body && typeof body === "object" ? (body as { enabled?: unknown; rooms?: unknown }) : {};
  const enabled = feed.enabled === true;
  const rooms = (Array.isArray(feed.rooms) ? feed.rooms : [])
    .slice(0, 60)
    .flatMap((raw): MapRoom[] => {
      const room = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const id = typeof room.id === "string" ? room.id : "";
      const name = clean(room.name, 60);
      if (!ID.test(id) || !name) return [];
      return [
        {
          id,
          name,
          roomType: clean(room.roomType, 32) || "GALLERY",
          floor: typeof room.floor === "number" && Number.isInteger(room.floor) && room.floor >= 0 && room.floor < 10 ? room.floor : 0,
          href: `${base}${path}?roomId=${encodeURIComponent(id)}`,
        },
      ];
    });
  return { enabled, rooms: enabled ? rooms : [] };
}

export async function getMuseumMap(): Promise<MapMuseum[]> {
  const museums = await Promise.all(
    MUSEUM_MAP_SOURCES.map(async (source): Promise<MapMuseum | null> => {
      const project = await getProject(source.projectSlug);
      const base = project?.liveUrl?.replace(/\/+$/, "");
      if (!project || !base) return null;
      const museum = { slug: project.slug, name: project.name, accentColor: project.accentColor, href: `${base}${source.path}` };
      try {
        const response = await fetch(`${base}/api/digital-museum/map`, {
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(5000),
          next: { revalidate: 300 },
        });
        if (!response.ok) throw new Error(String(response.status));
        const feed = parseRoomFeed(await response.json(), base, source.path);
        return { ...museum, state: feed.enabled ? "open" : "closed", rooms: feed.rooms };
      } catch {
        return { ...museum, state: "unreachable", rooms: [] };
      }
    })
  );
  return museums.filter((museum): museum is MapMuseum => museum !== null);
}
