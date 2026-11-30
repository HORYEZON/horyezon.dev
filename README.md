# horyezon.dev

The brand site of **Horyezon Indie Solutions Inc.** and the portfolio of **John Ryan Briz**, senior full-stack AI engineer. It covers the products with full case studies, a 3D **Museum Room** whose doors open onto each live product, an **Arcade** of DevOps-themed games, the **Ask Ryan** AI assistant, a live **status page**, and a **Ship log** of every release, all run from an admin dashboard.

![Next.js](https://img.shields.io/badge/Next.js_15-black?style=flat&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat&logo=prisma)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat&logo=neon&logoColor=black)
![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-F38020?style=flat&logo=cloudflare&logoColor=white)

> **Status:** v0.3: Phases 0–2 of the build plan are done (foundation, content & data, the public site). The full plan, the design research and every decision so far are in [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md), and what has landed is in [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md).

---

## Features

**Public site** (v0.3)

| Page | What's there |
| --- | --- |
| `/` | Hero with a `$ horyezon ps` terminal listing every product's version and status, then selected work, services, the latest releases, the stack, experience, testimonials (once there are any), and a call to action |
| `/work` | Every project, filterable by status |
| `/work/[slug]` | The case study: facts, metrics, overview, highlights, how it's built, gallery, recent releases, previous and next. Each has its own share card in the project's colour |
| `/about` | Bio (Markdown), availability, links, résumé, experience by kind, stack |
| `/contact` | The contact form (saved to the database, with an optional email alert), plus the other ways to reach Ryan |
| `/log` and `/log/rss.xml` | The ship log, grouped by month and filterable by product, plus an RSS feed |
| `/museum`, `/play`, `/status` | The Museum Room's doors in 2D for now, the Arcade's line-up, and each product's stage. The 3D room, the games and live checks arrive in v0.5, v0.6 and v0.8 |

Everywhere:

- a sticky header with a **⌘K / Ctrl+K command palette** (pages, projects, live sites, actions; also opened by `/`);
- light and dark themes, applied before first paint;
- a footer showing the build's commit and time;
- `sitemap.xml`, `robots.txt`, canonical URLs, JSON-LD (Person, Organization, ProfilePage, CreativeWork) and generated Open Graph cards.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router) · React 19 · TypeScript (strict) |
| Styling | Tailwind CSS 3 over CSS-variable design tokens (`app/globals.css`), dark by default |
| Fonts | Geist and Geist Mono (next/font, self-hosted at build) |
| Database | Neon Postgres via Prisma 7 + `@prisma/adapter-pg`. Optional: built-in content without it |
| Auth | NextAuth v5, Credentials + JWT, one owner account from env *(Phase 3)* |
| Media | Cloudflare R2, presigned uploads *(Phase 3)* |
| 3D | three.js via React Three Fiber + drei, `/museum` only *(Phase 4)* |
| AI | Groq / any OpenAI-compatible API, streamed *(Phase 6)* |
| Tests | Vitest |
| Hosting | Vercel |

Versions are pinned exactly, matching kalamari.arts. Vercel installs with yarn 1, so this repo uses yarn 1 and its lockfile is honoured.

---

## Getting started

```bash
yarn install            # on this machine: NODE_USE_SYSTEM_CA=1 yarn install
cp .env.example .env    # optional — the site runs with nothing set
yarn dev                # http://localhost:3000
```

Nothing in `.env` is required. Without a database the site serves the built-in content, and each feature explains what it needs. The full setup (Neon, R2, admin password, Groq, Vercel) is in the plan doc's §10 and will move into this README as the phases land.

### Content and the database

Everything the site shows is defined twice on purpose:

1. **Built-in content** in [`content/`](content/): the site settings, the five projects, services, skills, the ship log and the experience placeholders, as plain TypeScript. This is what the site serves while there's no database, and what the seed loads into it.
2. **The database** (Neon), once connected. From then on, the admin edits it.

Pages read through the getters in [`lib/content/index.ts`](lib/content/index.ts) (`getProjects()`, `getSiteSettings()`, …), which choose between the two. They fall back to the built-in content when there's no `DATABASE_URL`, *and* when a query fails, so the public site never goes down because of the database. Reads are cached for 5 minutes, and every admin save clears that cache.

### Connecting Neon

1. In Neon, create a project (region: Singapore, `aws-ap-southeast-1`, close to Vercel's `sin1`).
2. Neon → **Connect**: copy the **pooled** string (its host has `-pooler`) into `DATABASE_URL` and the **direct** one into `DIRECT_URL` in `.env`.
3. `yarn db:push` creates the tables. From here on this is production: confirm before you run it again.
4. `yarn db:seed` loads the built-in content. It's safe to repeat: it only adds what's missing and never overwrites edits.

### A local database (no Docker needed)

`yarn db:local` starts Prisma's own local Postgres and prints its `TCP` URL. Put that URL in both `DATABASE_URL` and `DIRECT_URL`, then run `yarn db:push && yarn db:seed`. It's good for trying the admin without touching Neon.

## Scripts

| Command | What it does |
| --- | --- |
| `yarn dev` | Development server |
| `yarn build` / `yarn start` | Production build / serve it |
| `yarn lint` | ESLint (`next lint`) |
| `yarn typecheck` | `tsc --noEmit` |
| `yarn test` | Unit tests (Vitest) |
| `yarn check` | All of the above, in the order the pre-push rule asks for |
| `yarn icons` | Re-render every app icon from the ring in `lib/brand.ts` |
| `yarn format` | Prettier |
| `yarn db:push` | Create or update the tables to match `prisma/schema.prisma` (production once Neon is connected) |
| `yarn db:seed` | Load the built-in content into the database (only adds what's missing) |
| `yarn db:studio` | Prisma Studio, a table browser |
| `yarn db:local` | Start a local Postgres (Prisma dev server) for development |
| `yarn db:generate` | Regenerate the Prisma client (runs on install too) |

## Project structure

```
app/
  (site)/             the public pages (a route group: shares the header/footer layout)
  api/                API routes (documented in lib/openapi.ts)
  layout.tsx          <html>, fonts, theme bootstrap, site-wide metadata
  opengraph-image.tsx sitemap.ts robots.ts manifest.ts not-found.tsx
components/
  brand/              the logo
  site/               header, footer, command palette, theme toggle
  ui/                 primitives: Button, Badge/Chip, Section, Markdown, Icon
  home/ projects/ shiplog/ experience/ contact/ museum/ seo/   page parts by area
content/              built-in content: what the site shows without a database, and the seed
hooks/                useLockBodyScroll (every overlay uses it)
lib/
  brand.ts            the ring's geometry and colours (logo, icons, OG cards)
  cache-tags.ts       data-cache tags (reads tag, writes revalidate)
  contact.ts          contact form schema, shared by the form and the API
  content/            reading content: types, cached getters, DB → type mappers, site settings
  db.ts               the Prisma client (or null), withFallback(), requireDb()
  env.ts              the only reader of process.env: `env` + `features`
  http.ts             API helpers: client IP, IP hashing, same-origin, JSON parsing, errors
  markdown.ts         the safe Markdown parser (no HTML ever)
  openapi.ts          the API's OpenAPI document
  og.tsx              share-card drawing
  rate-limit.ts       in-memory rate limiter
  site-nav.ts         the navigation, in one list
prisma/               schema.prisma and seed.ts
scripts/              one-off tools (icon generator)
tests/                test helpers
Docs/                 plan, progress timeline, user training
public/brand/         the original logo
public/fonts/         Space Grotesk .ttf (share cards, museum signs)
public/icons/         generated app icons
```

## Lighthouse notes

Measured on a production build (`yarn build && yarn start`), Lighthouse 12, mobile, two runs each (v0.3):

| Page | Performance | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | 98 | 100 | 100 | 100 |
| `/work/kalamari-arts` | 98–99 | 100 | 100 | 100 |
| `/contact` | 98 | 100 | 100 | 100 |
| `/log` | 98 | 100 | 100 | 100 |

What was changed to get there:

- the stylesheet is inlined (`experimental.inlineCss`), which removed a render-blocking request;
- link names now start with their visible text (WCAG 2.5.3);
- Vercel Analytics loads only on Vercel, so local runs have no console errors.

**Open:** the simulated LCP is 2.2–2.3s. The observed LCP is about 50ms, painted with the first frame. The simulation charges the framework's two JS chunks (~100KB) and the two preloaded fonts to the critical path. Leaving Geist Mono out of the preload gained nothing and added a small layout shift, so both stay preloaded. More in Phase 8.

## The logo

The ring is rebuilt as SVG from the original (`public/brand/horyezon-logo.jpg`). Its measured geometry and the reason it's drawn the way it is are documented in [`lib/brand.ts`](lib/brand.ts). The React component is [`components/brand/Logo.tsx`](components/brand/Logo.tsx), and `yarn icons` regenerates `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png` and `public/icons/*` from the same numbers.

## Docs

| File | What it is |
| --- | --- |
| [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md) | The build plan: goals, decisions, design direction, architecture, phases |
| [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md) | What landed, when, and what was decided along the way |
| [`Docs/User_Training.md`](Docs/User_Training.md) | How to use the site and the admin, written for non-coders |
| [`CLAUDE.md`](CLAUDE.md) | Rules for Claude Code sessions in this repo |

## License

Code: Apache-2.0 (see [`LICENSE`](LICENSE)). The Horyezon name, logo and the product names are not licensed: see [`NOTICE`](NOTICE).
