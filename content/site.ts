/**
 * content/site.ts — the site's default settings (built-in content).
 *
 * What the site says about Ryan and Horyezon before anything is saved in
 * Admin → Settings, and what `yarn db:seed` puts in the database. Edit here
 * to change the defaults; edit in the admin to change the live site.
 *
 * Shape and validation: lib/content/site.ts.
 */
import { DEFAULT_LOGO } from "@/lib/brand";
import type { SiteSettings } from "@/lib/content/site";
import { DEFAULT_MAINTENANCE_SETTINGS } from "@/lib/maintenance";
import { DEFAULT_WORK_SETTINGS } from "@/lib/work";
import { DEFAULT_LIVE_CONFIG } from "@/lib/museum/live/config";
import { DEFAULT_MUSEUM_SETTINGS } from "@/lib/museum/settings";

export const builtInSite: SiteSettings = {
  brand: {
    company: "Horyezon Indie Solutions Inc.",
    shortName: "Horyezon",
  },

  person: {
    name: "John Ryan Briz",
    knownAs: "Ryan Briz",
    title: "Software Full-Stack AI Engineer",
    pitch:
      "I design, build and ship AI-powered products end to end: the data model, the interface (sometimes a whole 3D museum), and the pipeline that deploys it.",
    location: "Metro Manila, Philippines",
    bio: [
      "I'm Ryan, the engineer behind **Horyezon Indie Solutions Inc.** I build products end to end: the Postgres schema and the API, the interface (sometimes a walk-through 3D museum), the AI features inside it, and the pipeline that ships it.",
      "In 2026 that meant an artist's gallery and shop, a band's website, and a multi-tenant SaaS, all built on one 3D museum engine, with realtime multiplayer on Cloudflare Durable Objects and every upload on Cloudflare R2.",
      "I ship in small, versioned releases (kalamari.arts is on v7.8), aim for 100 on Lighthouse, and write things down: every product keeps its architecture, decisions and runbooks next to its code. I work with AI agents every day, and I build the guard rails that keep AI features honest: redaction, cost caps, fallbacks and tests.",
    ].join("\n\n"),
    photo: null,
    email: null,
    resumeUrl: null,
    // The Calling Card (v1.5): upload it in Admin → Settings.
    callingCardFront: null,
    callingCardBack: null,
  },

  availability: {
    status: "open",
    note: "Available for new projects",
  },

  socials: [
    { label: "LinkedIn", url: "https://www.linkedin.com/in/john-ryan-briz/", icon: "linkedin" },
    { label: "GitHub", url: "https://github.com/HORYEZON", icon: "github" },
  ],

  seo: {
    title: "John Ryan Briz — Software Full-Stack AI Engineer · Horyezon Indie Solutions Inc.",
    description:
      "John Ryan Briz is a software full-stack AI engineer and the founder of Horyezon Indie Solutions Inc. Case studies, a 3D Museum Room, live status and a log of every release.",
    keywords: [
      "John Ryan Briz",
      "Ryan Briz",
      "Horyezon",
      "Horyezon Indie Solutions",
      "full-stack AI engineer",
      "Next.js developer Philippines",
      "DevOps",
    ],
  },

  home: {
    showServices: true,
    showShipLog: true,
    showStack: true,
    showExperience: true,
    showTestimonials: true,
  },

  features: {
    museum: true,
    arcade: true,
    assistant: true,
    status: true,
    gear: true,
    marquee: true,
    visitorCount: true,
    installApp: true,
    merch: true,
  },

  assistant: {
    mode: "ai",
    name: "Ask Rye",
    greeting:
      "Hi! I'm Ryan's assistant. Ask me about his work, the products, the stack, or working with Horyezon. English, Filipino or Taglish is fine.",
    notes: "",
    model: "openai/gpt-oss-20b",
    dailyCap: 200,
    saveTranscripts: true,
    retentionDays: 30,
    savedAnswers: [
      {
        question: "What does Ryan do?",
        answer:
          "Ryan is a software full-stack AI engineer. He designs, builds and runs products end to end: the database and API, the interface (sometimes a whole 3D museum), the AI features, and the pipeline that ships it. More on [About](/about).",
      },
      {
        question: "What has he built?",
        answer:
          "Five products so far: [Kalamari](/work/kalamari-arts) and [ScriptOverNovel](/work/scriptovernovel-music) (both live), [KStudio](/work/kstudio) (a SaaS in the making), [WORLD LINE](/work/world-line) (an engine) and [Questboard](/work/questboard) (planned). All of them are on [Work](/work).",
      },
      {
        question: "Can I hire him?",
        answer:
          "Horyezon takes on a few projects at a time: AI features, full-stack products, 3D web and DevOps. The status is next to his name on the home page. Tell him about your project on [Contact](/contact).",
      },
      {
        question: "What is the Museum Room?",
        answer:
          "A small 3D room with a door for every product. Walk up to a door and open it to step into that product's live site. Try it on [Museum](/museum).",
      },
    ],
  },
  // Admin → Logo. The original colours, the rings turning against each other on the home page.
  logo: DEFAULT_LOGO,
  // Admin → Entrance. Off until the owner turns it on, so first visits stay as fast as they are.
  entrance: {
    mode: "off",
    frequency: "session",
    effect: "pixels",
    title: "Horyezon Indie Solutions Inc.",
    subtitle: "John Ryan Briz · Software Full-Stack AI Engineer",
    button: "Enter",
    autoSeconds: 0,
    doorLabel: "horyezon.dev",
  },

  hero: {
    effect: "typewriter",
    letterMs: 90,
    holdSeconds: 4,
    gapSeconds: 0.8,
    loop: true,
    cursor: "bar",
    onAbout: true,
  },

  // Admin → Multiplayer. Off until the live server is deployed and the owner
  // switches it on; "My character" and third person work without it.
  live: DEFAULT_LIVE_CONFIG,

  // Admin → Museum Room. Every visitor tool on, the room dark as it always was.
  museum: DEFAULT_MUSEUM_SETTINGS,

  // Admin → Maintenance (v1.4). The site is up; switching this on puts the
  // maintenance page in front of every public page, or only the ones listed.
  maintenance: DEFAULT_MAINTENANCE_SETTINGS,

  // Admin → Work cards (v1.7): kalamari.arts and scriptovernovel.music start
  // with the recorded walks through their sites (public/videos/).
  work: DEFAULT_WORK_SETTINGS,
};

/**
 * Defaults that changed after the database was seeded, with the value they
 * used to have. The seed copies the defaults into the database once and never
 * overwrites them, so without this a live site would keep showing the old
 * value. parseSiteSettings() (lib/content/site.ts) shows the current default
 * wherever the stored value is still exactly the old one, which means nobody
 * edited it. Anything changed in the admin is left alone, and the admin's next
 * save stores the new value for good.
 *
 * `path` is a dotted path into the settings; `*` stands for every item of a
 * list. Words and numbers both work (v1.4 added numbers, for the logo).
 */
export type RenamedDefault = { path: string; was: string | number; now: string | number };

export const renamedDefaults: ReadonlyArray<RenamedDefault> = [
  // v1.1, 2026-12-05: "Ask Ryan" became "Ask Rye", and the title "Software Full-Stack AI Engineer".
  { path: "assistant.name", was: "Ask Ryan", now: builtInSite.assistant.name },
  { path: "person.title", was: "Senior Full-Stack AI Engineer", now: builtInSite.person.title },
  { path: "seo.title", was: "John Ryan Briz — Senior Full-Stack AI Engineer · Horyezon Indie Solutions Inc.", now: builtInSite.seo.title },
  {
    path: "seo.description",
    was: "John Ryan Briz is a senior full-stack AI engineer and the founder of Horyezon Indie Solutions Inc. Case studies, a 3D Museum Room, live status and a log of every release.",
    now: builtInSite.seo.description,
  },
  { path: "entrance.subtitle", was: "John Ryan Briz · Senior Full-Stack AI Engineer", now: builtInSite.entrance.subtitle },
  {
    path: "assistant.savedAnswers.*.answer",
    was: "Ryan is a senior full-stack AI engineer. He designs, builds and runs products end to end: the database and API, the interface (sometimes a whole 3D museum), the AI features, and the pipeline that ships it. More on [About](/about).",
    now: builtInSite.assistant.savedAnswers[0].answer,
  },
  // v1.4, 2026-12-05: bolder rings (the owner: the lines were too thin), and
  // the small logos spin while pointed at fast enough to see it.
  { path: "logo.outer.thickness", was: 1, now: builtInSite.logo.outer.thickness },
  { path: "logo.inner.thickness", was: 1, now: builtInSite.logo.inner.thickness },
  { path: "logo.places.header.speed", was: 4, now: builtInSite.logo.places.header.speed },
  { path: "logo.places.footer.speed", was: 4, now: builtInSite.logo.places.footer.speed },
  { path: "logo.places.admin.speed", was: 4, now: builtInSite.logo.places.admin.speed },
];
