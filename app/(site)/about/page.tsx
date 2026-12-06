/**
 * app/(site)/about/page.tsx — bio, experience (work, education, certifications)
 * and the stack. Since v1.5 the Calling Card too (Admin → Settings), under
 * the contact links, to flip and download.
 */
import { ArrowRight, FileText, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExperienceTimeline } from "@/components/experience/ExperienceTimeline";
import { AnimatedName } from "@/components/home/AnimatedName";
import { SkillGroups } from "@/components/home/HomeBlocks";
import { JsonLd } from "@/components/seo/JsonLd";
import { AvailabilityBadge } from "@/components/site/AvailabilityBadge";
import { CallingCard } from "@/components/site/CallingCard";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "@/components/ui/Markdown";
import { GearTile } from "@/components/gear/GearCard";
import { PageHeader, Section } from "@/components/ui/Section";
import { getExperience, getGear, getSiteSettings, getSkillGroups } from "@/lib/content";
import { EXPERIENCE_KINDS } from "@/lib/content/types";
import { env } from "@/lib/env";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { person } = await getSiteSettings();
  return {
    title: "About",
    description: `${person.name}: ${person.title}. Bio, experience and the stack behind the products.`,
    alternates: { canonical: "/about" },
  };
}

const KIND_HEADINGS = {
  WORK: { kicker: "Experience", title: "Where I've built" },
  EDUCATION: { kicker: "Education", title: "Where I studied" },
  CERTIFICATION: { kicker: "Certifications", title: "Certifications" },
  AWARD: { kicker: "Awards", title: "Recognition" },
} as const;

export default async function AboutPage() {
  const [settings, experience, skillGroups, gear] = await Promise.all([getSiteSettings(), getExperience(), getSkillGroups(), getGear()]);
  const { person } = settings;
  const siteHost = new URL(env.siteUrl).host;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name: person.name,
            alternateName: person.knownAs,
            jobTitle: person.title,
            ...(person.photo ? { image: person.photo } : {}),
            sameAs: settings.socials.map((social) => social.url),
          },
        }}
      />
      <PageHeader
        kicker="About"
        title={settings.hero.onAbout ? <AnimatedName text={person.name} hero={settings.hero} /> : person.name}
        lede={`${person.title}${person.location ? ` · ${person.location}` : ""}`}
      >
        {/* The pitch from Admin → Hero, as on the home page. */}
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{person.pitch}</p>
      </PageHeader>

      <div className="container-page grid gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_20rem]">
        <Markdown source={person.bio} siteHost={siteHost} headingBase={2} className="max-w-2xl text-lg" />

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {person.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP from R2
            <img
              src={person.photo}
              alt={person.name}
              width={640}
              height={640}
              className="aspect-square w-full rounded-2xl border object-cover"
              decoding="async"
            />
          ) : null}
          <div className="rounded-2xl border p-5">
            <AvailabilityBadge availability={settings.availability} />
            <ul className="mt-5 space-y-3 text-sm">
              {settings.socials.map((social) => (
                <li key={social.url}>
                  <a href={social.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 text-muted hover:text-fg">
                    <Icon name={social.icon} size={16} />
                    {social.label}
                  </a>
                </li>
              ))}
              {person.email ? (
                <li>
                  <a href={`mailto:${person.email}`} className="inline-flex items-center gap-2.5 text-muted hover:text-fg">
                    <Mail size={16} aria-hidden="true" />
                    {person.email}
                  </a>
                </li>
              ) : null}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              <ButtonLink href="/contact" size="sm">
                Get in touch
              </ButtonLink>
              {person.resumeUrl ? (
                <ButtonLink href={person.resumeUrl} size="sm" variant="secondary" external>
                  <FileText size={14} aria-hidden="true" /> Résumé
                </ButtonLink>
              ) : null}
            </div>
          </div>
          {/* Admin → Settings → Calling Card (v1.5): the same card hangs in the Museum Room. */}
          {person.callingCardFront ? (
            <section aria-labelledby="calling-card" className="rounded-2xl border p-5">
              <h2 id="calling-card" className="kicker mb-4">
                Calling card
              </h2>
              <CallingCard front={person.callingCardFront} back={person.callingCardBack} name={person.knownAs} />
            </section>
          ) : null}
        </aside>
      </div>

      {EXPERIENCE_KINDS.map((kind) => {
        const items = experience.filter((item) => item.kind === kind);
        if (items.length === 0) return null;
        return (
          <Section key={kind} id={kind.toLowerCase()} kicker={KIND_HEADINGS[kind].kicker} title={KIND_HEADINGS[kind].title}>
            <ExperienceTimeline items={items} />
          </Section>
        );
      })}

      {skillGroups.length > 0 ? (
        <Section id="stack" kicker="Stack" title="Tools I reach for">
          <SkillGroups groups={skillGroups} />
        </Section>
      ) : null}

      {settings.features.gear && gear.length > 0 ? (
        <Section
          id="gear"
          kicker="Gear"
          title="Gear & workspace"
          action={
            <Link href="/gear" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
              The whole setup <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {gear.slice(0, 4).map((item) => (
              <li key={item.id}>
                <GearTile item={item} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}
