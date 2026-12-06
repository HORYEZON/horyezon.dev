/**
 * app/(site)/page.tsx — the home page.
 *
 * Hero + the `ps` terminal, then: selected work, what Horyezon builds, the
 * ship log, the stack, experience, testimonials and a closing call to action.
 * Each section can be switched off in Admin → Settings → Home, and hides
 * itself when it has nothing to show.
 */
import { ArrowRight, DoorOpen, MapPin, Sparkles } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { AskRyeTrigger } from "@/components/assistant/AskRyeLauncher";
import { ExperienceTimeline } from "@/components/experience/ExperienceTimeline";
import { ContactBand, ServiceGrid, SkillGroups, TestimonialGrid } from "@/components/home/HomeBlocks";
import { StatusTerminal } from "@/components/home/StatusTerminal";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { AnimatedName } from "@/components/home/AnimatedName";
import { ShipLogList } from "@/components/shiplog/ShipLogList";
import { AvailabilityBadge } from "@/components/site/AvailabilityBadge";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { assistantWidget } from "@/lib/assistant/widget";
import { getStatus } from "@/lib/status";
import { getProductMaintenance } from "@/lib/status/maintenance";
import {
  getExperience,
  getFeaturedProjects,
  getProjects,
  getRecentShipLog,
  getServices,
  getSiteSettings,
  getSkillGroups,
  getTestimonials,
} from "@/lib/content";
import { env } from "@/lib/env";

/** Rebuilt at most every 5 minutes; admin saves refresh it at once. */
export const revalidate = 300;

const seeAll = (href: string, label: string) => (
  <Link href={href} className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
    {label} <ArrowRight size={14} aria-hidden="true" />
  </Link>
);

export default async function HomePage() {
  const [settings, projects, featured, shipLog, services, skillGroups, experience, testimonials, status, maintenance] = await Promise.all([
    getSiteSettings(),
    getProjects(),
    getFeaturedProjects(),
    getRecentShipLog(6),
    getServices(),
    getSkillGroups(),
    getExperience(),
    getTestimonials(),
    getStatus(),
    // Each product's own maintenance switch (v1.6), for `horyezon ps --all`.
    getProductMaintenance(),
  ]);
  const { person, brand, home, features } = settings;
  const work = experience.filter((item) => item.kind === "WORK");
  const askRye = assistantWidget(settings);

  // Numbered in the order they appear, skipping hidden sections.
  let n = 0;
  const next = () => String(++n).padStart(2, "0");

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Person",
            name: person.name,
            alternateName: person.knownAs,
            jobTitle: person.title,
            url: env.siteUrl,
            worksFor: { "@type": "Organization", name: brand.company },
            sameAs: settings.socials.map((social) => social.url),
          },
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: brand.company,
            url: env.siteUrl,
            logo: `${env.siteUrl}/icons/icon-512.png`,
            founder: { "@type": "Person", name: person.name },
          },
        ]}
      />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section aria-labelledby="hero-heading" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(ellipse 80% 70% at 50% 0%, black, transparent)",
            WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 50% 0%, black, transparent)",
          }}
        />
        <div className="container-page relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:py-28">
          <div>
            <div className="flex items-center gap-3">
              <Logo size={40} place="hero" />
              <p className="kicker">{brand.company}</p>
            </div>
            <h1 id="hero-heading" className="mt-7 text-5xl font-semibold tracking-display sm:text-6xl lg:text-7xl">
              <AnimatedName text={person.name} hero={settings.hero} />
            </h1>
            <p className="mt-4 text-xl font-medium text-fg/90 sm:text-2xl">{person.title}</p>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{person.pitch}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
              <AvailabilityBadge availability={settings.availability} />
              {person.location ? (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-subtle">
                  <MapPin size={13} aria-hidden="true" />
                  {person.location}
                </span>
              ) : null}
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/work">
                View work <ArrowRight size={15} aria-hidden="true" />
              </ButtonLink>
              {features.museum ? (
                <ButtonLink href="/museum" variant="secondary">
                  <DoorOpen size={15} aria-hidden="true" /> Enter the Museum Room
                </ButtonLink>
              ) : null}
              {askRye ? (
                <AskRyeTrigger className={buttonClass("ghost")}>
                  <Sparkles size={15} className="text-accent-text" aria-hidden="true" /> {askRye.name}
                </AskRyeTrigger>
              ) : null}
            </div>
          </div>
          <div className="relative">
            <StatusTerminal projects={projects} status={status} maintenance={maintenance} />
          </div>
        </div>
      </section>

      {/* ── Selected work ────────────────────────────────────────────────── */}
      <Section
        id="work"
        index={next()}
        kicker="Selected work"
        title="Products I've designed, built and run"
        lede="Each one shipped in small, numbered releases, with its architecture written down next to the code."
        action={seeAll("/work", "All work")}
      >
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((project) => (
            <ProjectCard key={project.slug} project={project} card={settings.work.cards[project.slug]} />
          ))}
        </div>
      </Section>

      {home.showServices && services.length > 0 ? (
        <Section
          id="services"
          index={next()}
          kicker="What Horyezon builds"
          title="From the first schema to the last deploy"
          lede={`${brand.company} takes on a few projects at a time, end to end.`}
        >
          <ServiceGrid services={services} />
        </Section>
      ) : null}

      {home.showShipLog && shipLog.length > 0 ? (
        <Section
          id="ship-log"
          index={next()}
          kicker="Ship log"
          title="Shipping, continuously"
          lede="The latest releases across every product. Small, numbered and written for the people who use them."
          action={seeAll("/log", "Full log")}
        >
          <ShipLogList entries={shipLog} projects={projects} />
        </Section>
      ) : null}

      {home.showStack && skillGroups.length > 0 ? (
        <Section id="stack" index={next()} kicker="Stack" title="Tools I reach for">
          <SkillGroups groups={skillGroups} />
        </Section>
      ) : null}

      {home.showExperience && work.length > 0 ? (
        <Section id="experience" index={next()} kicker="Experience" title="Where I've built" action={seeAll("/about", "About me")}>
          <ExperienceTimeline items={work} />
        </Section>
      ) : null}

      {home.showTestimonials && testimonials.length > 0 ? (
        <Section id="testimonials" index={next()} kicker="Kind words" title="What people say">
          <TestimonialGrid testimonials={testimonials} />
        </Section>
      ) : null}

      <ContactBand settings={settings} />
    </>
  );
}
