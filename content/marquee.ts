/**
 * content/marquee.ts — the marquee's built-in line (Admin → Marquee).
 *
 * One example, as a draft: it shows what a line looks like in the admin and
 * stays off the site until it's published (or replaced). `yarn db:seed`
 * loads it while the table is empty.
 */
import type { MarqueeItem } from "@/lib/content/types";

export const builtInMarquee: MarqueeItem[] = [
  {
    id: "marquee-welcome",
    text: "New on horyezon.dev: every release of every product, from v1.0 to today",
    url: "/log",
    textColor: "#F4F4F6",
    backgroundColor: "#0B0B0E",
    size: "sm",
    speed: 30,
    separator: "✦",
    pauseOnHover: true,
    startsAt: null,
    endsAt: null,
    published: false,
    sortOrder: 1,
  },
];
