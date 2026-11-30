/**
 * components/experience/ExperienceTimeline.tsx — roles, schooling and certifications.
 *
 * Dates on the left (mono), the role on the right. Shows only what's passed
 * in: the content getters already leave drafts (the placeholders) out.
 */
import { ArrowUpRight } from "lucide-react";
import { Chip } from "@/components/ui/Badge";
import { EXPERIENCE_KIND_LABEL } from "@/lib/content/labels";
import type { Experience } from "@/lib/content/types";
import { formatMonth } from "@/lib/utils";

function dateRange(item: Experience): string {
  const start = item.startDate ? formatMonth(item.startDate) : null;
  const end = item.current ? "Present" : item.endDate ? formatMonth(item.endDate) : null;
  if (start && end) return `${start} — ${end}`;
  return start ?? end ?? "";
}

export function ExperienceTimeline({ items, showKind = false }: { items: Experience[]; showKind?: boolean }) {
  return (
    <ol className="space-y-px">
      {items.map((item) => (
        <li key={item.id} className="grid gap-x-10 gap-y-2 border-t py-8 first:border-t-0 first:pt-0 md:grid-cols-[12rem_1fr]">
          <div className="font-mono text-xs leading-6 text-subtle">
            {dateRange(item)}
            {showKind ? <span className="block">{EXPERIENCE_KIND_LABEL[item.kind]}</span> : null}
          </div>
          <div>
            <h3 className="text-base font-semibold text-fg">
              {item.title}
              <span className="font-normal text-muted"> · </span>
              {item.orgUrl ? (
                <a href={item.orgUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-normal text-muted hover:text-fg">
                  {item.org}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              ) : (
                <span className="font-normal text-muted">{item.org}</span>
              )}
            </h3>
            {item.location ? <p className="mt-0.5 text-sm text-subtle">{item.location}</p> : null}
            {item.summary ? <p className="mt-3 max-w-2xl leading-relaxed text-muted">{item.summary}</p> : null}
            {item.highlights.length > 0 ? (
              <ul className="mt-3 max-w-2xl list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted marker:text-subtle">
                {item.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            ) : null}
            {item.stack.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {item.stack.map((tech) => (
                  <Chip key={tech}>{tech}</Chip>
                ))}
              </div>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
