/**
 * components/site/SiteFooter.tsx — the footer, with the visitor count, "Install
 * the app", and the build it's running.
 *
 * The bottom line shows the overall status (linking to /status) and the
 * commit and time of the build (from Vercel's git variables, or `git
 * rev-parse` locally; see next.config.ts): a small DevOps tell, and handy for
 * checking which deploy you're looking at.
 *
 * Two quiet links (v1.3, the owner's ask, like kalamari.arts' footer): the
 * word "portfolio" opens the admin (its sign-in page for anyone else), and
 * the © line opens the company's Facebook page.
 */
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { OverallLine } from "@/components/status/StatusParts";
import { Icon } from "@/components/ui/Icon";
import type { SiteSettings } from "@/lib/content/site";
import type { Project } from "@/lib/content/types";
import { env, features } from "@/lib/env";
import type { StatusReport } from "@/lib/status/types";
import { ALL_PAGES, visibleNav } from "@/lib/site-nav";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { VisitorCount } from "./VisitorCount";

/** Horyezon Indie Solutions Inc.'s Facebook page (the same link as kalamari.arts' footer). */
const HORYEZON_FACEBOOK = "https://www.facebook.com/horyezon.dev/";

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="kicker">{title}</h2>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

const linkClass = "text-muted transition-colors hover:text-fg";

export function SiteFooter({ settings, projects, status }: { settings: SiteSettings; projects: Project[]; status: StatusReport | null }) {
  const commit = env.build.commit?.slice(0, 7) ?? "local";
  const builtAt = env.build.time ? new Date(env.build.time) : null;
  const pages = visibleNav(ALL_PAGES, settings.features).filter((page) => page.href !== "/");

  return (
    <footer className="border-t">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Logo size={28} place="footer" />
            <span className="font-semibold tracking-tight">{settings.brand.company}</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Products by {settings.brand.shortName}, and the{" "}
            {/* The owner's quiet way into the admin, as kalamari.arts' "Calamares" and
                scriptovernovel.music's "ambience" are (v1.3). Not prefetched: it would
                fetch the admin's code on every public page. */}
            <Link href="/admin" prefetch={false} className="transition-colors hover:text-fg hover:underline">
              portfolio
            </Link>{" "}
            of {settings.person.name}: {settings.person.title}.
          </p>
          <AvailabilityBadge availability={settings.availability} className="mt-5" />
          {/* Settings → Features: the visitor count (it needs the database) and "Install the app". */}
          {(settings.features.visitorCount && features.database) || settings.features.installApp ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {settings.features.visitorCount && features.database ? <VisitorCount /> : null}
              {settings.features.installApp ? <InstallAppButton appName={settings.brand.shortName} /> : null}
            </div>
          ) : null}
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
        {/* pb-20: room for the floating Ask Rye button, so it never covers the build line. */}
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-20 pt-5 font-mono text-xs text-subtle">
          {/* The company's Facebook page, as kalamari.arts' and scriptovernovel.music's footers link it (v1.3). */}
          <a href={HORYEZON_FACEBOOK} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-fg">
            © {new Date().getFullYear()} {settings.brand.company}
          </a>
          {status && status.overall !== "unknown" ? (
            <Link href="/status" className="transition-colors hover:text-fg">
              <OverallLine state={status.overall} />
            </Link>
          ) : null}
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
