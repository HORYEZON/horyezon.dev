/**
 * app/page.tsx — placeholder home (Phase 0).
 *
 * Replaced by the real home page in Phase 2. It exists so the brand pieces
 * (fonts, tokens, the SVG logo) can be seen and checked in a real build.
 */
import { Logo } from "@/components/brand/Logo";

export default function Home() {
  return (
    <main className="container-page flex min-h-dvh flex-col items-center justify-center gap-6 py-24 text-center">
      <Logo size={128} spin title="Horyezon" />
      <p className="kicker">Horyezon Indie Solutions Inc.</p>
      <h1 className="text-5xl font-semibold tracking-display sm:text-6xl">John Ryan Briz</h1>
      <p className="max-w-md text-muted">
        Senior Full-Stack AI Engineer. The new site is being built, one phase at a time.
      </p>
      <p className="font-mono text-xs text-subtle">
        v0.1 · foundation<span className="animate-caret">_</span>
      </p>
    </main>
  );
}
