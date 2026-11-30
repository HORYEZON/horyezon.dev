/**
 * app/(site)/log/page.tsx — the ship log: every release across the products.
 */
import { Rss } from "lucide-react";
import type { Metadata } from "next";
import { ShipLogBrowser } from "@/components/shiplog/ShipLogBrowser";
import { PageHeader } from "@/components/ui/Section";
import { getProjects, getShipLog } from "@/lib/content";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Ship log",
  description: "Every release across Horyezon's products: small, numbered and dated.",
  alternates: { canonical: "/log", types: { "application/rss+xml": "/log/rss.xml" } },
};

export default async function ShipLogPage() {
  const [entries, projects] = await Promise.all([getShipLog(), getProjects()]);
  return (
    <>
      <PageHeader
        kicker="Ship log"
        title="Every release, in order"
        lede="Products get better in small steps. This is each step, newest first."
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
