/**
 * components/site/MaintenancePage.tsx — what visitors see while horyezon.dev
 * is under maintenance (Admin → Maintenance, v1.4).
 *
 * The owner, 12/05/26: the Horyezon ring "kusang gumagalaw tapos glowing"
 * (turning by itself, and glowing). The ring is the real <Logo> in its own
 * place, "maintenance", so Admin → Logo sets how it turns and how much it
 * glows, with a preview there; behind it a soft halo in the inner ring's
 * colour breathes, as strong as that glow.
 *
 * Used three ways, the same component each time so what the admin sees is
 * what visitors get (kalamari.arts' MaintenancePage does the same):
 *   - the whole site offline: app/(site)/layout.tsx renders it instead of
 *     the site (fullScreen);
 *   - one page offline: MaintenancePanel below, in the page's place, with the
 *     header and footer still around it;
 *   - the admin's previews (Admin → Maintenance and Admin → Logo), `preview`:
 *     its links don't navigate away, and its heading isn't the page's <h1>.
 *
 * No "use client": the only movement is CSS.
 */
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { DEFAULT_MAINTENANCE_MESSAGE } from "@/lib/maintenance";
import { HORYEZON_FACEBOOK } from "@/lib/site-nav";
import { cn } from "@/lib/utils";

export type MaintenancePageProps = {
  /** Admin → Maintenance's message; blank uses the default. */
  message?: string | null;
  /** Admin → Settings → Brand and Person, for the lines under the message. */
  company: string;
  shortName: string;
  personName: string;
  /** The ring's glow in this place (0–1): the halo behind it follows it. */
  glow: number;
  /** The whole screen (the site offline), or a box (one page offline, previews). */
  fullScreen?: boolean;
  /** In the admin: links stay put, and the heading isn't an <h1>. */
  preview?: boolean;
};

const stay = (event: React.MouseEvent) => event.preventDefault();

export function MaintenancePage({ message, company, shortName, personName, glow, fullScreen = true, preview = false }: MaintenancePageProps) {
  const Heading = preview ? "p" : "h1";
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-bg px-6 text-center text-fg sm:px-10", fullScreen ? "min-h-dvh py-16" : "py-14")}>
      <div className="relative w-full max-w-md">
        <div className="relative mb-9 inline-flex items-center justify-center">
          {/* The halo: as strong as the ring's glow here, breathing slowly (still for reduced motion). */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ opacity: Math.min(Math.max(glow, 0), 1) }}>
            <span className="maintenance-halo absolute inset-0 rounded-full" />
          </span>
          <Logo size={fullScreen ? 132 : 112} place="maintenance" />
        </div>
        <p className="kicker">horyezon.dev</p>
        <Heading className="mt-3 text-3xl font-semibold tracking-display sm:text-4xl">We&apos;ll be right back</Heading>
        <p className="mx-auto mt-4 max-w-sm whitespace-pre-line text-sm leading-relaxed text-muted sm:text-base">{message?.trim() || DEFAULT_MAINTENANCE_MESSAGE}</p>
        <div aria-hidden="true" className="mx-auto mt-9 h-px w-16 bg-[var(--line-strong)]" />
        <p className="mt-6 text-xs leading-relaxed text-subtle">
          Products by {shortName}, and the{" "}
          {/* The footer's quiet way into the admin (v1.3), kept here so the owner can still get in. */}
          <Link href="/admin" prefetch={false} onClick={preview ? stay : undefined} className="transition-colors hover:text-fg hover:underline">
            portfolio
          </Link>{" "}
          of {personName}.
        </p>
        <a
          href={HORYEZON_FACEBOOK}
          target="_blank"
          rel="noopener noreferrer"
          onClick={preview ? stay : undefined}
          className="mt-2 inline-block font-mono text-[11px] uppercase tracking-widest text-subtle transition-colors hover:text-fg"
        >
          © {new Date().getFullYear()} {company}
        </a>
      </div>
    </div>
  );
}

/**
 * One page offline while the rest of the site is up: the same page in a box
 * where that page would be, the header and footer still around it so the
 * other pages stay a click away (kalamari.arts' MaintenancePanel).
 */
export function MaintenancePanel(props: Omit<MaintenancePageProps, "fullScreen">) {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border shadow-xl">
        <MaintenancePage {...props} fullScreen={false} />
      </div>
    </div>
  );
}
