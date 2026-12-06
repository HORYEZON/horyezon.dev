/**
 * components/projects/CardVideo.tsx — a work card's clip (v1.7): muted,
 * looping, playing only while the card is on screen.
 *
 * Light on the page (lighthouse-100): nothing of the clip loads until the
 * page has finished loading and gone quiet, and the card is on screen. The
 * poster is a lazy <img>, and the video's address is set the first time the
 * card is in view after that (preload="none" before then), so a clip never
 * competes with the page's first paint (measured: starting at once cost /work
 * five points on a phone). Off screen it pauses. It fades in over the poster
 * once it's really playing, so a slow start shows the still, not a black box.
 * With the phone's Data Saver on it waits for the play button, like reduced
 * motion.
 *
 * WCAG 2.2.2: a clip that moves for more than five seconds can be paused, so
 * the corner button pauses and plays it (above the card's stretched link).
 * Visitors who ask for less motion get the still, and the button to play it.
 * The clip is decoration (the card's name is written beside it), so it's
 * hidden from screen readers; the button says what it does.
 */
"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function CardVideo({ src, poster, name }: { src: string; poster: string | null; name: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    // Held (data-held): paused by the visitor, or by their device asking for
    // less motion or less data. A held clip loads only when Play is pressed.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (still || saveData) video.dataset.held = "1";
    let observer: IntersectionObserver | null = null;
    let timer = 0;
    const watch = () => {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            if (video.dataset.held) return;
            if (!video.getAttribute("src")) video.setAttribute("src", src);
            void video.play().catch(() => {});
          } else {
            video.pause();
          }
        },
        { threshold: 0.35 }
      );
      observer.observe(video);
    };
    // After the page's own load, and a moment's quiet: the clip never competes with the first paint.
    const afterLoad = () => {
      timer = window.setTimeout(watch, 1200);
    };
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
    return () => {
      window.removeEventListener("load", afterLoad);
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [src]);

  function toggle() {
    const video = ref.current;
    if (!video) return;
    if (!video.getAttribute("src")) video.setAttribute("src", src);
    if (video.paused) {
      delete video.dataset.held;
      void video.play().catch(() => {});
    } else {
      video.dataset.held = "1";
      video.pause();
    }
  }

  return (
    <>
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small WebP still (public/videos or R2)
        <img src={poster} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : null}
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={cn("absolute inset-0 size-full object-cover transition-opacity duration-500", playing ? "opacity-100" : "opacity-0")}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause ${name}'s video` : `Play ${name}'s video`}
        title={playing ? "Pause" : "Play"}
        className="absolute right-2 top-2 z-10 inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white/85 backdrop-blur transition-colors hover:bg-black/75 hover:text-white"
      >
        {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
      </button>
    </>
  );
}
