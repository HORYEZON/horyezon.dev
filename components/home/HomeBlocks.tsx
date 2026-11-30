/**
 * components/home/HomeBlocks.tsx — the smaller home-page blocks.
 *
 *   <ServiceGrid>      what Horyezon builds (four cards)
 *   <SkillGroups>      the stack, one row per group
 *   <TestimonialGrid>  quotes (the section hides itself when there are none)
 *   <ContactBand>      the closing call to action
 *   <CornerMarks>      the "+" marks at a box's corners (a Geist nod)
 */
import { ArrowRight } from "lucide-react";
import { Chip } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { SiteSettings } from "@/lib/content/site";
import type { Service, Skill, Testimonial } from "@/lib/content/types";
import { AvailabilityBadge } from "@/components/site/AvailabilityBadge";

export function ServiceGrid({ services }: { services: Service[] }) {
  return (
    <ul className="grid gap-px overflow-hidden rounded-2xl border bg-line sm:grid-cols-2 lg:grid-cols-4">
      {services.map((service) => (
        <li key={service.id} className="flex flex-col bg-bg p-6">
          <span className="inline-flex size-9 items-center justify-center rounded-lg border text-accent-text">
            <Icon name={service.icon} size={17} />
          </span>
          <h3 className="mt-5 font-semibold tracking-tight">{service.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{service.summary}</p>
          {service.bullets.length > 0 ? (
            <ul className="mt-5 space-y-1.5 font-mono text-xs text-subtle">
              {service.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-2">
                  <span aria-hidden="true">—</span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function SkillGroups({ groups }: { groups: Array<{ group: string; skills: Skill[] }> }) {
  return (
    <dl className="divide-y border-y">
      {groups.map(({ group, skills }) => (
        <div key={group} className="grid gap-3 py-5 md:grid-cols-[12rem_1fr]">
          <dt className="kicker leading-7">{group}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <Chip key={skill.id} className="text-[13px]">
                {skill.name}
              </Chip>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function TestimonialGrid({ testimonials }: { testimonials: Testimonial[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {testimonials.map((testimonial) => (
        <li key={testimonial.id}>
          <figure className="h-full rounded-2xl border bg-panel/50 p-6">
            <blockquote className="leading-relaxed text-fg/90">“{testimonial.quote}”</blockquote>
            <figcaption className="mt-5 flex items-center gap-3 text-sm">
              {testimonial.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- small avatar from R2
                <img src={testimonial.avatar} alt="" width={36} height={36} className="size-9 rounded-full object-cover" loading="lazy" decoding="async" />
              ) : null}
              <span>
                <span className="block font-medium text-fg">{testimonial.author}</span>
                <span className="text-subtle">
                  {[testimonial.role, testimonial.company].filter(Boolean).join(", ")}
                </span>
              </span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

export function ContactBand({ settings }: { settings: SiteSettings }) {
  return (
    <section aria-labelledby="contact-band-heading" className="border-t">
      <div className="container-page py-20 sm:py-28">
        <div className="relative overflow-hidden rounded-3xl border bg-panel/50 px-6 py-14 text-center sm:px-12">
          <CornerMarks />
          <AvailabilityBadge availability={settings.availability} />
          <h2 id="contact-band-heading" className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-display sm:text-4xl">
            Have something to build?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted">
            A product, an AI feature, a 3D space or a pipeline that needs taming. Tell me about it and you&apos;ll hear back
            from me, not a form letter.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/contact">
              Start a conversation <ArrowRight size={15} aria-hidden="true" />
            </ButtonLink>
            {settings.socials[0] ? (
              <ButtonLink href={settings.socials[0].url} variant="secondary" external>
                {settings.socials[0].label}
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Four "+" marks at the corners of the nearest positioned box. Decorative. */
export function CornerMarks() {
  const mark = "absolute size-3 text-subtle";
  const plus = (
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M6 0v12M0 6h12" />
    </svg>
  );
  return (
    <span aria-hidden="true">
      <span className={`${mark} left-3 top-3`}>{plus}</span>
      <span className={`${mark} right-3 top-3`}>{plus}</span>
      <span className={`${mark} bottom-3 left-3`}>{plus}</span>
      <span className={`${mark} bottom-3 right-3`}>{plus}</span>
    </span>
  );
}
