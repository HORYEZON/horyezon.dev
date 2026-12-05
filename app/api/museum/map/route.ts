/**
 * GET /api/museum/map — the Museum Room's "M" map: kalamari.arts' and
 * scriptovernovel.music's museums and their open rooms, each with the link
 * that lands a visitor in it (lib/museum/map.ts). Public.
 *
 * Read from each site's own feed, cached 5 minutes here and at the CDN, so
 * opening the map is one quick same-site request. Documented in lib/openapi.ts.
 */
import { apiError } from "@/lib/http";
import { getMuseumMap } from "@/lib/museum/map";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const museums = await getMuseumMap();
    return Response.json({ museums }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (error) {
    return apiError(error);
  }
}
