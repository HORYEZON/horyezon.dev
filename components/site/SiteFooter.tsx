/**
 * components/site/SiteFooter.tsx — the footer, with the build it's running.
 *
 * The bottom line shows the commit and when it was built (from Vercel's git
 * variables, or `git rev-parse` locally; see next.config.ts) — a small DevOps
 * tell, and handy for checking which deploy you're looking at.
 */
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import type { SiteSettings } from "@/lib/content/site";
import type { Project } from "@/lib/content/types";
import { env } from "@/lib/env";
import { ALL_PAGES, visibleNav } from "@/lib/site-nav";
import { AvailabilityBadge } from "./AvailabilityBadge";

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="kicker">{title}</h2>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

const linkClass = "text-muted transition-colors hover:text-fg";

export function SiteFooter({ settings, projects }: { settings: SiteSettings; projects: Project[] }) {
  const commit = env.build.commit?.slice(0, 7) ?? "local";
  const builtAt = env.build.time ? new Date(env.build.time) : null;
  const pages = visibleNav(ALL_PAGES, settings.features).filter((page) => page.href !== "/");

  return (
    <footer className="border-t">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Logo size={28} />
            <span className="font-semibold tracking-tight">{settings.brand.company}</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Products by {settings.brand.shortName}, and the portfolio of {settings.person.name},{" "}
            {settings.person.title.toLowerCase()}.
          </p>
          <AvailabilityBadge availability={settings.availability} className="mt-5" />
        </div>

        <FooterColumn title="Explore">
          {pages.map((page) => (
            <li key={page.href}>
              <Link href={page.href} className={linkClass}>
                {page.label}
              </Link>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Products">
          {projects.map((project) => (
            <li key={project.slug}>
              <Link href={`/work/${project.slug}`} className={linkClass}>
                {project.name.split(" — ")[0]}
              </Link>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Elsewhere">
          {settings.socials.map((social) => (
            <li key={social.url}>
              <a href={social.url} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-center gap-2`}>
                <Icon name={social.icon} size={15} />
                {social.label}
              </a>
            </li>
          ))}
          {settings.person.email ? (
            <li>
              <a href={`mailto:${settings.person.email}`} className={`${linkClass} inline-flex items-center gap-2`}>
                <Icon name="mail" size={15} />
                Email
              </a>
            </li>
          ) : null}
          {settings.person.resumeUrl ? (
            <li>
              <a href={settings.person.resumeUrl} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-center gap-2`}>
                <Icon name="file-text" size={15} />
                Résumé
              </a>
            </li>
          ) : null}
        </FooterColumn>
      </div>

      <div className="border-t">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5 font-mono text-xs text-subtle">
          <span>
            © {new Date().getFullYear()} {settings.brand.company}
          </span>
          <span>
            build <span className="text-muted">{commit}</span>
            {builtAt ? (
              <>
                {" · "}
                <time dateTime={builtAt.toISOString()}>
                  {builtAt.toISOString().slice(0, 16).replace("T", " ")} UTC
                </time>
              </>
            ) : null}
            {env.build.region ? ` · ${env.build.region}` : null}
          </span>
        </div>
      </div>
    </footer>
  );
}
