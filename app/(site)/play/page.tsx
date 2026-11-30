/**
 * app/(site)/play/page.tsx — the Arcade: four games and their top players.
 */
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Leaderboard } from "@/components/games/Leaderboard";
import { Chip } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/Section";
import { getSiteSettings } from "@/lib/content";
import { GAMES } from "@/lib/games/catalog";
import { getLeaderboard } from "@/lib/games/server";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Arcade",
  description: "Four small games about the craft: fix a CI/CD pipeline, hunt the bad log line, pack pods onto nodes, and type code fast.",
  alternates: { canonical: "/play" },
};

export default async function PlayPage() {
  const settings = await getSiteSettings();
  if (!settings.features.arcade) notFound();
  const boards = await Promise.all(GAMES.map((game) => getLeaderboard(game.id)));

  return (
    <>
      <PageHeader kicker="Arcade" title="Four games about the craft" lede="Short, original, a little nerdy. Every score is checked by the server before it goes on the board." />
      <div className="container-page py-12 sm:py-16">
        <ul className="grid gap-4 md:grid-cols-2">
          {GAMES.map((game, i) => (
            <li key={game.id}>
              <article className="group relative flex h-full flex-col rounded-2xl border bg-panel/40 p-6 transition-colors hover:border-line-strong hover:bg-panel">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold tracking-tight">
                    <Link href={`/play/${game.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
                      {game.name}
                    </Link>
                  </h2>
                  <Chip>{game.theme}</Chip>
                </div>
                <p className="mt-2 text-muted">{game.tagline}</p>
                <div className="mt-5 flex-1">
                  <p className="kicker mb-1">Top players</p>
                  <Leaderboard entries={boards[i].slice(0, 3)} compact />
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-fg">
                  Play <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
