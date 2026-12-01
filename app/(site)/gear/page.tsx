/**
 * app/(site)/gear/page.tsx — Gear & workspace: the setup Ryan builds with.
 *
 * Every published item from Admin → Gear, under its heading (the order of
 * GEAR_CATEGORIES), each with why it's the one and, when there's a link,
 * where it was bought. Switched off with Settings → Features → Gear.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GearCard } from "@/components/gear/GearCard";
import { PageHeader } from "@/components/ui/Section";
import { getGearGroups, getSiteSettings } from "@/lib/content";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Gear & workspace",
  description: "The hardware and setup John Ryan Briz builds with: the machine, the desk, the inputs, and where each came from.",
  alternates: { canonical: "/gear" },
};

export default async function GearPage() {
  const [settings, groups] = await Promise.all([getSiteSettings(), getGearGroups()]);
  if (!settings.features.gear) notFound();

  return (
    <>
      <PageHeader kicker="Gear" title="Gear & workspace" lede="What's on the desk, and why it's the one. Where it's worth knowing, there's a link to where it was bought." />
      <div className="container-page space-y-14 py-12 sm:py-16">
        {groups.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-5 py-10 text-center text-sm text-subtle">The list is being put together.</p>
        ) : (
          groups.map((group) => (
            <section key={group.category} aria-labelledby={`gear-${group.category}`}>
              <h2 id={`gear-${group.category}`} className="kicker mb-4">
                {group.category}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <GearCard item={item} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
