/**
 * app/(site)/layout.tsx — the public site's frame: header, page, footer.
 *
 * "(site)" is a route group: it shares this layout without adding "/site"
 * to the URL. The admin (app/admin) has its own layout instead.
 */
import { Analytics } from "@vercel/analytics/next";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getProjects, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-4 focus:py-2 focus:text-bg"
      >
        Skip to content
      </a>
      <SiteHeader settings={settings} projects={projects} />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} projects={projects} />
      {/* Page views only (no cookies). Only on Vercel: elsewhere its script
          404s and fills the console (and local Lighthouse runs) with errors. */}
      {env.isVercel ? <Analytics /> : null}
    </>
  );
}
