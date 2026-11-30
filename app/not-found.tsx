/**
 * app/not-found.tsx — the 404 page, for any address that doesn't exist.
 *
 * Rendered inside the root layout only (no site header), so it carries its
 * own way back.
 */
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="container-page flex min-h-dvh flex-col items-center justify-center py-24 text-center">
      <Logo size={72} place="hero" />
      <p className="kicker mt-8">404 · not found</p>
      <h1 className="mt-4 text-4xl font-semibold tracking-display sm:text-5xl">This page is past the horizon.</h1>
      <p className="mt-4 max-w-md text-muted">The link may be old, or the page moved. These still work:</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Home</ButtonLink>
        <ButtonLink href="/work" variant="secondary">
          Work
        </ButtonLink>
        <ButtonLink href="/contact" variant="secondary">
          Contact
        </ButtonLink>
      </div>
      <p className="mt-10 font-mono text-xs text-subtle">
        <Link href="/log" className="hover:text-fg">
          ship log
        </Link>{" "}
        ·{" "}
        <Link href="/status" className="hover:text-fg">
          status
        </Link>
      </p>
    </main>
  );
}
