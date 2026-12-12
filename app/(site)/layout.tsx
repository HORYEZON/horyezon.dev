/**
 * app/(site)/layout.tsx — the public site's frame: header, the marquee,
 * page, footer, the Ask Rye button (when the assistant is on), and the
 * service worker that makes it an installable app.
 *
 * "(site)" is a route group: it shares this layout without adding "/site"
 * to the URL. The admin (app/admin) has its own layout instead, which is why
 * maintenance mode (Admin → Maintenance, v1.4) can live here: with the whole
 * site offline this renders only the maintenance page, and with some pages
 * offline MaintenanceGate puts it in their place; the admin and the API are
 * never behind it, so the owner can always switch it off again.
 */
import { Analytics } from "@vercel/analytics/next";
import { AskRyeLauncher } from "@/components/assistant/AskRyeLauncher";
import { EntranceSlot } from "@/components/entrance/EntranceSlot";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { MaintenanceGate } from "@/components/site/MaintenanceGate";
import { MaintenancePage, MaintenancePanel } from "@/components/site/MaintenancePage";
import { MarqueeBar } from "@/components/site/MarqueeBar";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { BackToTop } from "@/components/ui/BackToTop";
import { assistantWidget } from "@/lib/assistant/widget";
import { getMarquee, getProjects, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";
import { entranceAllowed } from "@/lib/maintenance";
import { isMarqueeLive } from "@/lib/marquee";
import { getStatus } from "@/lib/status";
import { manilaDay } from "@/lib/utils";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, projects, status, marquee] = await Promise.all([getSiteSettings(), getProjects(), getStatus(), getMarquee()]);
  const { maintenance, logo, brand, person } = settings;
  const maintenanceProps = {
    message: maintenance.message,
    company: brand.company,
    shortName: brand.shortName,
    personName: person.name,
    glow: logo.places.maintenance.glow ?? logo.glow,
  };

  // The whole site offline: the maintenance page and nothing else (no
  // header, footer, Entrance, Ask Rye or service worker).
  if (maintenance.enabled) {
    return (
      <main id="main">
        <MaintenancePage {...maintenanceProps} />
      </main>
    );
  }

  const askRye = assistantWidget(settings);
  // Admin → Marquee: today's lines (pages are redrawn every few minutes, so a
  // line's last day ends close to midnight, Manila time).
  const today = manilaDay();
  const marqueeLines = settings.features.marquee ? marquee.filter((item) => isMarqueeLive(item, today)) : [];

  return (
    <>
      {/* Admin → Entrance: hidden unless the <head> script opened it (home page, first visit). */}
      {settings.entrance.mode !== "off" && entranceAllowed(maintenance) ? <EntranceSlot settings={settings.entrance} logo={settings.logo} /> : null}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-4 focus:py-2 focus:text-bg"
      >
        Skip to content
      </a>
      <SiteHeader settings={settings} projects={projects} assistantName={askRye?.name ?? null} />
      <MarqueeBar items={marqueeLines} />
      {/* tabIndex -1: "Skip to content" and the back-to-top button hand it the focus. */}
      <main id="main" tabIndex={-1} className="outline-none">
        {/* Admin → Maintenance → Pages: only while some page is offline. */}
        {maintenance.pages.length ? (
          <MaintenanceGate offline={maintenance.pages} fallback={<MaintenancePanel {...maintenanceProps} />}>
            {children}
          </MaintenanceGate>
        ) : (
          children
        )}
      </main>
      <SiteFooter settings={settings} projects={projects} status={status} />
      {/* v1.9, kalamari.arts' button: once the page has scrolled a little. */}
      <BackToTop focusId="main" />
      {askRye ? <AskRyeLauncher widget={askRye} /> : null}
      {/* Settings → Features → Install the app: the offline-ready service worker. */}
      {settings.features.installApp ? <PwaRegister /> : null}
      {/* Page views only (no cookies). Only on Vercel: elsewhere its script
          404s and fills the console (and local Lighthouse runs) with errors. */}
      {env.isVercel ? <Analytics /> : null}
    </>
  );
}
