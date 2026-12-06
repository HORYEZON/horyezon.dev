/**
 * components/projects/ProjectCover.tsx — a project's cover image.
 *
 * If the project has an uploaded cover, that's shown. Otherwise a cover is
 * drawn in code from the project's accent colour: a grid, a soft glow,
 * concentric rings (the Horyezon motif) and the project's initials, so every
 * card looks intentional before any screenshot is uploaded.
 *
 * Since v1.7 (Admin → Work cards, lib/work.ts) a card can play a short clip
 * instead (CardVideo: muted, looping, only while on screen; `motion` turns it
 * on, so only the cards play and a case study's header stays still), and the
 * drawing takes the card's own circle colours, big letters and version.
 *
 * Text inside the drawing is SVG and aria-hidden: it's decoration, the
 * project's name is always written next to it.
 */
import type { Project } from "@/lib/content/types";
import { cn } from "@/lib/utils";
import { cardArt, type WorkCardStyle } from "@/lib/work";
import { CardVideo } from "./CardVideo";

/** "Kalamari — House of Arts" → "KA"; "WORLD LINE" → "WL"; "KStudio" → "KS". */
export function initials(name: string): string {
  const main = name.split(" — ")[0].trim();
  const words = main.split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const capitals = main.match(/[A-Z]/g);
  if (capitals && capitals.length > 1) return capitals.slice(0, 2).join("");
  return main.slice(0, 2).toUpperCase();
}

type ProjectCoverProps = {
  project: Pick<Project, "name" | "slug" | "accentColor" | "coverImage" | "version">;
  className?: string;
  /** Above the fold (the case study's header): load it first. */
  priority?: boolean;
  /** Admin → Work cards' look for this project (v1.7). */
  card?: WorkCardStyle;
  /** Play the card's clip, if it has one (the cards do; a case study's header doesn't). */
  motion?: boolean;
  /** The admin's preview: show the drawing even when there's a clip or a cover. */
  artOnly?: boolean;
};

export function ProjectCover({ project, className, priority = false, card, motion = false, artOnly = false }: ProjectCoverProps) {
  const frame = cn("relative aspect-[16/10] overflow-hidden rounded-xl border bg-panel", className);
  const art = cardArt(project, card, initials(project.name));

  if (motion && card?.video && !artOnly) {
    return (
      <div className={frame}>
        {/* The drawing stays underneath: it's what shows when there's no still and the clip hasn't started. */}
        {card.poster || project.coverImage ? null : <RingArt art={art} />}
        <CardVideo src={card.video} poster={card.poster ?? project.coverImage} name={project.name.split(" — ")[0]} />
      </div>
    );
  }

  if (project.coverImage && !artOnly) {
    return (
      <div className={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP from R2 (see next.config.ts) */}
        <img
          src={project.coverImage}
          alt={`${project.name}, screenshot`}
          width={1600}
          height={1000}
          className="size-full object-cover"
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
        />
      </div>
    );
  }

  return (
    <div className={frame} aria-hidden="true">
      <RingArt art={art} />
    </div>
  );
}

/** The drawn cover: a grid, a soft glow and the big letters in the inner circle's colour, three circles, and the caption. */
function RingArt({ art }: { art: ReturnType<typeof cardArt> }) {
  const [outer, middle, inner] = art.rings;
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage: "radial-gradient(ellipse at 70% 40%, black 30%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse at 70% 40%, black 30%, transparent 75%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{ background: `radial-gradient(circle at 78% 30%, ${inner}40, transparent 55%)` }}
      />
      <svg viewBox="0 0 160 100" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
        <g fill="none">
          <circle cx="122" cy="34" r="46" stroke={outer} strokeWidth="0.5" opacity="0.35" />
          <circle cx="122" cy="34" r="34" stroke={middle} strokeWidth="0.6" opacity="0.55" />
          <circle cx="122" cy="34" r="22" stroke={inner} strokeWidth="1.4" strokeDasharray="118 4 3 3 3 7" opacity="0.9" />
        </g>
        <text
          x="12"
          y="62"
          fill={inner}
          style={{ font: "600 30px var(--font-geist-sans), sans-serif", letterSpacing: "-1.5px" }}
        >
          {art.name}
        </text>
        <text x="12" y="88" className="fill-subtle" style={{ font: "500 6px var(--font-geist-mono), monospace", letterSpacing: "0.8px" }}>
          {art.caption}
        </text>
      </svg>
    </div>
  );
}
