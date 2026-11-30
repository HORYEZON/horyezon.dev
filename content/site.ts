/**
 * content/site.ts — the site's default settings (built-in content).
 *
 * What the site says about Ryan and Horyezon before anything is saved in
 * Admin → Settings, and what `yarn db:seed` puts in the database. Edit here
 * to change the defaults; edit in the admin to change the live site.
 *
 * Shape and validation: lib/content/site.ts.
 */
import type { SiteSettings } from "@/lib/content/site";

export const builtInSite: SiteSettings = {
  brand: {
    company: "Horyezon Indie Solutions Inc.",
    shortName: "Horyezon",
  },

  person: {
    name: "John Ryan Briz",
    knownAs: "Ryan Briz",
    title: "Senior Full-Stack AI Engineer",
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
    title: "John Ryan Briz — Senior Full-Stack AI Engineer · Horyezon Indie Solutions Inc.",
    description:
      "John Ryan Briz is a senior full-stack AI engineer and the founder of Horyezon Indie Solutions Inc. Case studies, a 3D Museum Room, live status and a log of every release.",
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
  },
};
