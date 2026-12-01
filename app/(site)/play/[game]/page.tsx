/**
 * app/(site)/play/[game]/page.tsx — one game: play it, and its top ten.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GamePreviewReel } from "@/components/games/GamePreviewReel";
import { GameShell } from "@/components/games/GameShell";
import { Leaderboard } from "@/components/games/Leaderboard";
import { Chip } from "@/components/ui/Badge";
import { getSiteSettings } from "@/lib/content";
import { GAMES, getGame } from "@/lib/games/catalog";
import { reelLogos } from "@/lib/games/logos";
import { getLeaderboard } from "@/lib/games/server";

export const revalidate = 300;

type Params = { params: Promise<{ game: string }> };

export function generateStaticParams() {
  return GAMES.map((game) => ({ game: game.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const game = getGame((await params).game);
  if (!game) return { title: "Not found" };
  return { title: `${game.name} · Arcade`, description: game.tagline, alternates: { canonical: `/play/${game.id}` } };
}

export default async function GamePage({ params }: Params) {
  const game = getGame((await params).game);
  const settings = await getSiteSettings();
  if (!game || !settings.features.arcade) notFound();
  const entries = await getLeaderboard(game.id);

  return (
    <div className="container-page py-12 sm:py-16">
      <nav aria-label="Breadcrumb" className="font-mono text-xs text-subtle">
        <Link href="/play" className="hover:text-fg">
          Arcade
        </Link>{" "}
        / <span className="text-muted">{game.id}</span>
      </nav>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl font-semibold tracking-display">{game.name}</h1>
        <Chip>{game.theme}</Chip>
      </div>
      <p className="mt-3 max-w-2xl text-lg text-muted">{game.tagline}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_18rem]">
        <section aria-label={game.name} className="min-w-0 rounded-2xl border bg-panel/30 p-4 sm:p-6">
          <GameShell game={game} preview={<GamePreviewReel game={game.id} logos={reelLogos(game.id)} className="mx-auto max-w-md" />} />
        </section>
        <aside aria-labelledby="leaderboard-heading">
          <h2 id="leaderboard-heading" className="kicker mb-3">
            Leaderboard
          </h2>
          <Leaderboard entries={entries} />
        </aside>
      </div>
    </div>
  );
}
