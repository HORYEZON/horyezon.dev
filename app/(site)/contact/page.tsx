/**
 * app/(site)/contact/page.tsx — the contact form and the other ways to reach Ryan.
 *
 * The form needs the database (messages are saved to Admin → Messages). Until
 * Neon is connected it says so and points to the links instead.
 */
import { Mail } from "lucide-react";
import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/ContactForm";
import { AvailabilityBadge } from "@/components/site/AvailabilityBadge";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/Section";
import { getSiteSettings } from "@/lib/content";
import { features } from "@/lib/env";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Contact",
  description: "Start a conversation about a product, an AI feature, a 3D space or a pipeline.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const settings = await getSiteSettings();
  const { person } = settings;

  return (
    <>
      <PageHeader
        kicker="Contact"
        title="Start a conversation"
        lede="Tell me what you're building. The more context, the better my first reply."
      />
      <div className="container-page grid gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_20rem]">
        <div className="relative max-w-2xl">
          <ContactForm enabled={features.database} />
        </div>
        <aside className="space-y-8">
          <div>
            <h2 className="kicker">Availability</h2>
            <AvailabilityBadge availability={settings.availability} className="mt-3" />
          </div>
          <div>
            <h2 className="kicker">Elsewhere</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {person.email ? (
                <li>
                  <a href={`mailto:${person.email}`} className="inline-flex items-center gap-2.5 text-muted hover:text-fg">
                    <Mail size={16} aria-hidden="true" />
                    {person.email}
                  </a>
                </li>
              ) : null}
              {settings.socials.map((social) => (
                <li key={social.url}>
                  <a href={social.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 text-muted hover:text-fg">
                    <Icon name={social.icon} size={16} />
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {person.location ? (
            <div>
              <h2 className="kicker">Based in</h2>
              <p className="mt-3 text-sm text-muted">{person.location} (UTC+8)</p>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}
