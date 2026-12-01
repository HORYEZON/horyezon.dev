/**
 * components/home/AnimatedName.tsx — the name in the home page's headline
 * (and at the top of About, if chosen), moving the way Admin → Hero says:
 * Typewriter, Retype, Scramble, Fade, Wave, Glitch or Still.
 *
 * - The whole name is always there for people who can't see the animation:
 *   a screen reader (and a search engine) reads it once, from a hidden copy.
 * - The first paint shows the name whole, so it counts as the page's largest
 *   paint at once. The animation starts after the name has stayed its hold
 *   time: it goes, then comes back.
 * - Every letter keeps its place while it's invisible, and the cursor takes
 *   no width, so nothing around the name moves (no layout shift). Scrambled
 *   letters are drawn over their own letter's space for the same reason.
 * - Visitors who ask their device for less motion get the name, still.
 *
 * `replay` restarts it (Admin → Hero's preview).
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import type { HeroSettings } from "@/lib/content/site";
import { HERO_CURSOR_EFFECTS } from "@/lib/hero";
import { cn } from "@/lib/utils";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=?/<>";
const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

type AnimatedNameProps = {
  text: string;
  hero: Pick<HeroSettings, "effect" | "letterMs" | "holdSeconds" | "gapSeconds" | "loop" | "cursor">;
  replay?: number;
};

/** The letters grouped into words (with each letter's index), so a line only ever breaks between words. */
function toWords(letters: string[]): Array<Array<{ char: string; index: number }>> {
  const words: Array<Array<{ char: string; index: number }>> = [[]];
  letters.forEach((char, index) => {
    if (char === " ") words.push([]);
    else words[words.length - 1].push({ char, index });
  });
  return words.filter((word) => word.length > 0);
}

export function AnimatedName({ text, hero, replay = 0 }: AnimatedNameProps) {
  const letters = useMemo(() => Array.from(text), [text]);
  const total = letters.length;
  const { effect, letterMs, holdSeconds, gapSeconds, loop, cursor } = hero;
  /** How many letters show, from the first. */
  const [shown, setShown] = useState(total);
  /** Scramble: the character each letter shows instead of its own (null: its own). */
  const [glyphs, setGlyphs] = useState<Array<string | null> | null>(null);
  /** Going ("out") or coming ("in"): Fade staggers the other way round. */
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [glitching, setGlitching] = useState(false);
  /** Typing or deleting right now: the cursor holds still instead of blinking. */
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShown(total);
    setGlyphs(null);
    setDirection("in");
    setGlitching(false);
    setBusy(false);
    if (effect === "none" || effect === "wave" || total === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    const timers = new Set<number>();
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          resolve();
        }, ms);
        timers.add(timer);
      });
    const step = Math.max(15, letterMs);

    async function goOut() {
      setDirection("out");
      if (effect === "typewriter") {
        setBusy(true);
        for (let n = total - 1; n >= 0 && !cancelled; n--) {
          setShown(n);
          await wait(step / 2);
        }
        setBusy(false);
      } else if (effect === "retype") {
        setShown(0);
      } else if (effect === "fade") {
        setShown(0);
        await wait(total * (step / 2) + 400);
      } else if (effect === "scramble") {
        for (let frame = 0; frame < 8 && !cancelled; frame++) {
          setGlyphs(letters.map((char) => (char === " " ? null : randomGlyph())));
          await wait(55);
        }
        setShown(0);
        setGlyphs(null);
      }
    }

    async function comeIn() {
      setDirection("in");
      if (effect === "typewriter" || effect === "retype") {
        setBusy(true);
        for (let n = 1; n <= total && !cancelled; n++) {
          setShown(n);
          await wait(step);
        }
        setBusy(false);
      } else if (effect === "fade") {
        setShown(total);
        await wait(total * step + 400);
      } else if (effect === "scramble") {
        setShown(total);
        // Letters settle one at a time, left to right; the rest keep shuffling.
        const started = performance.now();
        while (!cancelled) {
          const settled = Math.floor((performance.now() - started) / step);
          if (settled >= total) break;
          setGlyphs(letters.map((char, i) => (i < settled || char === " " ? null : randomGlyph())));
          await wait(55);
        }
        setGlyphs(null);
      }
    }

    async function run() {
      do {
        await wait(holdSeconds * 1000);
        if (cancelled) return;
        if (effect === "glitch") {
          setGlitching(true);
          await wait(520);
          setGlitching(false);
          continue;
        }
        await goOut();
        if (cancelled) return;
        await wait(gapSeconds * 1000);
        if (cancelled) return;
        await comeIn();
      } while (loop && !cancelled);
    }
    run();

    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [effect, letterMs, holdSeconds, gapSeconds, loop, total, letters, replay]);

  if (effect === "none") return <>{text}</>;

  const words = toWords(letters);
  const withCursor = HERO_CURSOR_EFFECTS.has(effect) && cursor !== "none";
  // The cursor sits after the last letter showing (before the first when none do),
  // drawn over that letter's box so it takes no room.
  const cursorAfter = shown - 1;
  const caret = (start: boolean) => (
    <span className={cn("hero-caret", `hero-caret-${cursor}`, start && "hero-caret-start", !busy && "hero-caret-blink")} aria-hidden="true" />
  );

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className={cn("hero-name", `hero-name-${effect}`, !loop && "hero-name-once")}>
        {words.map((word, w) => (
          <span key={w}>
            {w > 0 ? " " : null}
            <span className="whitespace-nowrap">
              {word.map(({ char, index }) => {
                const hidden = index >= shown;
                const glyph = glyphs?.[index] ?? null;
                return (
                  <span key={index} className="relative inline-block">
                    <span
                      className={cn("hero-letter", hidden && "hero-letter-hidden", glitching && "hero-letter-glitch", glyph && "invisible")}
                      style={{
                        ["--i" as string]: index,
                        transitionDelay: effect === "fade" ? `${index * (direction === "out" ? letterMs / 2 : letterMs)}ms` : undefined,
                      }}
                    >
                      {char}
                    </span>
                    {glyph ? <span className="hero-glyph">{glyph}</span> : null}
                    {withCursor && index === cursorAfter ? caret(false) : null}
                    {withCursor && cursorAfter < 0 && index === 0 ? caret(true) : null}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}
