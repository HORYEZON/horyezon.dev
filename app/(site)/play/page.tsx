/**
 * app/(site)/play/page.tsx — the Arcade.
 *
 * v0.3: the line-up. The games themselves arrive in v0.6 (Phase 5).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Chip } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/Section";
import { getSiteSettings } from "@/lib/content";
import { GAMES } from "@/lib/games/catalog";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Arcade",
  description: "Four small games about the craft: CI/CD, incident response, scheduling and typing code.",
  alternates: { canonical: "/play" },
};

export default async function PlayPage() {
  const settings = await getSiteSettings();
  if (!settings.features.arcade) notFound();

  return (
    <>
      <PageHeader kicker="Arcade" title="Four games about the craft" lede="Short, original, a little nerdy. Each has a leaderboard." />
      <div className="container-page py-12 sm:py-16">
        <p className="mb-8 font-mono text-xs text-subtle">The games open in v0.6.</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {GAMES.map((game) => (
            <li key={game.id} className="rounded-2xl border bg-panel/40 p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold tracking-tight">{game.name}</h2>
                <Chip>{game.theme}</Chip>
              </div>
              <p className="mt-2 text-muted">{game.tagline}</p>
              <ul className="mt-4 space-y-1.5 font-mono text-xs text-subtle">
                {game.rules.map((rule) => (
                  <li key={rule}>— {rule}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
