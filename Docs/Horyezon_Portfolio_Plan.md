# horyezon.dev — Build Plan

> **Status:** Phase 0 started 2026-11-30. This file is the source of truth for what gets built and in what order.
> The progress log for each phase goes in [`Progress_Timeline.md`](Progress_Timeline.md).

**Owner:** John Ryan Briz, Horyezon Indie Solutions Inc.
**What it is:** one site that is both the **brand page for Horyezon's products** and **Ryan's personal portfolio** as a software full-stack AI engineer who also does DevOps.

---

## 1. Goal

A visitor should be able to tell within 10 seconds:

1. **Who:** John Ryan Briz, a software full-stack AI engineer, and the company behind the products (Horyezon Indie Solutions Inc.).
2. **What he ships:** the products, each with a full case study and a link to the live site.
3. **How he works:** the releases he ships, the uptime of what's live, and the stack, all visible on the site itself.

Then they can go further: walk the **Museum Room** and enter a product through its door, play an **Arcade** game, ask the **"Ask Rye"** assistant, or send a message.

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
| D6 | AI assistant | **"Ask Rye"**, ported from KStudio's Docent (Groq / any OpenAI-compatible API) |
| D7 | Experience | **Placeholders** for now. The owner fills them in at Admin → Experience. LinkedIn: <https://www.linkedin.com/in/john-ryan-briz/> |
| D8 | Code | Commented, clean and easy to explore. **Reuse code from the owner's Vercel projects** where it fits (see §8) |
| D9 | Design | Researched, minimal, "hindi OA". Senior engineer with a DevOps touch (see §3) |

Added by the owner on 2026-12-01, after v0.7:

| # | Decision | Answer |
| --- | --- | --- |
| D10 | Docs | `Docs/User_Training.md`, `Docs/Progress_Timeline.md` and this plan stay in `Docs/` and are updated with every release |
| D11 | Local database | **Docker** (`docker-compose.yml`, `yarn db:up`) instead of Prisma's dev server |
| D12 | Dark mode | Stays: dark by default, with the light / dark toggle |
| D13 | Logo | **Two rotating rings** (the outer white band and the inner sky band turn on their own). Movement, speed, colours and the rest are set in the admin. It can be saved as an image (PNG with a chosen or generated background, or transparent; SVG), and the favicon, app icons and PWA icons are drawn from it (§6.7) |
| D14 | Entrance | Optional, chosen in the admin: **Off**, **Entrance Splash**, or **Museum Room Spawn** = a **separate foyer** (owner's pick): a small 3D lobby with one door, `horyezon.dev`, whose transition effect (pixel squares, fade, …) leads into the site (§6.8) |
| D15 | More games | Four more: **Guess the Logo**, **Where Does It Belong?**, **Pick the Stack** (an optional written reason earns 0–3 bonus points, **graded by the AI**, owner's pick), and **Put It in Order** (SDLC / DevOps cycle) (§6.9) |
| D16 | Git | Push to `https://github.com/HORYEZON/horyezon.dev.git` once every phase is done |
| D17 | Gear | A **Gear & workspace** page (the MacBook, the ergonomic chair, the mouse…): each item with details and a **Where I bought it** button, managed in the admin (§6.10) |
| D18 | Release notes hub | Each product's **What's New** panel gets the Horyezon logo in its header's right corner, linking to that product's page on horyezon.dev that lists **every release from v1.0 to now** (§6.11). Owner's picks: **auto-sync** (horyezon.dev pulls every published note from each app; edits, hiding and deleting in horyezon's admin stick); the **history before each panel existed is imported from the repos' `Docs/Progress_Timeline.md`**, rewritten for visitors; **KStudio gets a What's New panel** of its own (it has none); the app changes **go live after each repo's full ship workflow** |
| D19 | Logo movement by place | Each place (home hero, site header, footer, admin sidebar, Museum Room) is still, always or on hover, at its own speed, and each ring has a thickness (v0.9.1) |
| D20 | Marquee and other modules | A **Marquee** (kalamari.arts' module, reused). Other modules from the owner's projects that fit horyezon.dev's content are proposed to the owner before they're built (§6.12) |
| D22 | Hero name animation | The name on the home page moves (owner, 12/01: "parang typewriter na biglang mawawala yung name ko tapos babalik"), in styles chosen in a new **Admin → Hero**, which also holds the name, title and pitch; the title and pitch show on About too (§6.14) |
| D23 | Modules picked | For Phase 14 the owner picked **PWA** (an installable app) and a **Visitor Count**, both in the public footer, beside the Marquee (§6.12) |
| D21 | Merch | A **Merch** module: the Logo Studio's design applied to mockups (T-shirt, mug, a laptop with a sticker, a tumbler…), each with its colour, the logo's size and position, and its type, saved as an image (on a background or a transparent PNG), with a page on the site (§6.13) |
| D24 | Names (12/05) | The assistant is **Ask Rye** (it was Ask Ryan) and the title **Software Full-Stack AI Engineer** (it was Senior), everywhere in the code and on the site. Stored settings that still hold the old defaults show the new ones (`renamedDefaults` in `content/site.ts`), so no database write is needed (v1.1) |
| D25 | Museum Room multiplayer and landscape (12/05) | The owner: "sa Enter Museum add ka ng button na pwede gawing landscape mode sa mobile phone at implement mo dito yung Multiplayer … pwede sila mag chat at customise yung character", reusing kalamari.arts'. Owner's picks: **its own Worker** (`workers/horyezon-live`, a copy of kalamari's museum-live; kalamari stays untouched), **chat reports into Admin → Messages** (no new table), and the settings as the `live` section of the site settings. Landscape: a real full-screen orientation lock where the browser allows it (Android), the CSS turn otherwise (iPhone) (§6.1, v1.2) |
| D26 | Museum Room tools and the M map (12/05) | The owner: reuse kalamari.arts' / scriptovernovel.music's museum buttons (right joystick, filter, dark mode, screenshot with watermark, 360 share, jump, "etc.") and "maps M … combined maps ng kalamari.arts and s/n" that land the visitor in the room clicked. Owner's picks: **a public room feed in each site** (kalamari v7.14, S/N v6.30) over a hand-kept list; extras **gyroscope, minimap, gamepad, key guide (H)**; the minimap's settings in an admin General Settings page laid out like kalamari's. Also the footer's quiet admin link ("portfolio") and the © line to the Facebook page (v1.3) |
| D27 | Bolder logo and maintenance mode (12/05) | The owner: "i-bold mo pa ang nipis ng line", hover should spin it "parang sa ceiling ng digital museum room", and "set as one or global all" in the Logo Studio; then "pwede ako mag set ng under maintenance mode tapos yung logo … kusang gumagalaw tapos glowing", customizable with a preview. Done as: the bands ship at **2×** (max 3.5×), the small logos spin on hover at **15×** (a turn in 4 s / 3 s; the speed now goes to 30×), each place can have **its own thickness and glow** or take the shared ones, and **Apply to all places** copies one place to every place. Stored settings follow the new numbers (`renamedDefaults` now takes numbers). Maintenance mode is kalamari.arts' (whole site or page by page, a message, a preview; ported `lib/maintenance.ts` + `MaintenanceGate`) as the `maintenance` settings section, with the ring as a new logo place, "maintenance" (v1.4, §6.7) |
| D28 | Scene editor, Calling Card, F links (12/05–06) | The owner: a "Museum Editor Scene" where clicking a door changes its colours and description and sets it inactive; then the Calling Card uploaded like kalamari.arts' (About admin layout), shown on About and in the room, "editable sa Museum Editor Scene pwede resize"; and the social links on **F** in the room "do this too sa mobile mode", like kalamari's About room. Done as: Admin → Museum Room → **Scene editor** (the real 3D room: click a door for its own colour, words and Open/Locked with a message; click the card to show it, drag it round the wall, set height and size); door looks keyed by project slug in `museum.doors`, the card's place in `museum.callingCard`, its pictures in `person.callingCardFront/Back`, so no database change; a locked door is the hook v1.6's product maintenance will use (v1.5, §6.1) |
| D29 | The products' own maintenance, read here (12/05–06) | The owner: when kalamari.arts, scriptovernovel.music or KStudio is "under maintenance as global whole page", its Museum Room door locks with a message as you come close, and `horyezon ps --all` says so, "dynamically"; and the versions there should stop being stale. Owner's pick: **one-way** (each product's switch is the truth; nothing here switches them). Done as: `GET /api/maintenance/status` in each product (kalamari v7.16, S/N v6.32, KStudio v1.32: `{ enabled, message, pages }`), read by `lib/status/maintenance.ts` (cached 2 minutes, never at build); a door into a product's maintenance (the whole site, or the page it opens) locks with an amber MAINTENANCE and the product's message; the terminal and /status say "maintenance". Versions: the newer of a project's newest synced release and its typed-in Version. Ship log drafts wait in `Docs/ship-log.md` until Neon is set up (v1.6) |
| D30 | Work cards: clips and their ring art (12/05–06) | The owner: an admin upload of a sample video per project, a minute at most, "or create ka ng sample videos sa pag navigate ng website"; without one, the ring art with its circle colours, project name and version changeable, with a preview. Owner's pick: I record the samples. Done as: ~30-second walks through kalamari.arts and ScriptOverNovel recorded with a headless browser (Playwright's own VP8 encoder: WebM, 960×600) in `public/videos/` as their defaults; Admin → Work cards with MP4/WebM uploads to R2 (a minute, 60 MB), a still, and the ring art's three circles, big letters and version; stored as the `work` settings section by slug (no database change). Clips load only after the page's own load, on screen, pause off screen, have a pause button (WCAG 2.2.2), and wait for a tap with reduced motion or Data Saver (v1.7) |
| D31 | Add a project from Work cards (12/06) | The owner: "sa Admin/Work Cards add ka ng featured na pwede ako mag add ng another project doon tapos may description etc then pwede ko i-set yung mismong URL ng project. gawin mo din ito sa existing na", then "add + kapag nag create ako ng new project para ma display". Done as: **+ Add project** in Admin → Work cards (name, address, description, website, stage, colour, featured), created through the projects admin API so its card shows at once, and each card's facts (featured, shown, name, description, website, stage) edited there on the project itself. No new fields: they were the project's already (v1.8) |
| D32 | Back to top (12/06) | The owner: "sa Site Page and Admin Panel lagay ka ng back to top icon. existing na yun sa kalamari.arts gayahin mo codebase at UI layout". Done as kalamari's button (bottom centre, dark pill, chevron, after 300 px, smooth), one component for both, with z-25 under this site's overlays, the admin's centred on the content and above a Save bar, focus handed to `<main>`, and no tab stop while hidden (v1.9) |
| D33 | Admin sign-in security (12/06, shipped 12/12) | The owner: a second way in when the authenticator won't take its codes ("use personal pin instead" after 3 tries), the same on all four sites, and two-factor here, where there was none; then sign-in logs with the time, the place and the device. Their picks: a PIN of 6–8 digits, 5 wrong → 15-minute lock, offered after 3 wrong codes; "Try another way" with an emailed code (Gmail app password); SMS later. Done as kalamari.arts' Settings → Security on a one-row `AdminSecurity` table (the admin lives in the environment), with scrypt hashes, a pending secret so a new setup can't break a phone already set up, and the password alone while the database has no tables (v1.10) |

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
| `/` | **Hero** (logo, name, title, one-line pitch, availability, CTAs: View work · Enter the Museum Room · Ask Rye) beside a **`$ horyezon ps` terminal card** listing every product with its version and live status. Then **Selected work**, **What Horyezon builds** (services), **Ship log** (latest releases), **Stack**, **Experience**, **Testimonials** (only when there are any) and a **Contact** CTA |
| `/work` | Every project, filterable by status (Live · Building · R&D · Planning) |
| `/work/[slug]` | The case study: role, timeline, stack, status, links (Live ↗, Repo, Docs), overview, highlights, metrics, architecture, gallery, that project's ship log, "Enter its door in the Museum Room", and previous / next |
| `/museum` | **The Museum Room** (3D): a round room with a door per project. A 2D list of the same doors is always rendered for SEO, accessibility and devices without WebGL |
| `/play` and `/play/[game]` | **The Arcade:** four games, each with its rules, your best score and the leaderboard |
| `/status` | Live status of every product (up / down, latency), with uptime bars once the database records history |
| `/log` and `/log/rss.xml` | **Ship log:** every release across the products, filterable by project, plus RSS |
| `/about` | Bio, experience timeline (work, education, certifications), stack, and a résumé download |
| `/contact` | Contact form (saved to the admin inbox, with an optional email alert) plus direct links |
| Everywhere | Header with ⌘K **command palette**, light/dark toggle, the **Ask Rye** button, and a footer showing the build (commit and deploy time) |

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
| Ask Rye | On / off, mode (AI or saved answers), daily cap, notes for the AI, saved Q&A, usage, a connection test and recent conversations |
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
| `GROQ_API_KEY` | Ask Rye answers from its saved answers only |
| `ADMIN_*` | `/admin/login` shows how to create the password instead of a form |

A database error at runtime (Neon cold start, schema not pushed yet) also falls back to the built-in content and is logged. **The public site never goes down because of the database.**

### Data flow

```
content/*.ts (built-in defaults) ──seed──► Neon (Prisma)
                     │                         │
                     └──────► lib/content/* ◄──┘   getters: DB first, built-in on no-DB / error
                                   │                cached with unstable_cache, tag "content"
                  ┌────────────────┼────────────────┐
           public pages (ISR)   Ask Rye context   /api/* (OpenAPI)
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
- **As built (v1.2, D25): multiplayer and landscape.**
  - *Multiplayer* is kalamari.arts' (its Museum Multiplayer plan), fitted to one round room: characters with name tags, "My character" (on the device, no account), third person (C), chat (T) with speech bubbles, the server-side word filter, Mute and Report. The room is `horyezon:museum` on this site's own Worker; every visitor is in room 0, so every move reaches everyone (the Worker's room fan-out stays, unchanged, so a fix in kalamari's can be copied line for line).
  - *Identity:* an anonymous `hz_player` cookie, signed with MUSEUM_LIVE_SECRET, hashed again into the pid the Worker sees; one-hour tokens from `POST /api/museum-live/token`.
  - *Reports* become messages in Admin → Messages ("Museum chat report · <reason>"), one per reported line, with **Remove this visitor** (the line's signature proves it was said).
  - *Admin → Multiplayer:* Right now (visitors, chat, remove, clear, disconnect), and the settings; saving pushes them to the Worker. Kalamari's Overview / Settings / Reports tabs folded into one page.
  - *Landscape:* `lib/museum/landscape.ts`. "Enter in landscape" (phones, shown by CSS so nothing shifts) and a ⟳ button in the room. Full screen + `screen.orientation.lock("landscape")` first; if that's refused (iPhones), the frame covers the screen and turns 90° with CSS while the phone is upright, the canvas measures its own layout box (`resize.offsetSize`), and touch movements are turned into the room's axes.
  - *Fixed on the way:* the top bar sits above "Click to look around" (z-[35]); before, its buttons (Leave included) couldn't be clicked until the pointer was locked.
- **As built (v1.3, D26): the visitor tools and the M map.**
  - *Ported from kalamari:* the jump arc, `lib/museum/gamepad.ts`, `lib/museum/visionFilters.ts` (Filter Vision, as a CSS filter that a 2D canvas reproduces for photos), `lib/museum/panorama360.ts` (360° JPEG with the GPano tag), the right-hand look joystick and the gyroscope's tilt maths (TouchControls), the screenshot bridge, and the minimap's tracker/HUD split with its admin preview.
  - *This site's own:* Light / Dim / Dark presets for the rotunda (`lib/museum/settings.ts`, the door names darken on light walls), the photo watermark (the ring from Admin → Logo plus words, `lib/museum/watermark.ts`), one Tools menu in the top bar, the M map (`lib/museum/map.ts` reading kalamari's and S/N's `/api/digital-museum/map`, `GET /api/museum/map`), and Admin → Museum Room (the `museum` settings section).
  - *Settings read deeper:* stored settings are now merged over the defaults all the way down (`mergeOverDefaults`), so a tool or field added later is filled in instead of failing its whole section.
- **As built (v1.5, D28): the Scene editor, the Calling Card and the F links.**
  - *Ported from kalamari:* the Calling Card's admin tiles (About → Media) and its flip-and-download view (Contact's CallingCardModal, here CSS 3D instead of framer-motion), the card on the wall with its "flat flip" on approach (AboutRoomContents' CallingCardDisplay), and the F links drawer (AboutRoomCorner).
  - *This site's own:* placement on a round wall (`lib/museum/scene.ts`: an angle, a height and a size; the card's middle stands off the wall so a flat card's edges never poke into the curve; "automatic" is the middle of the widest gap between doors), the editor's drag (the pointer's ray meets the wall's cylinder, worked out directly), door looks keyed by project slug, and a locked door that rattles with its message.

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

### 6.3 Ask Rye (ported from KStudio's Docent)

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
- **As built (v0.8):** this site checks itself from inside (its database), not over HTTP. A build never checks: while prerendering it shows the newest recorded checks. `STATUS_CHECKS=off` stops outbound checks. The CSP is enforced (`lib/security/csp.ts`).

### 6.7 Logo Studio (D13)

- **Two rings:** the outer white band and the inner sky band are separate rings, each with its own break (the two dashes at about 7 o'clock), so each can turn on its own.
- **Admin → Logo** (a new settings section). For each ring: colour, seconds per turn (0 = still), direction. For the logo as a whole: glow, the background for icons and downloads (transparent or a colour, with a "generate" button that suggests colours that keep the rings readable), and where it moves (hero only, everywhere, nowhere). A live preview shows every change before saving. `prefers-reduced-motion` always wins.
- **Downloads:** PNG (512 / 1024 / 2048, transparent or the chosen background) and SVG, made in the browser from the same drawing code.
- **Icons follow the settings:** the favicon (`/icon`, `/favicon.ico`), the Apple touch icon, the PWA icons in the manifest and the share cards are drawn at request time from the saved logo settings (cached, refreshed on save), replacing the static files `yarn icons` writes.
- **As built (v1.4, D27):** bands at 2× by default (0.4–3.5×). Places: the hero, header, footer, admin sidebar, Museum Room and the **maintenance page**, each with its movement (still / always / on hover, 0.25–30×) and, if set, its own thickness and glow (null = the shared ones); **Apply to all places**. The header, footer and admin logos spin at 15× on hover. **Maintenance mode** (Admin → Maintenance): the whole public site, or chosen pages, behind a page with the ring turning and glowing, checked in `app/(site)/layout.tsx` so the admin and API never go down with it.

### 6.8 Entrance (D14)

- **Admin → Entrance:** Off (default, so Lighthouse and first visits stay fast until the owner turns it on), **Entrance Splash** or **Museum Room Spawn**. Also: how often (once per session, every visit to the home page, or once per device), the transition effect, and the splash's words.
- **Entrance Splash:** the animated logo, the company name and an **Enter** button (or it moves on by itself after a few seconds), then the transition into the home page.
- **Museum Room Spawn = the foyer:** a small, separate 3D lobby (`/foyer`) with one door, `horyezon.dev`. The visitor spawns facing it, walks up (or taps **Enter**), the door opens, and the transition plays into the home page. Built from the Museum Room's parts (room, door, player rig, touch controls), so it's light. Without WebGL it falls back to the splash.
- **Transition effects:** pixel squares (the page dissolves in blocks), fade, ring iris (opens from the logo), scanlines, and none. Chosen in the admin; the foyer and the splash both use them.
- **Always skippable** (a Skip button and Esc), never shown to search engines' crawlers, and the home page's content is in the HTML underneath either way.

### 6.9 Arcade 2 (D15)

All four use the Arcade's shell and its server-checked scores (sessions, seeds, verification on the server, leaderboards).

- **Guess the Logo:** ten logos from the full stack (frontend, backend, database, DevOps), four choices each, against the clock. Later rounds show less of the logo. Logos come from Simple Icons (CC0 SVG paths; the trademarks belong to their owners, credited in the game).
- **Where Does It Belong?:** logos to sort into Frontend, Backend, Database and DevOps, by dragging or tapping a logo and then a bin. Only tools that clearly belong to one bin.
- **Pick the Stack:** a brief ("a banking system", "a real-time chat for 100k users", "a marketing site"…), then a choice of stacks. Each choice scores 0–3 and explains why after. An optional written reason earns 0–3 bonus points, graded by the AI (Ask Rye's provider) against the brief; with no AI key it earns a flat bonus for a real sentence. Reasons are redacted and kept for the owner to read in Admin → Arcade scores.
- **Put It in Order:** the steps of a process, shuffled (the SDLC, the DevOps loop, a CI/CD pipeline, incident response, a pull request's life), to put in order by dragging or tapping two to swap.

### 6.10 Gear & workspace (D17)

- **`/gear`:** the hardware and setup Ryan works with, grouped (Computer, Desk & chair, Input, Audio, Software…), each with a photo, a short note on why, and a **Where I bought it** button (the shop's name, a new tab). A link marked as an affiliate link says so and gets `rel="sponsored"`.
- **About** shows a short "Gear & workspace" section linking to the page.
- **Admin → Gear:** a new resource in the registry (name, category, photo, details, shop name, shop link, affiliate, order, published), so it gets the list, form, trash and API like every other type.

### 6.11 Release Notes hub (D18)

- **On horyezon.dev:** `/work/<slug>/releases` lists every release of that product, newest first, grouped by year: version, date, category and the full note. Each case study and the ship log link to it.
- **Where notes come from:**
  - **Synced:** kalamari.arts and scriptovernovel.music (and KStudio once its panel exists) get a public endpoint listing every *published* note (drafts never leave). The cron (`/api/cron/status`, a new `releases` job) pulls them and upserts each by its id in that app.
  - **History:** the versions before each app's panel existed come from that repo's `Docs/Progress_Timeline.md`, rewritten as short notes for visitors and loaded once.
  - **Manual:** the owner can add one in the admin too.
- **The owner's word is final:** in Admin → Ship log a synced note can be edited (then marked customised, so the sync never overwrites it), hidden, or deleted (to the Trash, and the sync remembers it and doesn't bring it back).
- **In each app:** the What's New panel's header gets the Horyezon ring in its right corner, linking to that product's releases page on horyezon.dev. KStudio gets a What's New panel like the other two (navbar icon, the newest notes, admin to write them).
- **As built (v0.13, horyezon.dev's side):**
  - **Sync rules.** The rules are in `lib/releases/plan.ts`:
    - a note naming a version *takes over* that version's imported entry, so each version shows once, in the visitor-facing words;
    - a second note for the same version is added beside it;
    - a version written by hand never gets a copy.
  - **"Remembers it".** "Remembers it" is a watermark (`Project.releaseNotesSyncedAt`, the product's own clock): only notes changed since the last sync are read. A release in the Trash is skipped. One deleted for good returns only if its note changes again.
  - **The history.** The history keeps the timelines' own headings as titles (they read as plain sentences already), so nothing was rewritten by hand.
  - **The feed.** Each product serves `/api/release-notes/all`: `{ notes: [{ id, title, body, category, version, publishedAt, updatedAt }] }`, published notes only.

### 6.12 Marquee and modules from the other apps (D20)

- **Marquee:** kalamari.arts' marquee, reused: a thin scrolling strip of announcements under the header, managed in the admin (text, link, on/off, order, speed), switchable off as a feature.
- **Other modules:** the owner's other apps have more (announcements, FAQs, visitor count and milestones, social links, site search, sound effects, events…). The ones that fit a portfolio and brand site are proposed to the owner when this phase starts, and built only once picked.
- **Picked (D23):** the **PWA** (the site installs as an app, as kalamari.arts and scriptovernovel.music do) and a **Visitor Count**, both in the public footer.
- **As built (v0.15):**
  - **Admin → Marquee:** kalamari's options, trimmed to this site: text, link, colours, size, separator, 5–120 s a loop, pause under the pointer, days. The strip has a Pause button, and with reduced motion it holds still;
  - **the visitor count:** each browser once, by a cookie, and never crawlers or test tools; set by hand in Admin → Dashboard;
  - **"Install the app":** in the footer, with the iPhone steps; a network-first service worker, so pages seen before open offline;
  - each has its switch in Settings → Features.

### 6.13 Merch (D21)

- **Admin → Merch:** pick a product (T-shirt, hoodie, mug, tumbler, a laptop with a sticker, a sticker sheet, a cap, a tote), its colour and type (crew or V-neck, glossy or matte…), and place the logo from the Logo Studio on it: size, position, the mark or the icon tile, any of the logo's colours. Each mockup is drawn as SVG in code (no stock photos), so every colour can change.
- **Saved designs** keep their settings, and each can be downloaded as PNG (on a background colour or transparent) or SVG.
- **`/merch`** shows the saved designs on the site (a gallery, each with its product and colour), switchable off as a feature.
- **As built (v0.16):**
  - eight products (T-shirt, hoodie, mug, tumbler, laptop sticker, sticker sheet, cap, tote), each with two or three types;
  - the logo as the rings or the app icon, in the Logo Studio's colours or one colour, sized and nudged inside the product's print area (it can't leave it);
  - stickers get a die-cut white border, and glossy ones a sheen;
  - downloads are the preview itself, serialized: PNG 2000 px on the background or transparent, and SVG;
  - four designs ship built in.

### 6.14 Hero (D22)

- **Admin → Hero:**
  - the name, the title and the pitch (moved out of Settings → You);
  - how the name moves: **Typewriter** (deletes and retypes), **Retype** (gone at once, then typed), **Scramble**, **Fade**, **Wave**, **Glitch** or **Still**;
  - the speed per letter, how long the name stays, how long it's gone, over and over or once, the cursor (bar, block, underscore, none), and whether About's name moves too;
  - a live preview of what's on the form.
- **On the page:**
  - the name is whole on the first paint (it's the page's largest text) and for screen readers and search engines;
  - hidden letters keep their space, so nothing shifts;
  - less motion asked for = still.
- **About** shows the title and the pitch under the name, as the home page does.

### 6.5 Ship log

Releases across every product: since v0.13 the whole history from the products' timelines (386 releases), plus the notes synced from their What's New panels (§6.11). It's shown on the home page, on `/log` (the latest 100) with RSS, per project on its case study, and in full on `/work/<slug>/releases`.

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
| **6 — Ask Rye** | v0.7 | The ported Docent: provider, context, redaction, cap, saved answers, widget, admin page | It answers from site content, and falls back to saved answers without a key |
| **7 — Status & DevOps** | v0.8 | `/status`, checks and history, cron + GitHub Actions, `/api/health`, CI workflow, security headers + CSP, build info. The cron also prunes Ask Rye's kept conversations past their retention (today that happens after each typed answer, so it waits while nobody asks) | The status page is live, and CI runs on push |
| **8 — Logo Studio** | v0.9 | Two rotating rings, Admin → Logo with a live preview, PNG / SVG downloads, icons and share cards drawn from the settings (§6.7) | Changing a colour in the admin changes the favicon and the PWA icon |
| **9 — Entrance** | v0.10 | Admin → Entrance, the splash, the 3D foyer with the `horyezon.dev` door, the transition effects (§6.8) | Each mode and effect works on desktop and phone, and can be skipped |
| **10 — Arcade 2** | v0.11 | Guess the Logo, Where Does It Belong?, Pick the Stack (AI-graded reasons), Put It in Order (§6.9) | Tests prove every round has one right answer and the server rejects wrong or too-fast ones |
| **11 — Gear & workspace** | v0.12 | `/gear`, the About section, Admin → Gear (§6.10) | Items added in the admin show with their shop buttons |
| **12 — Release Notes hub** | v0.13 | `/work/<slug>/releases`, the sync job, the timeline import, admin control; in kalamari.arts, scriptovernovel.music and KStudio: the public notes endpoint and the logo link, plus KStudio's new What's New panel (§6.11) | A note published in an app appears on horyezon.dev after the next sync, and an owner's edit there survives the next sync |
| **13 — Hero** | v0.14 | Admin → Hero (the name, title and pitch; the name's animation styles, with a preview), the animated name on the home page and About, the title and pitch on About (§6.14) | Each style plays in the preview and on the home page, with no layout shift and still for reduced motion |
| **14 — Marquee & modules** | v0.15 | The Marquee (from kalamari.arts), the PWA and the Visitor Count in the footer (D23), plus any other module the owner picks (§6.12) | Each picked module works on the site and in the admin |
| **15 — Merch** | v0.16 | Admin → Merch with the SVG mockups and their options, saved designs, downloads, `/merch` (§6.13) | A logo change in the Logo Studio shows on every saved mockup |
| **16 — Polish & launch** ✓ | v1.0 | Lighthouse pass (mobile), accessibility sweep, README, `User_Training.md`, a final review, the launch steps, and the push to GitHub. Found in v0.7: the contact form and the ⌘K search use 14px text, so iOS Safari zooms in when they're tapped; they need 16px on phones, as Ask Rye's box has | Lighthouse targets met, or each exception written down |

After launch, each task the owner gives is its own version:

| Task | Version | What | Done when |
| --- | --- | --- | --- |
| **Names** ✓ | v1.1 | Ask Ryan → **Ask Rye**, Senior → **Software Full-Stack AI Engineer**, in the code, the docs and the live settings (D24) | The site and the admin say the new names, with or without the database |
| **Tools & M map** ✓ | v1.3 | The Museum Room's visitor tools from kalamari / S/N, the M map into their museums (feeds added to both), Admin → Museum Room with the minimap's preview, the footer's two links (D26, §6.1) | Every tool works on a computer and a phone, the map lands in the right room, a tool switched off leaves the room |
| **Sign-in security** ✓ | v1.10 | Admin → Security: two-factor (authenticator app, recovery codes), a personal PIN, "Try another way" with an emailed code, and the sign-in history with the place and the device (D33) | Two-factor turns on without breaking a phone already set up; 3 wrong codes offer the PIN; every sign-in is listed with where and on what |
| **Back to top** ✓ | v1.9 | kalamari.arts' back-to-top button on the public site and in the admin (D32) | It shows after a little scroll, takes you to the top, and never covers a Save bar or an open panel |
| **Add a project from Work cards** ✓ | v1.8 | + Add project, and each card's featured / shown / name / description / website / stage, in Admin → Work cards, saved on the projects (D31) | A project added there is on /work (and the home page when featured) at once; edits show the same way |
| **Work cards** ✓ | v1.7 | Each product's card can play a short clip (samples recorded for kalamari.arts and ScriptOverNovel; uploads up to a minute), or show its ring art with its own circle colours, letters and version; Admin → Work cards with the real card as a preview (D30) | The cards play on screen without costing the first paint; the art follows the admin |
| **Products' maintenance & versions** ✓ | v1.6 | Each product's own maintenance (feeds added to kalamari, S/N and KStudio) locks its door with its message and shows in the home terminal and /status; versions follow each product's newest release; Ship log drafts in `Docs/ship-log.md` (D29) | A product switched to maintenance shows here within minutes and back again; the terminal's versions match the products' releases |
| **Scene editor & Calling Card** ✓ | v1.5 | Admin → Museum Room → Scene editor (door colour, words, lock; the Calling Card's place, height and size), the Calling Card in Settings / About / the room, F links in the room (D28, §6.1) | A door edited there looks and behaves so in the room and in /museum's list; the card flips on About and on the wall, and downloads |
| **API docs on Settings** ✓ | v1.4.1 | The owner asked for "Admin/Settings/API Docs" like the other three products: it already existed (Admin → API docs, complete); added cards on Settings (Maintenance, API Docs with the live endpoint count, System) and a test that fails when a route isn't documented | Every route under `app/api/` is in the document, enforced by `yarn test` |
| **Logo & maintenance** ✓ | v1.4 | Bolder rings, hover spin like the museum ceiling, each place's own thickness and glow, Apply to all places; Admin → Maintenance (whole site or pages, message, preview) with the ring turning and glowing (D27, §6.7) | The live site shows the bolder ring with no save; a page or the whole site goes offline and back from the admin |
| **Multiplayer & landscape** ✓ | v1.2 | The Museum Room's live visitors, chat and "My character" on its own Worker, Admin → Multiplayer, reports into Messages, and landscape mode on phones (D25, §6.1) | Two browsers see each other, chat (filtered), report and remove; a phone turns the room sideways; tested locally against `wrangler dev` |

---

## 10. What the owner sets up later

Step-by-step versions of each go in the README's Setup section.

1. **GitHub repo:** `https://github.com/HORYEZON/horyezon.dev` exists (2026-12-01). Claude pushes once every phase is done (D16).
2. **Neon:** create a project, then copy the **pooled** URL into `DATABASE_URL` and the **direct** URL into `DIRECT_URL`. Then run `yarn db:push` and `yarn db:seed`. Both write to whatever `DATABASE_URL` points at, so they run against a fresh Neon database.
3. **Admin password:** run `yarn admin:password`, then set `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` and `AUTH_SECRET`.
4. **Cloudflare R2:** a bucket with a public URL, an API token, and CORS for the site's origin. That's five `R2_*` vars.
5. **Groq:** set `GROQ_API_KEY` (free tier) to turn on AI answers.
6. **Vercel:** import the repo and add every env var. `CRON_SECRET` turns on history. Point the domain.
7. **GitHub Actions secrets:** `SITE_URL` and `CRON_SECRET` for the 30-minute status checks.
8. **Museum Room multiplayer (v1.2, optional, free):** deploy `workers/horyezon-live` (`npx wrangler login`, `npx wrangler deploy`, `npx wrangler secret put SECRET_HORYEZON`), set `MUSEUM_LIVE_URL` and `MUSEUM_LIVE_SECRET` in Vercel, redeploy, and switch it on in Admin → Multiplayer.

---

## 11. Later (not in v1.0)

- Pull experience from a LinkedIn data export (CSV) instead of typing it in.
- A blog / notes section (MDX).
- Sync the ship log from GitHub releases or the projects' `Progress_Timeline.md`.
- ~~Multiplayer in the Museum Room, reusing the kalamari Worker.~~ Done in v1.2, on a Worker of its own (D25).
- Case-study screenshots captured automatically.
