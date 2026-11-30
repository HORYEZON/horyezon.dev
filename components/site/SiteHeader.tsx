/**
 * components/site/SiteHeader.tsx — the header (server side).
 *
 * Gathers what the header and the ⌘K palette show (nav, projects, links)
 * from the site's content, then hands it to the client HeaderBar.
 */
import type { SiteSettings } from "@/lib/content/site";
import type { Project } from "@/lib/content/types";
import { ALL_PAGES, PRIMARY_NAV, visibleNav } from "@/lib/site-nav";
import type { PaletteItem } from "./CommandPalette";
import { HeaderBar } from "./HeaderBar";

function paletteItems(settings: SiteSettings, projects: Project[], assistantName: string | null): PaletteItem[] {
  const pages: PaletteItem[] = visibleNav(ALL_PAGES, settings.features).map((page) => ({
    id: `page:${page.href}`,
    group: "Go to",
    label: page.label,
    hint: page.description,
    href: page.href,
  }));

  const work: PaletteItem[] = projects.flatMap((project) => {
    const items: PaletteItem[] = [
      {
        id: `project:${project.slug}`,
        group: "Projects",
        label: project.name,
        hint: project.tagline,
        href: `/work/${project.slug}`,
        keywords: `${project.slug} ${project.stack.join(" ")} case study`,
      },
    ];
    if (project.liveUrl) {
      items.push({
        id: `live:${project.slug}`,
        group: "Elsewhere",
        label: `Open ${new URL(project.liveUrl).host}`,
        hint: `${project.name}, live`,
        href: project.liveUrl,
        external: true,
        keywords: project.slug,
      });
    }
    return items;
  });

  const elsewhere: PaletteItem[] = settings.socials.map((social) => ({
    id: `social:${social.url}`,
    group: "Elsewhere",
    label: social.label,
    hint: social.url.replace(/^https?:\/\//, ""),
    href: social.url,
    external: true,
  }));

  const actions: PaletteItem[] = [
    { id: "action:theme", group: "Actions", label: "Toggle light / dark theme", action: "toggle-theme", keywords: "dark light mode" },
  ];
  if (assistantName) {
    actions.unshift({
      id: "action:ask",
      group: "Actions",
      label: assistantName,
      hint: "Questions about the work, answered",
      action: "ask-ryan",
      keywords: "ai chat assistant question help",
    });
  }
  if (settings.person.email) {
    actions.push({ id: "action:email", group: "Actions", label: "Copy email address", hint: settings.person.email, action: "copy-email" });
  }

  return [...pages, ...work, ...actions, ...elsewhere];
}

type SiteHeaderProps = {
  settings: SiteSettings;
  projects: Project[];
  /** The assistant's name when it's on (adds it to the palette), else null. */
  assistantName: string | null;
};

export function SiteHeader({ settings, projects, assistantName }: SiteHeaderProps) {
  return (
    <HeaderBar
      shortName={settings.brand.shortName}
      knownAs={settings.person.knownAs}
      nav={visibleNav(PRIMARY_NAV, settings.features)}
      paletteItems={paletteItems(settings, projects, assistantName)}
      email={settings.person.email}
    />
  );
}
