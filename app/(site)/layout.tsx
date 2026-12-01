/**
 * app/(site)/layout.tsx — the public site's frame: header, page, footer, and
 * the Ask Ryan button (when the assistant is on).
 *
 * "(site)" is a route group: it shares this layout without adding "/site"
 * to the URL. The admin (app/admin) has its own layout instead.
 */
import { Analytics } from "@vercel/analytics/next";
import { AskRyanLauncher } from "@/components/assistant/AskRyanLauncher";
import { EntranceSlot } from "@/components/entrance/EntranceSlot";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { assistantWidget } from "@/lib/assistant/widget";
import { getProjects, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";
import { getStatus } from "@/lib/status";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, projects, status] = await Promise.all([getSiteSettings(), getProjects(), getStatus()]);
  const askRyan = assistantWidget(settings);

  return (
    <>
      {/* Admin → Entrance: hidden unless the <head> script opened it (home page, first visit). */}
      {settings.entrance.mode !== "off" ? <EntranceSlot settings={settings.entrance} logo={settings.logo} /> : null}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-4 focus:py-2 focus:text-bg"
      >
        Skip to content
      </a>
      <SiteHeader settings={settings} projects={projects} assistantName={askRyan?.name ?? null} />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} projects={projects} status={status} />
      {askRyan ? <AskRyanLauncher widget={askRyan} /> : null}
      {/* Page views only (no cookies). Only on Vercel: elsewhere its script
          404s and fills the console (and local Lighthouse runs) with errors. */}
      {env.isVercel ? <Analytics /> : null}
    </>
  );
}
