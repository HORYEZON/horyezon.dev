/**
 * lib/games/logos.ts — the tech logos behind Guess the Logo and Where Does It
 * Belong? (server only: the drawings stay here, and each round sends only
 * the few it needs).
 *
 * The drawings are Simple Icons (simple-icons, CC0): one SVG path each, in a
 * 24 × 24 box, with the brand's colour. The logos and names are trademarks of
 * their owners, shown to name the tools; the games say so.
 *
 * `domain` is where a tool mostly lives. `sortable` is false for the ones
 * that honestly belong to more than one bin (Next.js is front end and back
 * end; Prisma sits between the server and the database…): Guess the Logo
 * uses them, the sorting game never asks.
 */
import "server-only";
import * as icons from "simple-icons";

import type { Domain, LogoData } from "./logoquiz";

export type TechLogo = LogoData;

// [simple-icons export, domain, sortable]
const LIST: Array<[{ slug: string; title: string; hex: string; path: string }, Domain, boolean]> = [
  [icons.siReact, "frontend", true],
  [icons.siVuedotjs, "frontend", true],
  [icons.siAngular, "frontend", true],
  [icons.siSvelte, "frontend", true],
  [icons.siNextdotjs, "frontend", false],
  [icons.siNuxt, "frontend", false],
  [icons.siTailwindcss, "frontend", true],
  [icons.siVite, "frontend", true],
  [icons.siAstro, "frontend", true],
  [icons.siRedux, "frontend", true],
  [icons.siSass, "frontend", true],
  [icons.siHtml5, "frontend", true],
  [icons.siJquery, "frontend", true],
  [icons.siSolid, "frontend", true],
  [icons.siRemix, "frontend", false],
  [icons.siEmberdotjs, "frontend", true],

  [icons.siNodedotjs, "backend", true],
  [icons.siExpress, "backend", true],
  [icons.siNestjs, "backend", true],
  [icons.siDjango, "backend", true],
  [icons.siFlask, "backend", true],
  [icons.siFastapi, "backend", true],
  [icons.siSpring, "backend", true],
  [icons.siRubyonrails, "backend", true],
  [icons.siLaravel, "backend", true],
  [icons.siGo, "backend", false],
  [icons.siRust, "backend", false],
  [icons.siPhp, "backend", true],
  [icons.siDeno, "backend", true],
  [icons.siBun, "backend", true],
  [icons.siDotnet, "backend", true],
  [icons.siGraphql, "backend", false],
  [icons.siKotlin, "backend", false],
  [icons.siElixir, "backend", true],

  [icons.siPostgresql, "database", true],
  [icons.siMysql, "database", true],
  [icons.siMongodb, "database", true],
  [icons.siRedis, "database", true],
  [icons.siSqlite, "database", true],
  [icons.siMariadb, "database", true],
  [icons.siSupabase, "database", false],
  [icons.siPrisma, "database", false],
  [icons.siElasticsearch, "database", true],
  [icons.siNeo4j, "database", true],
  [icons.siApachecassandra, "database", true],
  [icons.siClickhouse, "database", true],
  [icons.siDuckdb, "database", true],
  [icons.siInfluxdb, "database", true],
  [icons.siCouchbase, "database", true],

  [icons.siDocker, "devops", true],
  [icons.siKubernetes, "devops", true],
  [icons.siTerraform, "devops", true],
  [icons.siAnsible, "devops", true],
  [icons.siJenkins, "devops", true],
  [icons.siGithubactions, "devops", true],
  [icons.siGitlab, "devops", true],
  [icons.siPrometheus, "devops", true],
  [icons.siGrafana, "devops", true],
  [icons.siHelm, "devops", true],
  [icons.siArgo, "devops", true],
  [icons.siNginx, "devops", false],
  [icons.siVercel, "devops", true],
  [icons.siCloudflare, "devops", true],
  [icons.siLinux, "devops", true],
  [icons.siGit, "devops", false],
  [icons.siPodman, "devops", true],
  [icons.siDatadog, "devops", true],
  [icons.siPulumi, "devops", true],
  [icons.siCircleci, "devops", true],
];

export const TECH_LOGOS: TechLogo[] = LIST.map(([icon, domain, sortable]) => ({
  slug: icon.slug,
  title: icon.title,
  hex: `#${icon.hex}`,
  path: icon.path,
  domain,
  sortable,
}));

export const LOGO_CREDIT = "Logos: Simple Icons (CC0). The logos and names are trademarks of their owners.";

/** The few logos a game's preview reel shows (components/games/GamePreviewReel.tsx). */
export function reelLogos(game: string): Array<{ title: string; path: string; hex: string }> {
  const slugs = game === "guess-logo" ? ["react", "vuedotjs", "svelte", "angular"] : game === "stack-sort" ? ["react", "nodedotjs", "postgresql", "docker"] : [];
  return slugs.map((slug) => {
    const { title, path, hex } = TECH_LOGOS.find((logo) => logo.slug === slug)!;
    return { title, path, hex };
  });
}
