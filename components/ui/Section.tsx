/**
 * components/ui/Section.tsx — a page section: hairline on top, numbered kicker,
 * heading, optional lede and an optional action (usually a "See all →" link).
 *
 *   <Section id="work" index="01" kicker="Selected work" title="…" action={…}>…</Section>
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionProps = {
  id?: string;
  /** "01", shown before the kicker. */
  index?: string;
  kicker: string;
  title: string;
  lede?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function Section({ id, index, kicker, title, lede, action, className, children }: SectionProps) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("border-t", className)}>
      <div className="container-page py-16 sm:py-24">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="max-w-2xl">
            <p className="kicker">
              {index ? <span className="text-accent-text">{index} </span> : null}/ {kicker}
            </p>
            <h2 id={headingId} className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              {title}
            </h2>
            {lede ? <p className="mt-3 text-muted">{lede}</p> : null}
          </div>
          {action}
        </header>
        {children}
      </div>
    </section>
  );
}

/** The header of an inner page (Work, About, …): kicker, the page's h1 and a lede. */
export function PageHeader({ kicker, title, lede, children }: { kicker: string; title: ReactNode; lede?: string; children?: ReactNode }) {
  return (
    <header className="border-b">
      <div className="container-page py-16 sm:py-20">
        <p className="kicker">{kicker}</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-display sm:text-5xl">{title}</h1>
        {lede ? <p className="mt-4 max-w-2xl text-lg text-muted">{lede}</p> : null}
        {children}
      </div>
    </header>
  );
}
