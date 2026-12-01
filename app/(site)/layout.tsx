/**
 * app/(site)/layout.tsx — the public site's frame: header, the marquee,
 * page, footer, the Ask Ryan button (when the assistant is on), and the
 * service worker that makes it an installable app.
 *
 * "(site)" is a route group: it shares this layout without adding "/site"
 * to the URL. The admin (app/admin) has its own layout instead.
 */
import { Analytics } from "@vercel/analytics/next";
import { AskRyanLauncher } from "@/components/assistant/AskRyanLauncher";
import { EntranceSlot } from "@/components/entrance/EntranceSlot";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { MarqueeBar } from "@/components/site/MarqueeBar";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { assistantWidget } from "@/lib/assistant/widget";
import { getMarquee, getProjects, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";
import { isMarqueeLive } from "@/lib/marquee";
import { getStatus } from "@/lib/status";
import { manilaDay } from "@/lib/utils";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, projects, status, marquee] = await Promise.all([getSiteSettings(), getProjects(), getStatus(), getMarquee()]);
  const askRyan = assistantWidget(settings);
  // Admin → Marquee: today's lines (pages are redrawn every few minutes, so a
  // line's last day ends close to midnight, Manila time).
  const today = manilaDay();
  const marqueeLines = settings.features.marquee ? marquee.filter((item) => isMarqueeLive(item, today)) : [];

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
      <MarqueeBar items={marqueeLines} />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} projects={projects} status={status} />
      {askRyan ? <AskRyanLauncher widget={askRyan} /> : null}
      {/* Settings → Features → Install the app: the offline-ready service worker. */}
      {settings.features.installApp ? <PwaRegister /> : null}
      {/* Page views only (no cookies). Only on Vercel: elsewhere its script
          404s and fills the console (and local Lighthouse runs) with errors. */}
      {env.isVercel ? <Analytics /> : null}
    </>
  );
}
