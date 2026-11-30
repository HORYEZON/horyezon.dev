/**
 * components/projects/ProjectCover.tsx — a project's cover image.
 *
 * If the project has an uploaded cover, that's shown. Otherwise a cover is
 * drawn in code from the project's accent colour: a grid, a soft glow,
 * concentric rings (the Horyezon motif) and the project's initials, so every
 * card looks intentional before any screenshot is uploaded.
 *
 * Text inside the drawing is SVG and aria-hidden: it's decoration, the
 * project's name is always written next to it.
 */
import type { Project } from "@/lib/content/types";
import { cn } from "@/lib/utils";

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
};

export function ProjectCover({ project, className, priority = false }: ProjectCoverProps) {
  const frame = cn("relative aspect-[16/10] overflow-hidden rounded-xl border bg-panel", className);

  if (project.coverImage) {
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

  const accent = project.accentColor;
  return (
    <div className={frame} aria-hidden="true">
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
        style={{ background: `radial-gradient(circle at 78% 30%, ${accent}40, transparent 55%)` }}
      />
      <svg viewBox="0 0 160 100" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke={accent}>
          <circle cx="122" cy="34" r="46" strokeWidth="0.5" opacity="0.35" />
          <circle cx="122" cy="34" r="34" strokeWidth="0.6" opacity="0.55" />
          <circle cx="122" cy="34" r="22" strokeWidth="1.4" strokeDasharray="118 4 3 3 3 7" opacity="0.9" />
        </g>
        <text
          x="12"
          y="62"
          fill={accent}
          style={{ font: "600 30px var(--font-geist-sans), sans-serif", letterSpacing: "-1.5px" }}
        >
          {initials(project.name)}
        </text>
        <text x="12" y="88" className="fill-subtle" style={{ font: "500 6px var(--font-geist-mono), monospace", letterSpacing: "0.8px" }}>
          {project.slug.toUpperCase()}
          {project.version ? ` · ${project.version}` : ""}
        </text>
      </svg>
    </div>
  );
}
