/**
 * app/(site)/log/page.tsx — the ship log: the latest releases across the
 * products (SHIP_LOG_LIMIT). Each product's full history is
 * /work/<slug>/releases.
 */
import { Rss } from "lucide-react";
import type { Metadata } from "next";
import { ShipLogBrowser } from "@/components/shiplog/ShipLogBrowser";
import { PageHeader } from "@/components/ui/Section";
import { getProjects, getShipLog } from "@/lib/content";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Ship log",
  description: "The latest releases across Horyezon's products: small, numbered and dated.",
  alternates: { canonical: "/log", types: { "application/rss+xml": "/log/rss.xml" } },
};

export default async function ShipLogPage() {
  const [entries, projects] = await Promise.all([getShipLog(), getProjects()]);
  return (
    <>
      <PageHeader
        kicker="Ship log"
        title="The latest releases"
        lede="Products get better in small steps. These are the latest, newest first; each product's page has its whole history."
      >
        <a href="/log/rss.xml" className="mt-6 inline-flex items-center gap-2 font-mono text-xs text-muted hover:text-fg">
          <Rss size={14} aria-hidden="true" /> RSS feed
        </a>
      </PageHeader>
      <div className="container-page py-12 sm:py-16">
        <ShipLogBrowser entries={entries} projects={projects} />
      </div>
    </>
  );
}
