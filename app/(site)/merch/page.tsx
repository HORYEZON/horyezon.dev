/**
 * app/(site)/merch/page.tsx — /merch: the published merch designs from
 * Admin → Merch, each the Logo Studio's ring on a product, drawn in code
 * (components/merch/MerchMockup.tsx). Switched off in Settings → Features,
 * it answers 404 and its links go.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MerchMockup } from "@/components/merch/MerchMockup";
import { PageHeader } from "@/components/ui/Section";
import { getMerch, getSiteSettings } from "@/lib/content";
import { MERCH, isMerchProduct } from "@/lib/merch";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Merch",
  description: "The Horyezon ring on shirts, mugs, stickers and more.",
  alternates: { canonical: "/merch" },
};

export default async function MerchPage() {
  const [settings, designs] = await Promise.all([getSiteSettings(), getMerch()]);
  if (!settings.features.merch) notFound();

  return (
    <>
      <PageHeader kicker="Merch" title="The ring, on things" lede="The Horyezon logo on shirts, mugs, stickers and more. Every one is drawn from the logo itself, in its own colours." />
      <div className="container-page py-12 sm:py-16">
        {designs.length === 0 ? (
          <p className="rounded-xl border border-dashed px-6 py-12 text-center text-muted">Nothing here yet.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((design) => {
              const meta = isMerchProduct(design.product) ? MERCH[design.product] : MERCH.tee;
              const variant = meta.variants.find((option) => option.value === design.variant) ?? meta.variants[0];
              return (
                <li key={design.id} className="overflow-hidden rounded-2xl border bg-panel/40">
                  <MerchMockup design={design} logo={settings.logo} uid={`merch-${design.id}`} withBackground title={`${design.name}: ${meta.label}, ${variant.label.toLowerCase()}`} className="block aspect-square w-full" />
                  <div className="border-t p-5">
                    <h2 className="font-semibold tracking-tight">{design.name}</h2>
                    <p className="mt-1 font-mono text-xs text-subtle">
                      {meta.label} · {variant.label}
                    </p>
                    {design.description ? <p className="mt-3 text-sm leading-relaxed text-muted">{design.description}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
