# horyezon.dev — Build Plan

> **Status:** Phase 0 started 2026-11-30. This file is the source of truth for what gets built and in what order.
> The progress log for each phase goes in [`Progress_Timeline.md`](Progress_Timeline.md).

**Owner:** John Ryan Briz, Horyezon Indie Solutions Inc.
**What it is:** one site that is both the **brand page for Horyezon's products** and **Ryan's personal portfolio** as a senior full-stack AI engineer who also does DevOps.

---

## 1. Goal

A visitor should be able to tell within 10 seconds:

1. **Who:** John Ryan Briz, a senior full-stack AI engineer, and the company behind the products (Horyezon Indie Solutions Inc.).
2. **What he ships:** the products, each with a full case study and a link to the live site.
3. **How he works:** the releases he ships, the uptime of what's live, and the stack, all visible on the site itself.

Then they can go further: walk the **Museum Room** and enter a product through its door, play an **Arcade** game, ask the **"Ask Ryan"** assistant, or send a message.

The owner runs everything from **/admin**: content, uploads, messages, games, the assistant and site settings, with no code changes.

---

## 2. Decisions so far (owner, 2026-11-30)

| # | Decision | Answer |
| --- | --- | --- |
| D1 | Folder / domain | `horyezon.dev` (folder beside kalamari.arts; `NEXT_PUBLIC_SITE_URL` sets the real domain) |
| D2 | Stack | Next.js · Tailwind · **Neon** (Postgres) · **Cloudflare R2**. The owner sets up Neon and R2 later, so the site must run before they exist |
| D3 | Projects | kalamari.arts, scriptovernovel.music (both live on Vercel), **KStudio**, **WORLD LINE (WL.HRZ)**, **Questboard**. No client or employer work |
| D4 | Museum Room | One room with a door per project. A door opens and goes to that project's Vercel site |
| D5 | Minigames | All four: **Pipeline Fix**, **Log Hunt**, **Pod Packer**, **Code Sprint**. Original, DevOps / AI-engineer themed, with leaderboards |
| D6 | AI assistant | **"Ask Ryan"**, ported from KStudio's Docent (Groq / any OpenAI-compatible API) |
| D7 | Experience | **Placeholders** for now. The owner fills them in at Admin → Experience. LinkedIn: <https://www.linkedin.com/in/john-ryan-briz/> |
| D8 | Code | Commented, clean and easy to explore. **Reuse code from the owner's Vercel projects** where it fits (see §8) |
| D9 | Design | Researched, minimal, "hindi OA". Senior engineer with a DevOps touch (see §3) |

---

## 3. Design direction

### Research (what the best engineer portfolios have in common)

- **Vercel's Geist design system:** the grid is the core of the visual identity, the type takes after Swiss design (simplicity, minimalism, speed), and a monospace face does the technical labels. <https://vercel.com/geist>
- **Brittany Chiang** (brittanychiang.com, source at <https://github.com/bchiang7/v4>): one of the most-copied senior engineer portfolios. Clear hierarchy, experience and projects first, little decoration.
- **Lee Robinson** (leerob.io): often called the gold standard of minimal Next.js developer portfolios. Mostly text.
- **Paco Coursey:** mostly text, with no large animations or elaborate graphics competing for attention.
- **Rauno Freiberg** (Staff Design Engineer at Vercel, author of `cmdk` and "Invisible Details of Interaction Design"): motion and micro-interactions only where they carry meaning, with a ⌘K command palette as the power-user door.

**What we take from them:** content first, one accent colour, monospace metadata, thin 1px lines and a visible grid, motion only where it says something (a live status pulse, the logo's turning ring), and ⌘K.

**What we leave out:** big scroll-jacked animations, 3D on the home page (it lives in the Museum Room), gradients everywhere, and stock illustrations.

### Brand

- **Logo:** two concentric bands, an outer **white** band and an inner **sky** band (`#7AD6FA`), broken at about 7 o'clock (roughly 112°–138° clockwise from 3 o'clock) by **two short dashes**. It's rebuilt as an SVG (`components/brand/Logo.tsx`) so it stays sharp at every size, flips its outer band to ink in light mode, and can turn slowly in the hero. The original JPG is kept in `public/brand/`.
- **Background black:** `#040205` is the logo's own black, so the logo sits on the page with no visible box.

### Tokens

| Token | Dark (default) | Light |
| --- | --- | --- |
| `bg` | `#040205` (the logo's black) | `#FAFAFB` |
| `panel` | `#0B0A0E` | `#FFFFFF` |
| `line` | `rgb(255 255 255 / 8%)` | `rgb(10 10 12 / 9%)` |
| `fg` | `#F4F4F6` | `#0A0A0C` |
| `muted` | `#A3A3AD` | `#52525B` |
| `accent` | `#7AD6FA` (logo sky) | `#0369A1` for text, `#7AD6FA` for marks |
| `ok` / `warn` / `down` | `#4ADE80` / `#FBBF24` / `#F87171` | `#15803D` / `#B45309` / `#B91C1C` |

- **Type:** Geist Sans for text and headings (tight tracking at display sizes), Geist Mono for labels, versions, timestamps and the terminal card. The museum's 3D signs use Space Grotesk `.ttf` from scriptovernovel.music, because troika can't read `.woff2`.
- **Layout:** 72rem container, sections divided by full-width 1px lines, with a "+" crosshair at the hero's corners as a Geist nod. 8px spacing grid.
- **Motion:** CSS only. The hero ring turns once a minute, status dots pulse, and hover states are 150ms. Everything stops under `prefers-reduced-motion`. Nothing in the first screen starts at `opacity: 0`, which would delay the LCP (see the Lighthouse rule).

---

## 4. Information architecture

### Public site

| Route | What's on it |
| --- | --- |
| `/` | **Hero** (logo, name, title, one-line pitch, availability, CTAs: View work · Enter the Museum Room · Ask Ryan) beside a **`$ horyezon ps` terminal card** listing every product with its version and live status. Then **Selected work**, **What Horyezon builds** (services), **Ship log** (latest releases), **Stack**, **Experience**, **Testimonials** (only when there are any) and a **Contact** CTA |
| `/work` | Every project, filterable by status (Live · Building · R&D · Planning) |
| `/work/[slug]` | The case study: role, timeline, stack, status, links (Live ↗, Repo, Docs), overview, highlights, metrics, architecture, gallery, that project's ship log, "Enter its door in the Museum Room", and previous / next |
| `/museum` | **The Museum Room** (3D): a round room with a door per project. A 2D list of the same doors is always rendered for SEO, accessibility and devices without WebGL |
| `/play` and `/play/[game]` | **The Arcade:** four games, each with its rules, your best score and the leaderboard |
| `/status` | Live status of every product (up / down, latency), with uptime bars once the database records history |
| `/log` and `/log/rss.xml` | **Ship log:** every release across the products, filterable by project, plus RSS |
| `/about` | Bio, experience timeline (work, education, certifications), stack, and a résumé download |
| `/contact` | Contact form (saved to the admin inbox, with an optional email alert) plus direct links |
| Everywhere | Header with ⌘K **command palette**, light/dark toggle, the **Ask Ryan** button, and a footer showing the build (commit and deploy time) |

### Admin (`/admin`, signed in)

| Page | What it does |
| --- | --- |
| Dashboard | **Setup checklist** (database, R2, admin password, site URL, AI key, cron secret: each ✓ or how to fix it), counts, latest messages, status summary |
| Projects | Create, edit, reorder, publish, feature. Cover and gallery uploads to R2, plus museum door settings |
| Ship log | Release entries per project |
| Experience | Work, education, certifications and awards (placeholders seeded as drafts) |
| Services · Skills · Testimonials | Simple lists with reorder and publish |
| Messages | The contact inbox: read, archive, reply by email |
| Arcade | Turn each game on or off, and moderate the leaderboards |
| Ask Ryan | On / off, mode (AI or saved answers), daily cap, notes for the AI, saved Q&A, usage, a connection test and recent conversations |
| Settings | Profile, brand, SEO, social links, résumé upload, availability, and the features shown in the header |
| System | Health: database latency, R2, environment variables (names only, never values), build info and runtime versions |
| Trash | Restore or permanently delete anything that was deleted |
| API docs | Swagger UI over `lib/openapi.ts` (house rule) |

---

## 5. Architecture

### Stack

Pinned to the **exact** versions kalamari.arts runs, so code ports over unchanged. Every version is exact (no `^`): Vercel's yarn 1 ignores a yarn 4 lockfile, and that's what broke kalamari v6.87. This repo uses **yarn 1** with a v1 lockfile, which Vercel honours.

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15.5 (App Router) · React 19 · TypeScript strict |
| Styling | Tailwind CSS 3.4 over CSS variables (one set per theme) |
| Database | **Neon** Postgres through Prisma 7 + `@prisma/adapter-pg` (the pooled URL at runtime, the direct URL for schema commands) |
| Auth | NextAuth v5 (Credentials, JWT). One owner account from env: `ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH` (scrypt, made by `yarn admin:password`) |
| Media | **Cloudflare R2** through presigned PUT (ported from kalamari's `lib/storage`). Images are resized to WebP in the browser before upload, with a `-thumb` copy |
| 3D | three.js via React Three Fiber + drei, client-only, loaded on `/museum` only |
| AI | Groq (or any OpenAI-compatible API) through `fetch`, streamed (ported from KStudio) |
| Validation | Zod, the same schemas on the client and the server |
| Tests | Vitest for the game generators and verifiers, redaction, content fallback and password hashing |
| API docs | OpenAPI 3 in `lib/openapi.ts`, Swagger UI at `/admin/api-docs` |
| Hosting | Vercel (Analytics on), Vercel Cron, plus a GitHub Actions schedule for status checks |

### Works before Neon and R2 exist

The owner sets up Neon and R2 later, so every feature degrades on purpose:

| Missing | What still works |
| --- | --- |
| `DATABASE_URL` | The whole public site, served from the **built-in content** in `content/*.ts` (the same data the seed script loads). Admin pages show that content read-only with a "Connect Neon" banner. The contact form, leaderboards and uptime history say they're offline |
| R2 vars | Every image field also accepts a pasted URL. Uploads say how to turn R2 on |
| `GROQ_API_KEY` | Ask Ryan answers from its saved answers only |
| `ADMIN_*` | `/admin/login` shows how to create the password instead of a form |

A database error at runtime (Neon cold start, schema not pushed yet) also falls back to the built-in content and is logged. **The public site never goes down because of the database.**

### Data flow

```
content/*.ts (built-in defaults) ──seed──► Neon (Prisma)
                     │                         │
                     └──────► lib/content/* ◄──┘   getters: DB first, built-in on no-DB / error
                                   │                cached with unstable_cache, tag "content"
                  ┌────────────────┼────────────────┐
           public pages (ISR)   Ask Ryan context   /api/* (OpenAPI)
                                                      ▲
                          /admin UI ──fetch──► /api/admin/[resource] ──► revalidateTag("content")
```

- **Admin CRUD is generic:** `lib/admin/resources.ts` describes each content type once (fields, labels, list columns). The admin list and form pages, the REST routes, the Zod validation and the OpenAPI paths are all generated from it. To add a field: edit the Prisma model and the resource entry.
- **Routes:** public `GET` reads are done by server components directly. `/api/*` covers writes, admin, games, the assistant, status and health.
- **Security:** admin routes call `requireAdmin()`. Every write is same-origin checked and rate-limited. The contact form uses a honeypot field and a minimum fill time (no reCAPTCHA, so Lighthouse stays clean). Security headers and a CSP are set in `next.config.ts`. IP addresses are stored only as salted hashes.

### Data model (Prisma)

| Model | Key fields |
| --- | --- |
| `SiteSettings` | Singleton row, `data Json`, validated by `lib/content/site.ts` (profile, brand, SEO, socials, availability, features, arcade and assistant settings) |
| `Project` | slug, name, tagline, summary, body (md), architecture (md), role, status (`LIVE·BETA·BUILDING·RND·PLANNING·ARCHIVED`), version, dates, liveUrl, repoUrl, docsUrl, statusUrl, coverImage, images[], accentColor, stack[], highlights[], metrics (json), featured, published, sortOrder, door (enabled, url, label), deletedAt |
| `ShipLogEntry` | projectSlug, version, title, body, url, shippedAt, published, deletedAt |
| `Experience` | kind (`WORK·EDUCATION·CERTIFICATION·AWARD`), title, org, orgUrl, location, start, end, current, summary, highlights[], stack[], published, sortOrder, deletedAt |
| `Service` / `Skill` / `Testimonial` | Simple lists: published, sortOrder, deletedAt |
| `Message` | name, email, company, budget, body, status (`NEW·READ·ARCHIVED`), ipHash, deletedAt |
| `GameSession` / `GameScore` | A server-issued round (the seed and answer key never reach the browser), then the verified score with a player name |
| `StatusCheck` | target, ok, statusCode, latencyMs, checkedAt |
| `AssistantUsage` / `AssistantConversation` | Daily request and token counts for the cap, plus kept conversations (PII removed) |

---

## 6. Features in detail

### 6.1 Museum Room (`/museum`)

- **The room:** a round rotunda. The logo ring hangs from the ceiling as the main light, and a door per project stands evenly around the wall. Round walls keep the collision code to a single clamp on the radius.
- **Each door:** a frame, a hinged panel, a name plate (project name and tagline), and a status lamp (green = live, amber = building, grey = R&D / planning) in the project's accent colour.
- **Controls:** the same as the kalamari museum. WASD / arrows with mouse look (pointer lock) on desktop, a touch joystick with drag-to-look on phones, and **[E]** or a click / tap on a door.
- **Entering:** the door swings open, the camera walks through it, the screen fades, then `location.assign(project.door.url)`. Ctrl / ⌘ opens it in a new tab instead. A project that isn't live has a **"Coming soon"** door that opens its case study.
- **Performance:** the scene loads only after "Enter the room" (`dynamic(..., { ssr: false })`). It's built from simple geometry with emissive materials and few lights. No models or post-processing.
- **Fallback:** without WebGL, or by choice ("Skip 3D"), the same doors show as a 2D grid of real links.

### 6.2 Arcade (`/play`): four original games

| Game | How it plays | Verified on the server by |
| --- | --- | --- |
| **Pipeline Fix** | Rotate pipe tiles so `commit` flows through `build` and `test` to `prod`. Three rounds, 4×4 → 6×6 | Re-creating the board from its seed and flood-filling the submitted rotations. Time is measured by the server |
| **Log Hunt** | A burst of realistic log lines with exactly one anomaly (a 5xx hidden in INFO, a latency spike, an OOMKill, a replica count that's off). Click it. Ten rounds, faster each time | The answer key stays in `GameSession`. Each pick is judged on the server |
| **Pod Packer** | Drag pods (CPU / RAM) onto nodes without going over capacity. Later levels add anti-affinity and a GPU node. Always solvable, because the level is cut from a known packing | Re-checking capacity and the rules on the submitted placement |
| **Code Sprint** | Type a real snippet (TS, Python, SQL, Bash, YAML, Dockerfile, Terraform). Scored on WPM × accuracy². Best on desktop | Comparing the typed text with the snippet, with a server-timed WPM ceiling |

- **Shared shell (patterns from kalamari Mini Games):** a preview with rules and your best, a timer, a result screen, a leaderboard of the top 10, a player name kept in `localStorage`, and an exit confirm. Rate-limited per IP.
- **Without a database** the games still play, scored in the browser, but nothing goes on the leaderboard.
- **Generators are deterministic** (seeded PRNG) and shared by the browser and the server, which is what makes server checks possible. Each one has Vitest tests for "always solvable" and "rejects a cheat".

### 6.3 Ask Ryan (ported from KStudio's Docent)

- A button in the header and on mobile, which opens a panel. Answers stream in English, Filipino or Taglish.
- **The context** is built from the live site content (profile, projects, experience, services, skills, ship log) plus the owner's notes, so it never states something the site doesn't.
- **Guard rails** (from KStudio): emails and phone numbers are removed before a question reaches the AI or the transcript. Answers render as text, never HTML, and only links to this site become clickable. There's a daily cap, saved answers that skip the AI, and a fallback to saved answers when there's no key, the cap is reached or the provider is down.
- **Admin:** settings, saved Q&A, usage per day, a connection test and kept conversations.

### 6.4 Status page and DevOps touches

- **`/status`:** every product's `statusUrl` checked server-side (timeout 5s), cached for 5 minutes. Overall banner, per-product rows, and 30-day uptime bars from `StatusCheck` history.
- **History:** `/api/cron/status` (protected by `CRON_SECRET`) records checks. Vercel Cron runs it daily (the Hobby limit), and `.github/workflows/status-check.yml` runs it every 30 minutes once the repo is on GitHub.
- **`/api/health`:** database ping, R2 config and build info. The site checks itself on `/status` too.
- **CI:** `.github/workflows/ci.yml` runs tsc, lint, test and build on every push.
- **Footer:** `build a1b2c3d · deployed 2h ago`, from Vercel's git env vars.

### 6.5 Ship log

Releases across every product, seeded with the real latest versions of kalamari.arts (v7.8), scriptovernovel.music (v6.28) and KStudio (v1.30). It's shown on the home page, on `/log` with RSS, and per project on its case study.

### 6.6 SEO

`generateMetadata` on every page, canonical URLs, `sitemap.ts`, `robots.ts` (disallows `/admin` and `/api`), generated Open Graph cards (site-wide, plus one per project), and JSON-LD (`Person` + `Organization`, and `CreativeWork` per project). Lighthouse target: 100 / 100 / 100 / 100 on mobile (house rule).

---

## 7. Code conventions (this repo)

- **Every file starts with a short header comment:** what it is, who uses it, and anything surprising. Comments explain *why*. The *what* should be readable from the code.
- **Folders by job:** `app/` (routes only), `components/<area>/`, `lib/<area>/`, `content/` (built-in data), `hooks/`, `prisma/`, `scripts/`, `Docs/`.
- **One source of truth each:** built-in content in `content/`, admin resources in `lib/admin/resources.ts`, API docs in `lib/openapi.ts`, env access in `lib/env.ts` (nothing else reads `process.env` directly), design tokens in `app/globals.css`.
- **House rules apply:** `Docs/` with a capital D, `AdminSelect` / `AdminDatePicker` instead of native widgets, `useLockBodyScroll` on every overlay, an OpenAPI entry for every route, no R2 credential in client code, and tsc + lint + build before every push.

---

## 8. Reuse map

| From | What | Lands in |
| --- | --- | --- |
| kalamari.arts | `lib/storage/{r2,server,browser,cache}.ts` (presigned PUT) | `lib/storage/` |
| kalamari.arts | `hooks/useLockBodyScroll.tsx` | `hooks/` |
| kalamari.arts | `AdminSelect`, `AdminDatePicker`, `CalendarPanel`, `AdminConfirmModal` | `components/admin/` |
| kalamari.arts | NextAuth v5 `auth.config.ts` + `middleware.ts` pattern | root |
| kalamari.arts | `lib/openapi.ts` + `/admin/api-docs` Swagger UI | same paths |
| kalamari.arts | Museum `PlayerControls`, `TouchControls`, `KeyGuide`, `InteractionPrompt` and `LoadingScreen` patterns, trimmed to one room | `components/museum/` |
| kalamari.arts | Mini Games `rate-limit`, `Leaderboard`, `GameResult` and `ExitConfirmModal` patterns | `lib/games/`, `components/games/` |
| kalamari.arts | `SystemHealthPanel` pattern | Admin → System |
| KStudio | `lib/chatbot/*` (provider, redact, usage, knowledge, markdown, transcripts) and the Docent widget | `lib/assistant/`, `components/assistant/` |
| KStudio | Vitest setup | `vitest.config.mts` |
| scriptovernovel.music | `public/fonts/SpaceGrotesk-*.ttf` | `public/fonts/` (3D signs) |

---

## 9. Phases

Each phase ends with tsc + lint + test + build passing, an entry in `Docs/Progress_Timeline.md`, and its own branch `<name>-MMDDYY` merged into `main`. Pushing waits until the GitHub repo exists (see §10).

| Phase | Version | Deliverables | Done when |
| --- | --- | --- | --- |
| **0 — Foundation** | v0.1 | Repo, pinned deps, Tailwind tokens, Geist fonts, the SVG logo, favicon and app icons, base layout, Docs skeleton, git | `yarn build` passes and the placeholder home shows the brand |
| **1 — Content & data** | v0.2 | Prisma schema, `lib/db.ts` with the no-DB fallback, `lib/env.ts`, built-in content (5 projects, services, skills, ship log, experience placeholders), cached getters, seed script | Pages read content with no `DATABASE_URL` set |
| **2 — Public site** | v0.3 | Home, Work, case study, About, Contact (+ API), Ship log + RSS, ⌘K palette, theme toggle, SEO (metadata, sitemap, robots, OG, JSON-LD), 404 | Every public page renders. Lighthouse first pass |
| **3 — Admin** | v0.4 | Auth, admin shell, dashboard with the setup checklist, generic CRUD (6 resources), Messages, Settings, Trash, R2 uploads, System, Swagger | The owner can sign in and see everything. Writes work with a database |
| **4 — Museum Room** | v0.5 | The 3D rotunda, doors, controls (desktop and touch), redirects, coming-soon doors, 2D fallback, door settings in admin | Walk up to a door, open it and land on the product |
| **5 — Arcade** | v0.6 | Game shell, the four games, server sessions and verification, leaderboards, Admin → Arcade | Tests prove every generator is solvable and every verifier rejects cheats |
| **6 — Ask Ryan** | v0.7 | The ported Docent: provider, context, redaction, cap, saved answers, widget, admin page | It answers from site content, and falls back to saved answers without a key |
| **7 — Status & DevOps** | v0.8 | `/status`, checks and history, cron + GitHub Actions, `/api/health`, CI workflow, security headers + CSP, build info. The cron also prunes Ask Ryan's kept conversations past their retention (today that happens after each typed answer, so it waits while nobody asks) | The status page is live, and CI runs on push |
| **8 — Polish & launch** | v1.0 | Lighthouse pass (mobile), accessibility sweep, README, `User_Training.md`, a final review, and the launch steps. Found in v0.7: the contact form and the ⌘K search use 14px text, so iOS Safari zooms in when they're tapped; they need 16px on phones, as Ask Ryan's box has | Lighthouse targets met, or each exception written down |

---

## 10. What the owner sets up later

Step-by-step versions of each go in the README's Setup section.

1. **GitHub repo:** create `HORYEZON/horyezon.dev` (there's no `gh` CLI on this machine), then `git remote add origin … && git push -u origin main`.
2. **Neon:** create a project, then copy the **pooled** URL into `DATABASE_URL` and the **direct** URL into `DIRECT_URL`. Then run `yarn db:push` and `yarn db:seed`. Both write to whatever `DATABASE_URL` points at, so they run against a fresh Neon database.
3. **Admin password:** run `yarn admin:password`, then set `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` and `AUTH_SECRET`.
4. **Cloudflare R2:** a bucket with a public URL, an API token, and CORS for the site's origin. That's five `R2_*` vars.
5. **Groq:** set `GROQ_API_KEY` (free tier) to turn on AI answers.
6. **Vercel:** import the repo and add every env var. `CRON_SECRET` turns on history. Point the domain.
7. **GitHub Actions secrets:** `SITE_URL` and `CRON_SECRET` for the 30-minute status checks.

---

## 11. Later (not in v1.0)

- Pull experience from a LinkedIn data export (CSV) instead of typing it in.
- A blog / notes section (MDX).
- Sync the ship log from GitHub releases or the projects' `Progress_Timeline.md`.
- Multiplayer in the Museum Room, reusing the kalamari Worker.
- Case-study screenshots captured automatically.
