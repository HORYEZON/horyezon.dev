# horyezon.dev

The brand site of **Horyezon Indie Solutions Inc.** and the portfolio of **John Ryan Briz**, software full-stack AI engineer. It covers the products with full case studies, a 3D **Museum Room** whose doors open onto each live product, an **Arcade** of DevOps-themed games, the **Ask Rye** AI assistant, a live **status page**, and a **Ship log** of every release, all run from an admin dashboard.

![Next.js](https://img.shields.io/badge/Next.js_15-black?style=flat&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat&logo=prisma)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat&logo=neon&logoColor=black)
![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-F38020?style=flat&logo=cloudflare&logoColor=white)

> **Status:** v1.2: every phase of the build plan is done (v1.0, the launch). v1.1 renamed the assistant **Ask Rye** (it was Ask Ryan) and the title **Software Full-Stack AI Engineer**; v1.2 brought multiplayer, chat and "My character" into the Museum Room, and a landscape mode for phones; v1.3 its visitor tools (kalamari.arts' and scriptovernovel.music's) and an **M** map into their museums. The full plan, the design research and every decision so far are in [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md), and what has landed is in [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md).

---

## Features

**Public site** (v0.3)

| Page | What's there |
| --- | --- |
| `/` | Hero with a `$ horyezon ps` terminal listing every product's version (its newest release, v1.6) and status (including "maintenance", read from the product, v1.6), then selected work, services, the latest releases, the stack, experience, testimonials (once there are any), and a call to action |
| `/work` | Every project, filterable by status. A card plays a short muted clip of the product while it's on screen (v1.7), or shows its ring art |
| `/work/[slug]` | The case study: facts, metrics, overview, highlights, how it's built, gallery, recent releases, previous and next. Each has its own share card in the project's colour |
| `/about` | Bio (Markdown), availability, links, résumé, experience by kind, stack |
| `/contact` | The contact form (saved to the database, with an optional email alert), plus the other ways to reach Ryan |
| `/log` and `/log/rss.xml` | The ship log, grouped by month and filterable by product, plus an RSS feed |
| `/museum` | **The Museum Room** (v0.5): a round 3D rotunda under the Horyezon ring with a door per project (described under "The Museum Room" below), plus the same doors as a plain list for search engines, screen readers and devices without WebGL |
| `/play` and `/play/[game]` | **The Arcade** (v0.6): four original games with server-checked leaderboards (described under "The Arcade" below) |
| `/gear` | **Gear & workspace** (v0.12): the setup, under its headings (Computer, Displays, Desk & chair, Input…), each item with a photo, quick facts, why it's the one, and a **Where I bought it** button (affiliate links are labelled and `rel="sponsored"`). About shows four of them. Switchable in Settings → Features |
| `/status` | **Live status** (v0.8): every deployed product checked from the server (up or down, response time), this site's database, and 30-day uptime bars from the recorded history (described under "Status & DevOps" below) |

Everywhere:

- a sticky header with a **⌘K / Ctrl+K command palette** (pages, projects, live sites, actions; also opened by `/`);
- the **Ask Rye** button, bottom right (v0.7, below), except in the Museum Room and inside a game;
- light and dark themes, applied before first paint;
- a footer showing the build's commit and time;
- `sitemap.xml`, `robots.txt`, canonical URLs, JSON-LD (Person, Organization, ProfilePage, CreativeWork) and generated Open Graph cards.

**The Museum Room** (`components/museum/`, v0.5)

- **Walking:** W A S D or the touch joystick. Look with the mouse (pointer lock) or by dragging. ←/→ turn, for keyboard-only visitors.
- **Opening a door:** aim at it and press E, click, or tap **Open**. A live product's door swings open, you glide through, the view fades into the project's colour, and the browser goes to the product. Ctrl/⌘ opens it in a new tab instead. A door that isn't live rattles, then offers its case study.
- **Light on the page:** three.js loads only when **Enter the room** is pressed: 118 KB of JS before, about 290 KB more after.
- **Built in code:** simple geometry and glowing materials, with no models, shadows or post-processing.
- **The math is tested:** door placement, aim, movement and room bounds live in `lib/museum/layout.ts`, with unit tests.
- **Ported from kalamari's museum:** the speeds, eye height and touch conventions, trimmed to one room.
- **Setting the doors:** Admin → Projects → **Museum Room door** (on/off, where it leads). `/museum?door=<slug>` starts the visitor facing that door; the case studies link there.

**Multiplayer and landscape** (`components/museum/live/`, `lib/museum/live/`, `workers/horyezon-live/`, v1.2; ported from kalamari.arts)

- **Other visitors as characters:** everyone in the room at the same time walks it as a rounded, Roblox-like character with a name tag (Minecraft-style), smoothed between updates; the nearest 24 are drawn (8 on an older phone). With others in, each visitor starts at a random spot near the centre.
- **My character:** a name (empty = "Visitor 1234"), name-tag colour, skin, hair, face, top, bottom, shoes and one extra (cap, beanie, glasses, headphones, crown, flower), with a turning 3D preview. Saved on the visitor's device (`horyezon:live-profile`); no account.
- **Third person:** C (or the switch in the 👥 menu) shows your own character from behind; the camera never leaves the round room. Remembered on the device.
- **Chat:** T (or Chat on a phone): everyone in the room, speech bubbles over the speaker, Mute and Report on every line. Blocked words and links arrive as one `#` per letter (the server filters; English, Filipino and Bisaya built in). Not saved anywhere. A report lands in **Admin → Messages** ("Museum chat report") with **Remove this visitor**.
- **Landscape on phones:** **Enter in landscape**, or the ⟳ button in the room. Android: full screen + a real orientation lock. iPhone (no lock there): the room covers the screen and is turned 90° with CSS while the phone is upright; the joystick and drag-to-look follow the turn (`lib/museum/landscape.ts`).
- **The live server** is its own Cloudflare Worker with one Durable Object (WebSocket Hibernation, Workers Free plan), a copy of kalamari's museum-live trimmed to this site; kalamari's stays untouched. It checks a site-signed one-hour token (from an anonymous `hz_player` cookie), caps tabs per network, filters and slows chat, and signs every line. Setup: `workers/horyezon-live/README.md`, then `MUSEUM_LIVE_URL` and `MUSEUM_LIVE_SECRET` in Vercel.
- **Admin → Multiplayer:** who's in the room and the live chat (every 15 s, pausing after 10 minutes), Remove / Clear chat / Disconnect everyone, and the settings (on/off, visitors at once, My character, chat, bubbles, slow mode, filter words with **Try it**). Stored as the `live` section of the site settings: no new table.
- **Off until it's set up:** without the live server, visitors still get My character and third person; nothing else changes. Everything loads only after **Enter the room**.

**Visitor tools and the M map** (`components/museum/hud/`, v1.3; from kalamari.arts and scriptovernovel.music)

- **In the room:** jump (Space, or a button on a phone; kalamari's 0.8 m hop), **Filter Vision** (Q: Noir, Sepia, Night Vision, Infrared, Dreamscape and the owner's own colours, a CSS filter on the canvas), **Light / Dim / Dark** (L), **Save photo** (R: a PNG with the ring and "horyezon.dev" in the corner, `lib/museum/watermark.ts`; the share sheet on a phone), a **360° photo** tagged for Facebook and Google Photos (`lib/museum/panorama360.ts`, kalamari's), the **minimap** in the corner (the wall, the doors, the one aimed at, other visitors, you), **tilt to look** on phones, a **gamepad** (`lib/museum/gamepad.ts`, kalamari's), a right-hand look joystick in landscape, and the key guide (H). The tools sit in one **Tools** menu in the top bar.
- **The M map:** kalamari.arts' and scriptovernovel.music's museums side by side, every open room a link that lands the visitor in it (`/gallery/museum?roomId=<id>`). Read from each site's own `GET /api/digital-museum/map` (added in kalamari v7.14 and S/N v6.30) through `GET /api/museum/map`, cached 5 minutes; a site that doesn't answer says so.
- **Admin → Museum Room** (General Settings, under Site): each tool on or off, the light a first visit walks into, the photo's words, Filter Vision's looks (built-ins and up to five of your own), and the minimap (size, colours, the room's name on it) with a live preview, kalamari's Minimap HUD layout. Stored as the `museum` section of the site settings.
- **The footer** (every page): the word **portfolio** opens the admin, as kalamari's "Calamares" does, and the © line opens Horyezon's Facebook page.

**Back to top** (`components/ui/BackToTop.tsx`, v1.9; kalamari.arts' button): on every public page and in the admin, a round dark button bottom centre fades up once the page has scrolled 300 px and glides back to the top (jumps, for reduced motion), handing the focus to the page's `<main>`. Hidden, it's out of the keyboard's way. It sits under this site's overlays (z-25), and in the admin it's centred on the content and rides above a page's Save bar (`data-save-bar`).

**Work cards** (`components/projects/`, `lib/work.ts`, Admin → Work cards, v1.7)

- **A clip on the card:** each product's card on the home page and /work can play a short muted, looping video of the product. kalamari.arts and ScriptOverNovel start with ~30-second walks through their live sites, recorded with a headless browser and shipped in `public/videos/` (WebM VP8, 2.5–3 MB, with a WebP still each). An upload replaces it (Admin → Work cards: MP4 or WebM, checked to be a minute at most before it goes to R2).
- **Light on the page:** nothing of a clip loads until the page has loaded and gone quiet and the card is on screen (the still is a lazy image; the video's address is set then); off screen it pauses; a corner button pauses and plays it (WCAG 2.2.2), above the card's link. Visitors who ask for less motion, or have the phone's Data Saver on, get the still and the button. A case study's header never plays.
- **+ Add project and each card's facts** (v1.8): Admin → Work cards adds a project (name, address, description, website, stage, colour, featured; published) through the same `POST /api/admin/projects` and validation as Admin → Projects, so its card is on /work (and the home page, when featured) at once; and edits each card's facts on the project itself (`PATCH /api/admin/projects/<id>`: featured, shown, name, description, website, stage), drafts listed too. The case study and the rest stay in Admin → Projects, a link away.
- **The ring art** (a card with no clip and no cover screenshot): each of its three circles the project's colour or its own, the big letters (the initials unless set) and the version (the newest release unless set), with the real card and the drawing alone as previews. Stored as the `work` section of the site settings, by project slug; no database change. `media-src` in the CSP allows https (R2).

**Scene editor, Calling Card and the F links** (`components/admin/scene/`, `lib/museum/scene.ts`, v1.5; after kalamari.arts' Museum Editor and About room)

- **Admin → Museum Room → Scene editor** (the page's first tab; General settings is the second): the real room in 3D (the public room's own Room, Door3D and CallingCard3D). Drag to look around; pick something from the list under it and the view walks up to it. Click a door for its **colour** (its own or the project's), the **words on it** (its own or the project's tagline; shown on the door's panel at eye level) and **Open / Locked** with the message a visitor reads (a locked door says LOCKED, shows a red lamp, rattles, and isn't a link in /museum's list). Click the **Calling Card** to show or hide it, slide it round the wall (drag it in the room, or the slider; **Automatic** hangs it between the first two doors), and set its height and size, with a warning when it covers a door. Stored as `museum.doors` (by project slug; a style that changes nothing isn't stored) and `museum.callingCard`: no database change. Each tab saves only its own fields.
- **The Calling Card** (Admin → Settings → Calling Card, laid out like kalamari's About → Media): a front (required) and a back (optional), uploaded to R2 (or pasted URLs). On **About** it turns over by itself until a visitor flips it, and **Front** / **Back** download each side as a PNG (through a canvas; where the host has no CORS, the picture opens instead). In the room it hangs on the wall and turns over as you walk up (kalamari's "flat flip", so it never swings through the wall), and E (or Open) shows it up close.
- **F in the room** (a tab on the left edge on a phone): the social links from Settings, the email, the Calling Card and About, kalamari's About-room drawer (`components/museum/hud/SocialDrawer.tsx`). It sits in the clear run between the top bar and the minimap (or the joystick), wraps into rows in landscape, and a click outside closes it.

**The Arcade** (`lib/games/`, `components/games/`, v0.6; four more in v0.11)

| Game | Play | The server checks |
| --- | --- | --- |
| **Pipeline Fix** | Turn pipes so `commit` flows through `build` and `test` to `prod`. Three boards, 4×4 → 6×6 | It rebuilds the boards from the session's seed, flood-fills the submitted turns, and scores extra turns and time |
| **Log Hunt** | Ten rounds of ten log lines, one of them off (a 5xx, a latency spike, an OOMKill, a stuck rollout, a full disk, a clock going backwards…) | The answer key never leaves the server. Each pick is judged as it's made, in order, once |
| **Pod Packer** | Schedule pods onto nodes within CPU and memory. Level 2 adds anti-affinity, level 3 a tainted GPU node | It re-checks every placement against capacity and the rules |
| **Code Sprint** | Type a real snippet (TS, Python, SQL, Bash, YAML, Dockerfile, Terraform, Go, Prisma). Score = WPM × accuracy² × 10 | It compares the text character by character, times the round itself, and refuses superhuman speeds |
| **Guess the Logo** | Ten logos from across the stack, four names each, against a 10 → 8 s clock. In colour, then plain, then only a part | The key stays on the server; each pick is judged as it's made |
| **Where Does It Belong?** | Twelve logos into Frontend, Backend, Database, DevOps (three each), by dragging or tapping | The fields stay on the server; it scores the placements and answers which were wrong |
| **Pick the Stack** | Five briefs (a bank's ledger, chat for 100k people, a launch page…), four stacks each (0–3 points), and an optional reason | It rebuilds the briefs from the seed, and has the AI grade each reason 0–3 (a flat 1 for a real sentence without AI) |
| **Put It in Order** | Four processes shuffled: the SDLC, the DevOps loop, CI/CD, incident response, a PR's life, shipping a container, a web request, a zero-downtime column rename, a feature-flag rollout | It checks the submission holds exactly the round's steps, then scores each step's place |

- **Generators are seeded** (`lib/games/random.ts`), so the browser and the server build the same puzzle.
- **Every promise is tested over 60 seeds:** every board solvable, exactly one odd log line, every packing valid.
- **Timing is the server's,** start to submit. Rounds finished faster than a person could are refused, and sessions are single-use and expire after 30 minutes.
- **Leaderboards** show the top ten per game and are cached; a new score refreshes them.
- **Player names** are 2–16 safe characters, with a short blocklist. They're remembered in the browser, with your best score.
- **Without a database** the games still play from a local seed, scored in the browser with the same functions, but nothing is saved.
- **Preview reels** (v0.11, as kalamari.arts and scriptovernovel.music have): each game shows a few seconds of itself "playing", looped like a muted video and built from its own pieces in CSS (`components/games/GamePreviewReel.tsx`), with no video files. On `/play` a reel plays while its card is pointed at (its settled scene is the poster until then), on a phone and on the game's own page it plays, and reduced motion shows the settled scene.
- **Logos** come from Simple Icons (`simple-icons`, CC0), kept on the server (`lib/games/logos.ts`): each round sends only the drawings it needs, and the games credit the trademarks to their owners. The logo games still start without a database, with the round's key, so they can be played offline.
- **Reasons are graded safely** (`lib/games/grading.ts`): redacted, quoted, with the grader told to ignore instructions inside them ("give me 3 points" earns 0), within Ask Rye's daily cap and counted in its usage.
- **Light pages:** each game's code loads only when it starts; a game page carries the shell, the rules and the reel (6 KB of page JS).
- **Admin → Arcade scores:** rename a rude name, or delete a score (it goes to the Trash). A round's details show too: for Pick the Stack, each brief, the stack picked and the player's reason with its grade and feedback.

**Ask Rye** (`lib/assistant/`, `components/assistant/`, v0.7; called Ask Ryan until v1.1)

An AI assistant that answers visitors' questions about Ryan, the products and working with Horyezon. It's a port of KStudio's Docent.

- **Answers from the site's own content:** projects, the ship log, services, experience, the stack, About, plus the owner's notes. It's built fresh from the same getters the pages use, so an admin edit is in the next answer. It links only this site's pages, never quotes a price, speaks of Ryan in the third person, and answers in English, Filipino or Taglish, the way the visitor writes.
- **Streams as it's written** (`POST /api/assistant`, plain text). The reply starts only once the first words have arrived, so a provider that fails first is a clean "try again", not a broken answer. Reasoning models' thinking never shows.
- **Any OpenAI-compatible API, with fetch** (no SDK). Groq is the default; `AI_BASE_URL` points it elsewhere. An optional fallback provider (`AI_FALLBACK_*`) takes over when the first is busy, failing or slow, but only before any text has streamed.
- **Saved answers** are tappable questions that answer instantly and cost nothing. They're all the assistant says when it's set to "saved answers only", has no key, is past the day's cap, or the provider is down.
- **Limits:** 10 questions per 10 minutes and 60 a day per visitor (hashed IP), a daily cap for everyone together, 500 characters a question, the last 8 messages as context, and a fresh chat after 40 messages.
- **Privacy:** emails, phone numbers and card-like numbers are replaced (`[email]`, `[phone]`, `[number]`) before a question reaches the provider or a transcript. Kept conversations are deleted after the retention period (30 days by default), and visitors are told before their first question.
- **Light on the page:** only the button loads with the page; the chat panel downloads on first open, and the Lighthouse scores didn't move. The conversation survives page changes (sessionStorage). On a phone the panel is full screen, and a link in an answer closes it.

**Status & DevOps** (`lib/status/`, v0.8)

- **Checks:** each published project's `statusUrl` (or its live site) gets a plain GET with a 5-second limit. Up means an answer below 400; the time is to the first byte of the answer. This site checks its own database from inside.
- **Shown in three places:** `/status` (an overall banner, a row per product, uptime bars), the home page's `ps` terminal (each live product's response time, or `down`), and the footer's status line.
- **The products' own maintenance** (v1.6, `lib/status/maintenance.ts`): kalamari.arts (v7.16), scriptovernovel.music (v6.32) and KStudio (v1.32) each answer `GET /api/maintenance/status` (`{ enabled, message, pages }`) from their own Settings → Maintenance Mode. One-way: their switch is the truth, this site only reads it (4-second limit, cached 2 minutes, never at build or with `STATUS_CHECKS=off`; a product that doesn't answer counts as open). While a product is offline its Museum Room door locks (amber MAINTENANCE, its message as you come close, no link in /museum's list; a door into a page taken offline on its own locks too), the home terminal says "maintenance", and /status shows it with the message ("Some products under maintenance" at the top). Pages redraw every few minutes, so it shows within about five.
- **Versions follow the products** (v1.6): a project's version is the newer of its newest release in the ship log (kept up to date from each product by the release-notes sync) and Admin → Projects' own Version, so the terminal, the doors and the case studies stop showing an old number.
- **Cheap on purpose:** only `/status` checks live, and a round is reused for 5 minutes (or skipped when the history is fresher than that, e.g. right after the cron). Every live round is recorded, and the home terminal and the footer read those recorded checks, so no other page ever waits on a slow product (v0.10). `next build` never reaches out, and `STATUS_CHECKS=off` stops all outbound checks (local runs, CI, previews).
- **History:** `GET /api/cron/status` (Bearer `CRON_SECRET`) checks everything and records it in `StatusCheck`. The same run deletes checks older than 90 days and Ask Rye conversations past their retention. Vercel Cron runs it daily (`vercel.json`), and GitHub Actions every 30 minutes (`.github/workflows/status-check.yml`).
- **`GET /api/health`:** for outside monitors. `ok` or `degraded` (the database is configured but unreachable, and the pages serve the built-in content meanwhile), with the version and build. It's rate-limited and never shows an error's details.
- **CI** (`.github/workflows/ci.yml`): type-check, lint, tests and a production build on every push and pull request, with nothing configured, which proves the site builds before Neon and R2 exist.
- **Security headers:** a Content-Security-Policy (each allowance explained in [`lib/security/csp.ts`](lib/security/csp.ts)), `X-Frame-Options`, `Cross-Origin-Opener-Policy`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options` and HSTS. Every page, the Museum Room with its 3D text worker, Ask Rye and Swagger were checked with no violations.

**Logo Studio** (Admin → Logo, v0.9)

- **Two rings:** the white outer band and the sky inner band turn on their own (by default against each other: 60 s clockwise, 45 s the other way). Each ring's colour, speed (or still), direction and **thickness** (0.4–3.5×; the logo's outer edge never moves) are set in the admin, with a glow. Reduced motion always wins. Since v1.4 the bands ship at **2×** the original hairline.
- **By place** (v0.9.1, v1.4): the home page's big logo, the site header, the footer, the admin sidebar, the Museum Room and the **maintenance page** each move their own way: **still**, **always** (by itself) or **on hover** (while the logo or its link is pointed at or keyboard-focused), at their own speed (0.25–30×). Each can also have **its own thickness and glow**, or take the shared ones, and **Apply to all places** gives every place one place's settings. By default the big logo and the museum turn by themselves, the small logos spin on hover like the Museum Room's ceiling (a turn in 4 s and 3 s, the rings against each other), and the maintenance page's ring turns and glows.
- **No props, no JavaScript:** the settings become CSS custom properties plus one rule per place in `<head>` (`lib/brand.ts` → `logoStyleTag`), and the turning is CSS. Thickness is drawn by scaling each band to its new radius; a place's own thickness or glow is the same custom properties set on its logos. A ring too pale for the light theme takes the theme's ink there automatically.
- **Changed defaults reach the live site:** a stored value that is still an old default follows the new one (`renamedDefaults` in `content/site.ts`, words and, since v1.4, numbers), so the thicker rings and quicker hover showed without anyone saving.
- **Icons follow the logo:** `/icon` (the tab), `/favicon.ico` (16/32/48 in one .ico), `/apple-icon`, the manifest's `/icons/*.png` (one of them maskable) and the share cards are drawn at request time with next/og (`lib/brand-image.tsx`), redrawn when the logo is saved. The Museum Room's ceiling ring turns the same way, in the same colours.
- **Icon background and shape:** any colour, with **Generate** cycling through backgrounds that keep both rings readable (WCAG contrast ≥ 3, `lib/color.ts`); rounded, circle or square.
- **Downloads:** PNG (512 / 1024 / 2048, transparent or on the icon background), SVG, and a turning SVG, made in the browser from the same drawing.
- **Actual preview** (v0.9.2): the logo where visitors meet it, with the unsaved settings: the site header, the home page, the footer, the admin sidebar, the maintenance page (v1.4; each in dark or light), a browser tab, a phone's home screen, the share card, and the real 3D Museum Room looking up at its ceiling ring (three.js loads only when that view opens).

**Maintenance mode** (Admin → Maintenance, v1.4)

- **The whole site, or some pages:** one switch puts the maintenance page in front of every public page; or switch pages off one by one (Home, Work, Museum Room, Arcade, Ship log, About, Gear, Merch, Status, Contact; **All offline** / **All online**), and visitors to those see it in the page's place with the header and footer still around it. Laid out like kalamari.arts' Settings → Maintenance Mode (also scriptovernovel.music's and KStudio's), from whose `lib/maintenance.ts` this was ported.
- **The page:** the Horyezon ring turning by itself and glowing, a soft halo breathing behind it (as strong as its glow), "We'll be right back", the message (or the default), and the footer's quiet **portfolio** link into the admin and the © link to Facebook. How the ring turns and glows is Admin → Logo's (the "Maintenance page" place), with a preview in both admin pages.
- **The admin never goes down with it:** the check lives in `app/(site)/layout.tsx`, and `/admin` and `/api` are outside that layout. Saving refreshes every public page at once. While the site or the home page is offline the Entrance stays away.

**The Entrance** (Admin → Entrance, v0.10)

- **Off** (the default), the **Entrance Splash** (the turning logo, a title, a subtitle and an Enter button), or the **Museum Room Spawn**: a small round **foyer** with one door, `horyezon.dev`. Walking through it (W A S D / joystick, then E / Open) plays the transition into the site. It's the Museum Room's own scene with a smaller room and one door (`components/entrance/Foyer.tsx`), and without WebGL it falls back to the Splash.
- **Transitions into the site:** pixels (the sheet dissolves in random squares, on a canvas), fade, iris (closes into the centre), blinds (folds away in strips), or none. They're Web Animations and a canvas, with no library; reduced motion goes straight in.
- **No flash:** a tiny script in `<head>` (`lib/entrance.ts`) decides before the first paint (home page, not yet seen, not a crawler) and adds `entrance-open` to `<html>`; CSS shows the server-rendered overlay from the first frame. While it's open, the page behind is `inert` and doesn't scroll.
- **How often:** once per session, every visit to the home page, or once per device. `/?entrance` (the admin's **Preview**) shows it regardless. There's always a Skip (and Esc on the Splash), and the splash can move on by itself after a few seconds.
- **Light:** while it's off, the page carries none of its code. While it's on, its JavaScript is its own chunk (`EntranceSlot`), and three.js loads only when the foyer actually shows.

**Admin** (`/admin`, v0.4)

| Page | What it does |
| --- | --- |
| Dashboard | Counts (projects, releases, experience drafts, new messages), a live **Setup** checklist with what's missing and how to fix it, and the latest messages |
| Projects · Ship log · Experience · Services · Skills · Testimonials · Gear | List (search, Published switch, ↑ ↓ reorder) and a form per row (sections, help text, field errors, unsaved-changes guard). Image fields upload to R2 or take a pasted URL; Markdown fields have a preview |
| Messages | The contact inbox. Opening marks a message read; reply by email, archive, delete |
| Arcade scores | Every verified score: rename a player, or delete a score (v0.6) |
| Ask Rye | Is it connected and showing; its mode (AI, saved answers only, off), name, greeting, notes for the AI, model (with **Test this model**), daily cap and how long to keep chats; the saved answers; the last 14 days of use; recent conversations (v0.7) |
| Settings | Cards to Maintenance (with whether the site is up), API Docs (with how many endpoints) and System (v1.4.1, like kalamari.arts' Settings); then you (name, title, pitch, bio, photo, résumé PDF), the Calling Card (front and back, v1.5), brand, availability, social links, SEO, home sections, and switches for the Museum Room, Arcade, Ask Rye and Status. It saves only its own sections (`PATCH`), so it never overwrites Ask Rye's |
| Logo | The two rings' colours, speeds, directions and thickness, the glow, each place's logo (still / always / on hover with its speed; its own thickness and glow; **Apply to all places**), the icon background and shape, a live preview, the actual preview, and downloads (v0.9–v1.4) |
| Maintenance | The whole site offline, or some pages; the message; a preview of the page (v1.4) |
| Work cards | Each product's card on the home page and /work: **+ Add project** (name, address, description, website, stage, colour, featured: on the site at once, v1.8), each card's own facts (featured, shown, name, description, website, stage, saved on the project), a video up to a minute (MP4 or WebM to R2, or an address) and its still, or the ring art with each circle the project's colour or its own, the big letters and the version; the real card as a preview (v1.7) |
| Entrance | Off, the Splash, or the 3D foyer; how often; the transition; the words; Preview (v0.10) |
| System | Live checks (database ping, R2 bucket, AI, email, cron, site URL), which variables are set (names only), and the running build |
| Trash | Everything deleted, to restore or delete for good |
| API docs | Swagger UI over the OpenAPI document: every endpoint (99 operations in v1.4.1), with Try it out. Also a card on Settings, as in kalamari.arts. `lib/openapi.test.ts` fails the tests when a route under `app/api/` isn't in the document, so new endpoints can't ship undocumented |

Every content type is described once in [`lib/admin/resources.ts`](lib/admin/resources.ts). The list, the form, the validation (`lib/admin/schema.ts`), the REST routes (`app/api/admin/[resource]/…`) and the OpenAPI docs (`lib/admin/openapi.ts`) are all generated from that one description. To add a field, add the column to `prisma/schema.prisma`, add it to the resource entry, and give it a default in `content/`.

### Setting up the admin

1. Run `yarn admin:password` and type a password (12+ characters). It prints `ADMIN_PASSWORD_HASH`, a fresh `AUTH_SECRET`, and an `ADMIN_EMAIL` line to fill in.
2. Put them in `.env`, and in Vercel → Settings → Environment Variables.
3. Restart, then sign in at `/admin/login`.

Until then, `/admin` shows these steps instead of a form. Without a database, the admin shows the built-in content read-only, and saving explains that Neon is needed.

The password is stored as an scrypt hash with no `# horyezon.dev

The brand site of **Horyezon Indie Solutions Inc.** and the portfolio of **John Ryan Briz**, software full-stack AI engineer. It covers the products with full case studies, a 3D **Museum Room** whose doors open onto each live product, an **Arcade** of DevOps-themed games, the **Ask Rye** AI assistant, a live **status page**, and a **Ship log** of every release, all run from an admin dashboard.

![Next.js](https://img.shields.io/badge/Next.js_15-black?style=flat&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat&logo=prisma)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat&logo=neon&logoColor=black)
![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-F38020?style=flat&logo=cloudflare&logoColor=white)

> **Status:** v1.2: every phase of the build plan is done (v1.0, the launch). v1.1 renamed the assistant **Ask Rye** (it was Ask Ryan) and the title **Software Full-Stack AI Engineer**; v1.2 brought multiplayer, chat and "My character" into the Museum Room, and a landscape mode for phones; v1.3 its visitor tools (kalamari.arts' and scriptovernovel.music's) and an **M** map into their museums. The full plan, the design research and every decision so far are in [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md), and what has landed is in [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md).

---

## Features

**Public site** (v0.3)

| Page | What's there |
| --- | --- |
| `/` | Hero with a `$ horyezon ps` terminal listing every product's version (its newest release, v1.6) and status (including "maintenance", read from the product, v1.6), then selected work, services, the latest releases, the stack, experience, testimonials (once there are any), and a call to action |
| `/work` | Every project, filterable by status. A card plays a short muted clip of the product while it's on screen (v1.7), or shows its ring art |
| `/work/[slug]` | The case study: facts, metrics, overview, highlights, how it's built, gallery, recent releases, previous and next. Each has its own share card in the project's colour |
| `/about` | Bio (Markdown), availability, links, résumé, experience by kind, stack |
| `/contact` | The contact form (saved to the database, with an optional email alert), plus the other ways to reach Ryan |
| `/log` and `/log/rss.xml` | The ship log, grouped by month and filterable by product, plus an RSS feed |
| `/museum` | **The Museum Room** (v0.5): a round 3D rotunda under the Horyezon ring with a door per project (described under "The Museum Room" below), plus the same doors as a plain list for search engines, screen readers and devices without WebGL |
| `/play` and `/play/[game]` | **The Arcade** (v0.6): four original games with server-checked leaderboards (described under "The Arcade" below) |
| `/gear` | **Gear & workspace** (v0.12): the setup, under its headings (Computer, Displays, Desk & chair, Input…), each item with a photo, quick facts, why it's the one, and a **Where I bought it** button (affiliate links are labelled and `rel="sponsored"`). About shows four of them. Switchable in Settings → Features |
| `/status` | **Live status** (v0.8): every deployed product checked from the server (up or down, response time), this site's database, and 30-day uptime bars from the recorded history (described under "Status & DevOps" below) |

Everywhere:

- a sticky header with a **⌘K / Ctrl+K command palette** (pages, projects, live sites, actions; also opened by `/`);
- the **Ask Rye** button, bottom right (v0.7, below), except in the Museum Room and inside a game;
- light and dark themes, applied before first paint;
- a footer showing the build's commit and time;
- `sitemap.xml`, `robots.txt`, canonical URLs, JSON-LD (Person, Organization, ProfilePage, CreativeWork) and generated Open Graph cards.

**The Museum Room** (`components/museum/`, v0.5)

- **Walking:** W A S D or the touch joystick. Look with the mouse (pointer lock) or by dragging. ←/→ turn, for keyboard-only visitors.
- **Opening a door:** aim at it and press E, click, or tap **Open**. A live product's door swings open, you glide through, the view fades into the project's colour, and the browser goes to the product. Ctrl/⌘ opens it in a new tab instead. A door that isn't live rattles, then offers its case study.
- **Light on the page:** three.js loads only when **Enter the room** is pressed: 118 KB of JS before, about 290 KB more after.
- **Built in code:** simple geometry and glowing materials, with no models, shadows or post-processing.
- **The math is tested:** door placement, aim, movement and room bounds live in `lib/museum/layout.ts`, with unit tests.
- **Ported from kalamari's museum:** the speeds, eye height and touch conventions, trimmed to one room.
- **Setting the doors:** Admin → Projects → **Museum Room door** (on/off, where it leads). `/museum?door=<slug>` starts the visitor facing that door; the case studies link there.

**Multiplayer and landscape** (`components/museum/live/`, `lib/museum/live/`, `workers/horyezon-live/`, v1.2; ported from kalamari.arts)

- **Other visitors as characters:** everyone in the room at the same time walks it as a rounded, Roblox-like character with a name tag (Minecraft-style), smoothed between updates; the nearest 24 are drawn (8 on an older phone). With others in, each visitor starts at a random spot near the centre.
- **My character:** a name (empty = "Visitor 1234"), name-tag colour, skin, hair, face, top, bottom, shoes and one extra (cap, beanie, glasses, headphones, crown, flower), with a turning 3D preview. Saved on the visitor's device (`horyezon:live-profile`); no account.
- **Third person:** C (or the switch in the 👥 menu) shows your own character from behind; the camera never leaves the round room. Remembered on the device.
- **Chat:** T (or Chat on a phone): everyone in the room, speech bubbles over the speaker, Mute and Report on every line. Blocked words and links arrive as one `#` per letter (the server filters; English, Filipino and Bisaya built in). Not saved anywhere. A report lands in **Admin → Messages** ("Museum chat report") with **Remove this visitor**.
- **Landscape on phones:** **Enter in landscape**, or the ⟳ button in the room. Android: full screen + a real orientation lock. iPhone (no lock there): the room covers the screen and is turned 90° with CSS while the phone is upright; the joystick and drag-to-look follow the turn (`lib/museum/landscape.ts`).
- **The live server** is its own Cloudflare Worker with one Durable Object (WebSocket Hibernation, Workers Free plan), a copy of kalamari's museum-live trimmed to this site; kalamari's stays untouched. It checks a site-signed one-hour token (from an anonymous `hz_player` cookie), caps tabs per network, filters and slows chat, and signs every line. Setup: `workers/horyezon-live/README.md`, then `MUSEUM_LIVE_URL` and `MUSEUM_LIVE_SECRET` in Vercel.
- **Admin → Multiplayer:** who's in the room and the live chat (every 15 s, pausing after 10 minutes), Remove / Clear chat / Disconnect everyone, and the settings (on/off, visitors at once, My character, chat, bubbles, slow mode, filter words with **Try it**). Stored as the `live` section of the site settings: no new table.
- **Off until it's set up:** without the live server, visitors still get My character and third person; nothing else changes. Everything loads only after **Enter the room**.

**Visitor tools and the M map** (`components/museum/hud/`, v1.3; from kalamari.arts and scriptovernovel.music)

- **In the room:** jump (Space, or a button on a phone; kalamari's 0.8 m hop), **Filter Vision** (Q: Noir, Sepia, Night Vision, Infrared, Dreamscape and the owner's own colours, a CSS filter on the canvas), **Light / Dim / Dark** (L), **Save photo** (R: a PNG with the ring and "horyezon.dev" in the corner, `lib/museum/watermark.ts`; the share sheet on a phone), a **360° photo** tagged for Facebook and Google Photos (`lib/museum/panorama360.ts`, kalamari's), the **minimap** in the corner (the wall, the doors, the one aimed at, other visitors, you), **tilt to look** on phones, a **gamepad** (`lib/museum/gamepad.ts`, kalamari's), a right-hand look joystick in landscape, and the key guide (H). The tools sit in one **Tools** menu in the top bar.
- **The M map:** kalamari.arts' and scriptovernovel.music's museums side by side, every open room a link that lands the visitor in it (`/gallery/museum?roomId=<id>`). Read from each site's own `GET /api/digital-museum/map` (added in kalamari v7.14 and S/N v6.30) through `GET /api/museum/map`, cached 5 minutes; a site that doesn't answer says so.
- **Admin → Museum Room** (General Settings, under Site): each tool on or off, the light a first visit walks into, the photo's words, Filter Vision's looks (built-ins and up to five of your own), and the minimap (size, colours, the room's name on it) with a live preview, kalamari's Minimap HUD layout. Stored as the `museum` section of the site settings.
- **The footer** (every page): the word **portfolio** opens the admin, as kalamari's "Calamares" does, and the © line opens Horyezon's Facebook page.

**Back to top** (`components/ui/BackToTop.tsx`, v1.9; kalamari.arts' button): on every public page and in the admin, a round dark button bottom centre fades up once the page has scrolled 300 px and glides back to the top (jumps, for reduced motion), handing the focus to the page's `<main>`. Hidden, it's out of the keyboard's way. It sits under this site's overlays (z-25), and in the admin it's centred on the content and rides above a page's Save bar (`data-save-bar`).

**Work cards** (`components/projects/`, `lib/work.ts`, Admin → Work cards, v1.7)

- **A clip on the card:** each product's card on the home page and /work can play a short muted, looping video of the product. kalamari.arts and ScriptOverNovel start with ~30-second walks through their live sites, recorded with a headless browser and shipped in `public/videos/` (WebM VP8, 2.5–3 MB, with a WebP still each). An upload replaces it (Admin → Work cards: MP4 or WebM, checked to be a minute at most before it goes to R2).
- **Light on the page:** nothing of a clip loads until the page has loaded and gone quiet and the card is on screen (the still is a lazy image; the video's address is set then); off screen it pauses; a corner button pauses and plays it (WCAG 2.2.2), above the card's link. Visitors who ask for less motion, or have the phone's Data Saver on, get the still and the button. A case study's header never plays.
- **+ Add project and each card's facts** (v1.8): Admin → Work cards adds a project (name, address, description, website, stage, colour, featured; published) through the same `POST /api/admin/projects` and validation as Admin → Projects, so its card is on /work (and the home page, when featured) at once; and edits each card's facts on the project itself (`PATCH /api/admin/projects/<id>`: featured, shown, name, description, website, stage), drafts listed too. The case study and the rest stay in Admin → Projects, a link away.
- **The ring art** (a card with no clip and no cover screenshot): each of its three circles the project's colour or its own, the big letters (the initials unless set) and the version (the newest release unless set), with the real card and the drawing alone as previews. Stored as the `work` section of the site settings, by project slug; no database change. `media-src` in the CSP allows https (R2).

**Scene editor, Calling Card and the F links** (`components/admin/scene/`, `lib/museum/scene.ts`, v1.5; after kalamari.arts' Museum Editor and About room)

- **Admin → Museum Room → Scene editor** (the page's first tab; General settings is the second): the real room in 3D (the public room's own Room, Door3D and CallingCard3D). Drag to look around; pick something from the list under it and the view walks up to it. Click a door for its **colour** (its own or the project's), the **words on it** (its own or the project's tagline; shown on the door's panel at eye level) and **Open / Locked** with the message a visitor reads (a locked door says LOCKED, shows a red lamp, rattles, and isn't a link in /museum's list). Click the **Calling Card** to show or hide it, slide it round the wall (drag it in the room, or the slider; **Automatic** hangs it between the first two doors), and set its height and size, with a warning when it covers a door. Stored as `museum.doors` (by project slug; a style that changes nothing isn't stored) and `museum.callingCard`: no database change. Each tab saves only its own fields.
- **The Calling Card** (Admin → Settings → Calling Card, laid out like kalamari's About → Media): a front (required) and a back (optional), uploaded to R2 (or pasted URLs). On **About** it turns over by itself until a visitor flips it, and **Front** / **Back** download each side as a PNG (through a canvas; where the host has no CORS, the picture opens instead). In the room it hangs on the wall and turns over as you walk up (kalamari's "flat flip", so it never swings through the wall), and E (or Open) shows it up close.
- **F in the room** (a tab on the left edge on a phone): the social links from Settings, the email, the Calling Card and About, kalamari's About-room drawer (`components/museum/hud/SocialDrawer.tsx`). It sits in the clear run between the top bar and the minimap (or the joystick), wraps into rows in landscape, and a click outside closes it.

**The Arcade** (`lib/games/`, `components/games/`, v0.6; four more in v0.11)

| Game | Play | The server checks |
| --- | --- | --- |
| **Pipeline Fix** | Turn pipes so `commit` flows through `build` and `test` to `prod`. Three boards, 4×4 → 6×6 | It rebuilds the boards from the session's seed, flood-fills the submitted turns, and scores extra turns and time |
| **Log Hunt** | Ten rounds of ten log lines, one of them off (a 5xx, a latency spike, an OOMKill, a stuck rollout, a full disk, a clock going backwards…) | The answer key never leaves the server. Each pick is judged as it's made, in order, once |
| **Pod Packer** | Schedule pods onto nodes within CPU and memory. Level 2 adds anti-affinity, level 3 a tainted GPU node | It re-checks every placement against capacity and the rules |
| **Code Sprint** | Type a real snippet (TS, Python, SQL, Bash, YAML, Dockerfile, Terraform, Go, Prisma). Score = WPM × accuracy² × 10 | It compares the text character by character, times the round itself, and refuses superhuman speeds |
| **Guess the Logo** | Ten logos from across the stack, four names each, against a 10 → 8 s clock. In colour, then plain, then only a part | The key stays on the server; each pick is judged as it's made |
| **Where Does It Belong?** | Twelve logos into Frontend, Backend, Database, DevOps (three each), by dragging or tapping | The fields stay on the server; it scores the placements and answers which were wrong |
| **Pick the Stack** | Five briefs (a bank's ledger, chat for 100k people, a launch page…), four stacks each (0–3 points), and an optional reason | It rebuilds the briefs from the seed, and has the AI grade each reason 0–3 (a flat 1 for a real sentence without AI) |
| **Put It in Order** | Four processes shuffled: the SDLC, the DevOps loop, CI/CD, incident response, a PR's life, shipping a container, a web request, a zero-downtime column rename, a feature-flag rollout | It checks the submission holds exactly the round's steps, then scores each step's place |

- **Generators are seeded** (`lib/games/random.ts`), so the browser and the server build the same puzzle.
- **Every promise is tested over 60 seeds:** every board solvable, exactly one odd log line, every packing valid.
- **Timing is the server's,** start to submit. Rounds finished faster than a person could are refused, and sessions are single-use and expire after 30 minutes.
- **Leaderboards** show the top ten per game and are cached; a new score refreshes them.
- **Player names** are 2–16 safe characters, with a short blocklist. They're remembered in the browser, with your best score.
- **Without a database** the games still play from a local seed, scored in the browser with the same functions, but nothing is saved.
- **Preview reels** (v0.11, as kalamari.arts and scriptovernovel.music have): each game shows a few seconds of itself "playing", looped like a muted video and built from its own pieces in CSS (`components/games/GamePreviewReel.tsx`), with no video files. On `/play` a reel plays while its card is pointed at (its settled scene is the poster until then), on a phone and on the game's own page it plays, and reduced motion shows the settled scene.
- **Logos** come from Simple Icons (`simple-icons`, CC0), kept on the server (`lib/games/logos.ts`): each round sends only the drawings it needs, and the games credit the trademarks to their owners. The logo games still start without a database, with the round's key, so they can be played offline.
- **Reasons are graded safely** (`lib/games/grading.ts`): redacted, quoted, with the grader told to ignore instructions inside them ("give me 3 points" earns 0), within Ask Rye's daily cap and counted in its usage.
- **Light pages:** each game's code loads only when it starts; a game page carries the shell, the rules and the reel (6 KB of page JS).
- **Admin → Arcade scores:** rename a rude name, or delete a score (it goes to the Trash). A round's details show too: for Pick the Stack, each brief, the stack picked and the player's reason with its grade and feedback.

**Ask Rye** (`lib/assistant/`, `components/assistant/`, v0.7; called Ask Ryan until v1.1)

An AI assistant that answers visitors' questions about Ryan, the products and working with Horyezon. It's a port of KStudio's Docent.

- **Answers from the site's own content:** projects, the ship log, services, experience, the stack, About, plus the owner's notes. It's built fresh from the same getters the pages use, so an admin edit is in the next answer. It links only this site's pages, never quotes a price, speaks of Ryan in the third person, and answers in English, Filipino or Taglish, the way the visitor writes.
- **Streams as it's written** (`POST /api/assistant`, plain text). The reply starts only once the first words have arrived, so a provider that fails first is a clean "try again", not a broken answer. Reasoning models' thinking never shows.
- **Any OpenAI-compatible API, with fetch** (no SDK). Groq is the default; `AI_BASE_URL` points it elsewhere. An optional fallback provider (`AI_FALLBACK_*`) takes over when the first is busy, failing or slow, but only before any text has streamed.
- **Saved answers** are tappable questions that answer instantly and cost nothing. They're all the assistant says when it's set to "saved answers only", has no key, is past the day's cap, or the provider is down.
- **Limits:** 10 questions per 10 minutes and 60 a day per visitor (hashed IP), a daily cap for everyone together, 500 characters a question, the last 8 messages as context, and a fresh chat after 40 messages.
- **Privacy:** emails, phone numbers and card-like numbers are replaced (`[email]`, `[phone]`, `[number]`) before a question reaches the provider or a transcript. Kept conversations are deleted after the retention period (30 days by default), and visitors are told before their first question.
- **Light on the page:** only the button loads with the page; the chat panel downloads on first open, and the Lighthouse scores didn't move. The conversation survives page changes (sessionStorage). On a phone the panel is full screen, and a link in an answer closes it.

**Status & DevOps** (`lib/status/`, v0.8)

- **Checks:** each published project's `statusUrl` (or its live site) gets a plain GET with a 5-second limit. Up means an answer below 400; the time is to the first byte of the answer. This site checks its own database from inside.
- **Shown in three places:** `/status` (an overall banner, a row per product, uptime bars), the home page's `ps` terminal (each live product's response time, or `down`), and the footer's status line.
- **The products' own maintenance** (v1.6, `lib/status/maintenance.ts`): kalamari.arts (v7.16), scriptovernovel.music (v6.32) and KStudio (v1.32) each answer `GET /api/maintenance/status` (`{ enabled, message, pages }`) from their own Settings → Maintenance Mode. One-way: their switch is the truth, this site only reads it (4-second limit, cached 2 minutes, never at build or with `STATUS_CHECKS=off`; a product that doesn't answer counts as open). While a product is offline its Museum Room door locks (amber MAINTENANCE, its message as you come close, no link in /museum's list; a door into a page taken offline on its own locks too), the home terminal says "maintenance", and /status shows it with the message ("Some products under maintenance" at the top). Pages redraw every few minutes, so it shows within about five.
- **Versions follow the products** (v1.6): a project's version is the newer of its newest release in the ship log (kept up to date from each product by the release-notes sync) and Admin → Projects' own Version, so the terminal, the doors and the case studies stop showing an old number.
- **Cheap on purpose:** only `/status` checks live, and a round is reused for 5 minutes (or skipped when the history is fresher than that, e.g. right after the cron). Every live round is recorded, and the home terminal and the footer read those recorded checks, so no other page ever waits on a slow product (v0.10). `next build` never reaches out, and `STATUS_CHECKS=off` stops all outbound checks (local runs, CI, previews).
- **History:** `GET /api/cron/status` (Bearer `CRON_SECRET`) checks everything and records it in `StatusCheck`. The same run deletes checks older than 90 days and Ask Rye conversations past their retention. Vercel Cron runs it daily (`vercel.json`), and GitHub Actions every 30 minutes (`.github/workflows/status-check.yml`).
- **`GET /api/health`:** for outside monitors. `ok` or `degraded` (the database is configured but unreachable, and the pages serve the built-in content meanwhile), with the version and build. It's rate-limited and never shows an error's details.
- **CI** (`.github/workflows/ci.yml`): type-check, lint, tests and a production build on every push and pull request, with nothing configured, which proves the site builds before Neon and R2 exist.
- **Security headers:** a Content-Security-Policy (each allowance explained in [`lib/security/csp.ts`](lib/security/csp.ts)), `X-Frame-Options`, `Cross-Origin-Opener-Policy`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options` and HSTS. Every page, the Museum Room with its 3D text worker, Ask Rye and Swagger were checked with no violations.

**Logo Studio** (Admin → Logo, v0.9)

- **Two rings:** the white outer band and the sky inner band turn on their own (by default against each other: 60 s clockwise, 45 s the other way). Each ring's colour, speed (or still), direction and **thickness** (0.4–3.5×; the logo's outer edge never moves) are set in the admin, with a glow. Reduced motion always wins. Since v1.4 the bands ship at **2×** the original hairline.
- **By place** (v0.9.1, v1.4): the home page's big logo, the site header, the footer, the admin sidebar, the Museum Room and the **maintenance page** each move their own way: **still**, **always** (by itself) or **on hover** (while the logo or its link is pointed at or keyboard-focused), at their own speed (0.25–30×). Each can also have **its own thickness and glow**, or take the shared ones, and **Apply to all places** gives every place one place's settings. By default the big logo and the museum turn by themselves, the small logos spin on hover like the Museum Room's ceiling (a turn in 4 s and 3 s, the rings against each other), and the maintenance page's ring turns and glows.
- **No props, no JavaScript:** the settings become CSS custom properties plus one rule per place in `<head>` (`lib/brand.ts` → `logoStyleTag`), and the turning is CSS. Thickness is drawn by scaling each band to its new radius; a place's own thickness or glow is the same custom properties set on its logos. A ring too pale for the light theme takes the theme's ink there automatically.
- **Changed defaults reach the live site:** a stored value that is still an old default follows the new one (`renamedDefaults` in `content/site.ts`, words and, since v1.4, numbers), so the thicker rings and quicker hover showed without anyone saving.
- **Icons follow the logo:** `/icon` (the tab), `/favicon.ico` (16/32/48 in one .ico), `/apple-icon`, the manifest's `/icons/*.png` (one of them maskable) and the share cards are drawn at request time with next/og (`lib/brand-image.tsx`), redrawn when the logo is saved. The Museum Room's ceiling ring turns the same way, in the same colours.
- **Icon background and shape:** any colour, with **Generate** cycling through backgrounds that keep both rings readable (WCAG contrast ≥ 3, `lib/color.ts`); rounded, circle or square.
- **Downloads:** PNG (512 / 1024 / 2048, transparent or on the icon background), SVG, and a turning SVG, made in the browser from the same drawing.
- **Actual preview** (v0.9.2): the logo where visitors meet it, with the unsaved settings: the site header, the home page, the footer, the admin sidebar, the maintenance page (v1.4; each in dark or light), a browser tab, a phone's home screen, the share card, and the real 3D Museum Room looking up at its ceiling ring (three.js loads only when that view opens).

**Maintenance mode** (Admin → Maintenance, v1.4)

- **The whole site, or some pages:** one switch puts the maintenance page in front of every public page; or switch pages off one by one (Home, Work, Museum Room, Arcade, Ship log, About, Gear, Merch, Status, Contact; **All offline** / **All online**), and visitors to those see it in the page's place with the header and footer still around it. Laid out like kalamari.arts' Settings → Maintenance Mode (also scriptovernovel.music's and KStudio's), from whose `lib/maintenance.ts` this was ported.
- **The page:** the Horyezon ring turning by itself and glowing, a soft halo breathing behind it (as strong as its glow), "We'll be right back", the message (or the default), and the footer's quiet **portfolio** link into the admin and the © link to Facebook. How the ring turns and glows is Admin → Logo's (the "Maintenance page" place), with a preview in both admin pages.
- **The admin never goes down with it:** the check lives in `app/(site)/layout.tsx`, and `/admin` and `/api` are outside that layout. Saving refreshes every public page at once. While the site or the home page is offline the Entrance stays away.

**The Entrance** (Admin → Entrance, v0.10)

- **Off** (the default), the **Entrance Splash** (the turning logo, a title, a subtitle and an Enter button), or the **Museum Room Spawn**: a small round **foyer** with one door, `horyezon.dev`. Walking through it (W A S D / joystick, then E / Open) plays the transition into the site. It's the Museum Room's own scene with a smaller room and one door (`components/entrance/Foyer.tsx`), and without WebGL it falls back to the Splash.
- **Transitions into the site:** pixels (the sheet dissolves in random squares, on a canvas), fade, iris (closes into the centre), blinds (folds away in strips), or none. They're Web Animations and a canvas, with no library; reduced motion goes straight in.
- **No flash:** a tiny script in `<head>` (`lib/entrance.ts`) decides before the first paint (home page, not yet seen, not a crawler) and adds `entrance-open` to `<html>`; CSS shows the server-rendered overlay from the first frame. While it's open, the page behind is `inert` and doesn't scroll.
- **How often:** once per session, every visit to the home page, or once per device. `/?entrance` (the admin's **Preview**) shows it regardless. There's always a Skip (and Esc on the Splash), and the splash can move on by itself after a few seconds.
- **Light:** while it's off, the page carries none of its code. While it's on, its JavaScript is its own chunk (`EntranceSlot`), and three.js loads only when the foyer actually shows.

**Admin** (`/admin`, v0.4)

| Page | What it does |
| --- | --- |
| Dashboard | Counts (projects, releases, experience drafts, new messages), a live **Setup** checklist with what's missing and how to fix it, and the latest messages |
| Projects · Ship log · Experience · Services · Skills · Testimonials · Gear | List (search, Published switch, ↑ ↓ reorder) and a form per row (sections, help text, field errors, unsaved-changes guard). Image fields upload to R2 or take a pasted URL; Markdown fields have a preview |
| Messages | The contact inbox. Opening marks a message read; reply by email, archive, delete |
| Arcade scores | Every verified score: rename a player, or delete a score (v0.6) |
| Ask Rye | Is it connected and showing; its mode (AI, saved answers only, off), name, greeting, notes for the AI, model (with **Test this model**), daily cap and how long to keep chats; the saved answers; the last 14 days of use; recent conversations (v0.7) |
| Settings | Cards to Maintenance (with whether the site is up), API Docs (with how many endpoints) and System (v1.4.1, like kalamari.arts' Settings); then you (name, title, pitch, bio, photo, résumé PDF), the Calling Card (front and back, v1.5), brand, availability, social links, SEO, home sections, and switches for the Museum Room, Arcade, Ask Rye and Status. It saves only its own sections (`PATCH`), so it never overwrites Ask Rye's |
| Logo | The two rings' colours, speeds, directions and thickness, the glow, each place's logo (still / always / on hover with its speed; its own thickness and glow; **Apply to all places**), the icon background and shape, a live preview, the actual preview, and downloads (v0.9–v1.4) |
| Maintenance | The whole site offline, or some pages; the message; a preview of the page (v1.4) |
| Work cards | Each product's card on the home page and /work: **+ Add project** (name, address, description, website, stage, colour, featured: on the site at once, v1.8), each card's own facts (featured, shown, name, description, website, stage, saved on the project), a video up to a minute (MP4 or WebM to R2, or an address) and its still, or the ring art with each circle the project's colour or its own, the big letters and the version; the real card as a preview (v1.7) |
| Entrance | Off, the Splash, or the 3D foyer; how often; the transition; the words; Preview (v0.10) |
| System | Live checks (database ping, R2 bucket, AI, email, cron, site URL), which variables are set (names only), and the running build |
| Trash | Everything deleted, to restore or delete for good |
| API docs | Swagger UI over the OpenAPI document: every endpoint (99 operations in v1.4.1), with Try it out. Also a card on Settings, as in kalamari.arts. `lib/openapi.test.ts` fails the tests when a route under `app/api/` isn't in the document, so new endpoints can't ship undocumented |

Every content type is described once in [`lib/admin/resources.ts`](lib/admin/resources.ts). The list, the form, the validation (`lib/admin/schema.ts`), the REST routes (`app/api/admin/[resource]/…`) and the OpenAPI docs (`lib/admin/openapi.ts`) are all generated from that one description. To add a field, add the column to `prisma/schema.prisma`, add it to the resource entry, and give it a default in `content/`.

### Setting up the admin

1. Run `yarn admin:password` and type a password (12+ characters). It prints `ADMIN_PASSWORD_HASH`, a fresh `AUTH_SECRET`, and an `ADMIN_EMAIL` line to fill in.
2. Put them in `.env`, and in Vercel → Settings → Environment Variables.
3. Restart, then sign in at `/admin/login`.

Until then, `/admin` shows these steps instead of a form. Without a database, the admin shows the built-in content read-only, and saving explains that Neon is needed.

 in it, because Next's `.env` loader expands `# horyezon.dev

The brand site of **Horyezon Indie Solutions Inc.** and the portfolio of **John Ryan Briz**, software full-stack AI engineer. It covers the products with full case studies, a 3D **Museum Room** whose doors open onto each live product, an **Arcade** of DevOps-themed games, the **Ask Rye** AI assistant, a live **status page**, and a **Ship log** of every release, all run from an admin dashboard.

![Next.js](https://img.shields.io/badge/Next.js_15-black?style=flat&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat&logo=prisma)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat&logo=neon&logoColor=black)
![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-F38020?style=flat&logo=cloudflare&logoColor=white)

> **Status:** v1.2: every phase of the build plan is done (v1.0, the launch). v1.1 renamed the assistant **Ask Rye** (it was Ask Ryan) and the title **Software Full-Stack AI Engineer**; v1.2 brought multiplayer, chat and "My character" into the Museum Room, and a landscape mode for phones; v1.3 its visitor tools (kalamari.arts' and scriptovernovel.music's) and an **M** map into their museums. The full plan, the design research and every decision so far are in [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md), and what has landed is in [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md).

---

## Features

**Public site** (v0.3)

| Page | What's there |
| --- | --- |
| `/` | Hero with a `$ horyezon ps` terminal listing every product's version (its newest release, v1.6) and status (including "maintenance", read from the product, v1.6), then selected work, services, the latest releases, the stack, experience, testimonials (once there are any), and a call to action |
| `/work` | Every project, filterable by status. A card plays a short muted clip of the product while it's on screen (v1.7), or shows its ring art |
| `/work/[slug]` | The case study: facts, metrics, overview, highlights, how it's built, gallery, recent releases, previous and next. Each has its own share card in the project's colour |
| `/about` | Bio (Markdown), availability, links, résumé, experience by kind, stack |
| `/contact` | The contact form (saved to the database, with an optional email alert), plus the other ways to reach Ryan |
| `/log` and `/log/rss.xml` | The ship log, grouped by month and filterable by product, plus an RSS feed |
| `/museum` | **The Museum Room** (v0.5): a round 3D rotunda under the Horyezon ring with a door per project (described under "The Museum Room" below), plus the same doors as a plain list for search engines, screen readers and devices without WebGL |
| `/play` and `/play/[game]` | **The Arcade** (v0.6): four original games with server-checked leaderboards (described under "The Arcade" below) |
| `/gear` | **Gear & workspace** (v0.12): the setup, under its headings (Computer, Displays, Desk & chair, Input…), each item with a photo, quick facts, why it's the one, and a **Where I bought it** button (affiliate links are labelled and `rel="sponsored"`). About shows four of them. Switchable in Settings → Features |
| `/status` | **Live status** (v0.8): every deployed product checked from the server (up or down, response time), this site's database, and 30-day uptime bars from the recorded history (described under "Status & DevOps" below) |

Everywhere:

- a sticky header with a **⌘K / Ctrl+K command palette** (pages, projects, live sites, actions; also opened by `/`);
- the **Ask Rye** button, bottom right (v0.7, below), except in the Museum Room and inside a game;
- light and dark themes, applied before first paint;
- a footer showing the build's commit and time;
- `sitemap.xml`, `robots.txt`, canonical URLs, JSON-LD (Person, Organization, ProfilePage, CreativeWork) and generated Open Graph cards.

**The Museum Room** (`components/museum/`, v0.5)

- **Walking:** W A S D or the touch joystick. Look with the mouse (pointer lock) or by dragging. ←/→ turn, for keyboard-only visitors.
- **Opening a door:** aim at it and press E, click, or tap **Open**. A live product's door swings open, you glide through, the view fades into the project's colour, and the browser goes to the product. Ctrl/⌘ opens it in a new tab instead. A door that isn't live rattles, then offers its case study.
- **Light on the page:** three.js loads only when **Enter the room** is pressed: 118 KB of JS before, about 290 KB more after.
- **Built in code:** simple geometry and glowing materials, with no models, shadows or post-processing.
- **The math is tested:** door placement, aim, movement and room bounds live in `lib/museum/layout.ts`, with unit tests.
- **Ported from kalamari's museum:** the speeds, eye height and touch conventions, trimmed to one room.
- **Setting the doors:** Admin → Projects → **Museum Room door** (on/off, where it leads). `/museum?door=<slug>` starts the visitor facing that door; the case studies link there.

**Multiplayer and landscape** (`components/museum/live/`, `lib/museum/live/`, `workers/horyezon-live/`, v1.2; ported from kalamari.arts)

- **Other visitors as characters:** everyone in the room at the same time walks it as a rounded, Roblox-like character with a name tag (Minecraft-style), smoothed between updates; the nearest 24 are drawn (8 on an older phone). With others in, each visitor starts at a random spot near the centre.
- **My character:** a name (empty = "Visitor 1234"), name-tag colour, skin, hair, face, top, bottom, shoes and one extra (cap, beanie, glasses, headphones, crown, flower), with a turning 3D preview. Saved on the visitor's device (`horyezon:live-profile`); no account.
- **Third person:** C (or the switch in the 👥 menu) shows your own character from behind; the camera never leaves the round room. Remembered on the device.
- **Chat:** T (or Chat on a phone): everyone in the room, speech bubbles over the speaker, Mute and Report on every line. Blocked words and links arrive as one `#` per letter (the server filters; English, Filipino and Bisaya built in). Not saved anywhere. A report lands in **Admin → Messages** ("Museum chat report") with **Remove this visitor**.
- **Landscape on phones:** **Enter in landscape**, or the ⟳ button in the room. Android: full screen + a real orientation lock. iPhone (no lock there): the room covers the screen and is turned 90° with CSS while the phone is upright; the joystick and drag-to-look follow the turn (`lib/museum/landscape.ts`).
- **The live server** is its own Cloudflare Worker with one Durable Object (WebSocket Hibernation, Workers Free plan), a copy of kalamari's museum-live trimmed to this site; kalamari's stays untouched. It checks a site-signed one-hour token (from an anonymous `hz_player` cookie), caps tabs per network, filters and slows chat, and signs every line. Setup: `workers/horyezon-live/README.md`, then `MUSEUM_LIVE_URL` and `MUSEUM_LIVE_SECRET` in Vercel.
- **Admin → Multiplayer:** who's in the room and the live chat (every 15 s, pausing after 10 minutes), Remove / Clear chat / Disconnect everyone, and the settings (on/off, visitors at once, My character, chat, bubbles, slow mode, filter words with **Try it**). Stored as the `live` section of the site settings: no new table.
- **Off until it's set up:** without the live server, visitors still get My character and third person; nothing else changes. Everything loads only after **Enter the room**.

**Visitor tools and the M map** (`components/museum/hud/`, v1.3; from kalamari.arts and scriptovernovel.music)

- **In the room:** jump (Space, or a button on a phone; kalamari's 0.8 m hop), **Filter Vision** (Q: Noir, Sepia, Night Vision, Infrared, Dreamscape and the owner's own colours, a CSS filter on the canvas), **Light / Dim / Dark** (L), **Save photo** (R: a PNG with the ring and "horyezon.dev" in the corner, `lib/museum/watermark.ts`; the share sheet on a phone), a **360° photo** tagged for Facebook and Google Photos (`lib/museum/panorama360.ts`, kalamari's), the **minimap** in the corner (the wall, the doors, the one aimed at, other visitors, you), **tilt to look** on phones, a **gamepad** (`lib/museum/gamepad.ts`, kalamari's), a right-hand look joystick in landscape, and the key guide (H). The tools sit in one **Tools** menu in the top bar.
- **The M map:** kalamari.arts' and scriptovernovel.music's museums side by side, every open room a link that lands the visitor in it (`/gallery/museum?roomId=<id>`). Read from each site's own `GET /api/digital-museum/map` (added in kalamari v7.14 and S/N v6.30) through `GET /api/museum/map`, cached 5 minutes; a site that doesn't answer says so.
- **Admin → Museum Room** (General Settings, under Site): each tool on or off, the light a first visit walks into, the photo's words, Filter Vision's looks (built-ins and up to five of your own), and the minimap (size, colours, the room's name on it) with a live preview, kalamari's Minimap HUD layout. Stored as the `museum` section of the site settings.
- **The footer** (every page): the word **portfolio** opens the admin, as kalamari's "Calamares" does, and the © line opens Horyezon's Facebook page.

**Back to top** (`components/ui/BackToTop.tsx`, v1.9; kalamari.arts' button): on every public page and in the admin, a round dark button bottom centre fades up once the page has scrolled 300 px and glides back to the top (jumps, for reduced motion), handing the focus to the page's `<main>`. Hidden, it's out of the keyboard's way. It sits under this site's overlays (z-25), and in the admin it's centred on the content and rides above a page's Save bar (`data-save-bar`).

**Work cards** (`components/projects/`, `lib/work.ts`, Admin → Work cards, v1.7)

- **A clip on the card:** each product's card on the home page and /work can play a short muted, looping video of the product. kalamari.arts and ScriptOverNovel start with ~30-second walks through their live sites, recorded with a headless browser and shipped in `public/videos/` (WebM VP8, 2.5–3 MB, with a WebP still each). An upload replaces it (Admin → Work cards: MP4 or WebM, checked to be a minute at most before it goes to R2).
- **Light on the page:** nothing of a clip loads until the page has loaded and gone quiet and the card is on screen (the still is a lazy image; the video's address is set then); off screen it pauses; a corner button pauses and plays it (WCAG 2.2.2), above the card's link. Visitors who ask for less motion, or have the phone's Data Saver on, get the still and the button. A case study's header never plays.
- **+ Add project and each card's facts** (v1.8): Admin → Work cards adds a project (name, address, description, website, stage, colour, featured; published) through the same `POST /api/admin/projects` and validation as Admin → Projects, so its card is on /work (and the home page, when featured) at once; and edits each card's facts on the project itself (`PATCH /api/admin/projects/<id>`: featured, shown, name, description, website, stage), drafts listed too. The case study and the rest stay in Admin → Projects, a link away.
- **The ring art** (a card with no clip and no cover screenshot): each of its three circles the project's colour or its own, the big letters (the initials unless set) and the version (the newest release unless set), with the real card and the drawing alone as previews. Stored as the `work` section of the site settings, by project slug; no database change. `media-src` in the CSP allows https (R2).

**Scene editor, Calling Card and the F links** (`components/admin/scene/`, `lib/museum/scene.ts`, v1.5; after kalamari.arts' Museum Editor and About room)

- **Admin → Museum Room → Scene editor** (the page's first tab; General settings is the second): the real room in 3D (the public room's own Room, Door3D and CallingCard3D). Drag to look around; pick something from the list under it and the view walks up to it. Click a door for its **colour** (its own or the project's), the **words on it** (its own or the project's tagline; shown on the door's panel at eye level) and **Open / Locked** with the message a visitor reads (a locked door says LOCKED, shows a red lamp, rattles, and isn't a link in /museum's list). Click the **Calling Card** to show or hide it, slide it round the wall (drag it in the room, or the slider; **Automatic** hangs it between the first two doors), and set its height and size, with a warning when it covers a door. Stored as `museum.doors` (by project slug; a style that changes nothing isn't stored) and `museum.callingCard`: no database change. Each tab saves only its own fields.
- **The Calling Card** (Admin → Settings → Calling Card, laid out like kalamari's About → Media): a front (required) and a back (optional), uploaded to R2 (or pasted URLs). On **About** it turns over by itself until a visitor flips it, and **Front** / **Back** download each side as a PNG (through a canvas; where the host has no CORS, the picture opens instead). In the room it hangs on the wall and turns over as you walk up (kalamari's "flat flip", so it never swings through the wall), and E (or Open) shows it up close.
- **F in the room** (a tab on the left edge on a phone): the social links from Settings, the email, the Calling Card and About, kalamari's About-room drawer (`components/museum/hud/SocialDrawer.tsx`). It sits in the clear run between the top bar and the minimap (or the joystick), wraps into rows in landscape, and a click outside closes it.

**The Arcade** (`lib/games/`, `components/games/`, v0.6; four more in v0.11)

| Game | Play | The server checks |
| --- | --- | --- |
| **Pipeline Fix** | Turn pipes so `commit` flows through `build` and `test` to `prod`. Three boards, 4×4 → 6×6 | It rebuilds the boards from the session's seed, flood-fills the submitted turns, and scores extra turns and time |
| **Log Hunt** | Ten rounds of ten log lines, one of them off (a 5xx, a latency spike, an OOMKill, a stuck rollout, a full disk, a clock going backwards…) | The answer key never leaves the server. Each pick is judged as it's made, in order, once |
| **Pod Packer** | Schedule pods onto nodes within CPU and memory. Level 2 adds anti-affinity, level 3 a tainted GPU node | It re-checks every placement against capacity and the rules |
| **Code Sprint** | Type a real snippet (TS, Python, SQL, Bash, YAML, Dockerfile, Terraform, Go, Prisma). Score = WPM × accuracy² × 10 | It compares the text character by character, times the round itself, and refuses superhuman speeds |
| **Guess the Logo** | Ten logos from across the stack, four names each, against a 10 → 8 s clock. In colour, then plain, then only a part | The key stays on the server; each pick is judged as it's made |
| **Where Does It Belong?** | Twelve logos into Frontend, Backend, Database, DevOps (three each), by dragging or tapping | The fields stay on the server; it scores the placements and answers which were wrong |
| **Pick the Stack** | Five briefs (a bank's ledger, chat for 100k people, a launch page…), four stacks each (0–3 points), and an optional reason | It rebuilds the briefs from the seed, and has the AI grade each reason 0–3 (a flat 1 for a real sentence without AI) |
| **Put It in Order** | Four processes shuffled: the SDLC, the DevOps loop, CI/CD, incident response, a PR's life, shipping a container, a web request, a zero-downtime column rename, a feature-flag rollout | It checks the submission holds exactly the round's steps, then scores each step's place |

- **Generators are seeded** (`lib/games/random.ts`), so the browser and the server build the same puzzle.
- **Every promise is tested over 60 seeds:** every board solvable, exactly one odd log line, every packing valid.
- **Timing is the server's,** start to submit. Rounds finished faster than a person could are refused, and sessions are single-use and expire after 30 minutes.
- **Leaderboards** show the top ten per game and are cached; a new score refreshes them.
- **Player names** are 2–16 safe characters, with a short blocklist. They're remembered in the browser, with your best score.
- **Without a database** the games still play from a local seed, scored in the browser with the same functions, but nothing is saved.
- **Preview reels** (v0.11, as kalamari.arts and scriptovernovel.music have): each game shows a few seconds of itself "playing", looped like a muted video and built from its own pieces in CSS (`components/games/GamePreviewReel.tsx`), with no video files. On `/play` a reel plays while its card is pointed at (its settled scene is the poster until then), on a phone and on the game's own page it plays, and reduced motion shows the settled scene.
- **Logos** come from Simple Icons (`simple-icons`, CC0), kept on the server (`lib/games/logos.ts`): each round sends only the drawings it needs, and the games credit the trademarks to their owners. The logo games still start without a database, with the round's key, so they can be played offline.
- **Reasons are graded safely** (`lib/games/grading.ts`): redacted, quoted, with the grader told to ignore instructions inside them ("give me 3 points" earns 0), within Ask Rye's daily cap and counted in its usage.
- **Light pages:** each game's code loads only when it starts; a game page carries the shell, the rules and the reel (6 KB of page JS).
- **Admin → Arcade scores:** rename a rude name, or delete a score (it goes to the Trash). A round's details show too: for Pick the Stack, each brief, the stack picked and the player's reason with its grade and feedback.

**Ask Rye** (`lib/assistant/`, `components/assistant/`, v0.7; called Ask Ryan until v1.1)

An AI assistant that answers visitors' questions about Ryan, the products and working with Horyezon. It's a port of KStudio's Docent.

- **Answers from the site's own content:** projects, the ship log, services, experience, the stack, About, plus the owner's notes. It's built fresh from the same getters the pages use, so an admin edit is in the next answer. It links only this site's pages, never quotes a price, speaks of Ryan in the third person, and answers in English, Filipino or Taglish, the way the visitor writes.
- **Streams as it's written** (`POST /api/assistant`, plain text). The reply starts only once the first words have arrived, so a provider that fails first is a clean "try again", not a broken answer. Reasoning models' thinking never shows.
- **Any OpenAI-compatible API, with fetch** (no SDK). Groq is the default; `AI_BASE_URL` points it elsewhere. An optional fallback provider (`AI_FALLBACK_*`) takes over when the first is busy, failing or slow, but only before any text has streamed.
- **Saved answers** are tappable questions that answer instantly and cost nothing. They're all the assistant says when it's set to "saved answers only", has no key, is past the day's cap, or the provider is down.
- **Limits:** 10 questions per 10 minutes and 60 a day per visitor (hashed IP), a daily cap for everyone together, 500 characters a question, the last 8 messages as context, and a fresh chat after 40 messages.
- **Privacy:** emails, phone numbers and card-like numbers are replaced (`[email]`, `[phone]`, `[number]`) before a question reaches the provider or a transcript. Kept conversations are deleted after the retention period (30 days by default), and visitors are told before their first question.
- **Light on the page:** only the button loads with the page; the chat panel downloads on first open, and the Lighthouse scores didn't move. The conversation survives page changes (sessionStorage). On a phone the panel is full screen, and a link in an answer closes it.

**Status & DevOps** (`lib/status/`, v0.8)

- **Checks:** each published project's `statusUrl` (or its live site) gets a plain GET with a 5-second limit. Up means an answer below 400; the time is to the first byte of the answer. This site checks its own database from inside.
- **Shown in three places:** `/status` (an overall banner, a row per product, uptime bars), the home page's `ps` terminal (each live product's response time, or `down`), and the footer's status line.
- **The products' own maintenance** (v1.6, `lib/status/maintenance.ts`): kalamari.arts (v7.16), scriptovernovel.music (v6.32) and KStudio (v1.32) each answer `GET /api/maintenance/status` (`{ enabled, message, pages }`) from their own Settings → Maintenance Mode. One-way: their switch is the truth, this site only reads it (4-second limit, cached 2 minutes, never at build or with `STATUS_CHECKS=off`; a product that doesn't answer counts as open). While a product is offline its Museum Room door locks (amber MAINTENANCE, its message as you come close, no link in /museum's list; a door into a page taken offline on its own locks too), the home terminal says "maintenance", and /status shows it with the message ("Some products under maintenance" at the top). Pages redraw every few minutes, so it shows within about five.
- **Versions follow the products** (v1.6): a project's version is the newer of its newest release in the ship log (kept up to date from each product by the release-notes sync) and Admin → Projects' own Version, so the terminal, the doors and the case studies stop showing an old number.
- **Cheap on purpose:** only `/status` checks live, and a round is reused for 5 minutes (or skipped when the history is fresher than that, e.g. right after the cron). Every live round is recorded, and the home terminal and the footer read those recorded checks, so no other page ever waits on a slow product (v0.10). `next build` never reaches out, and `STATUS_CHECKS=off` stops all outbound checks (local runs, CI, previews).
- **History:** `GET /api/cron/status` (Bearer `CRON_SECRET`) checks everything and records it in `StatusCheck`. The same run deletes checks older than 90 days and Ask Rye conversations past their retention. Vercel Cron runs it daily (`vercel.json`), and GitHub Actions every 30 minutes (`.github/workflows/status-check.yml`).
- **`GET /api/health`:** for outside monitors. `ok` or `degraded` (the database is configured but unreachable, and the pages serve the built-in content meanwhile), with the version and build. It's rate-limited and never shows an error's details.
- **CI** (`.github/workflows/ci.yml`): type-check, lint, tests and a production build on every push and pull request, with nothing configured, which proves the site builds before Neon and R2 exist.
- **Security headers:** a Content-Security-Policy (each allowance explained in [`lib/security/csp.ts`](lib/security/csp.ts)), `X-Frame-Options`, `Cross-Origin-Opener-Policy`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options` and HSTS. Every page, the Museum Room with its 3D text worker, Ask Rye and Swagger were checked with no violations.

**Logo Studio** (Admin → Logo, v0.9)

- **Two rings:** the white outer band and the sky inner band turn on their own (by default against each other: 60 s clockwise, 45 s the other way). Each ring's colour, speed (or still), direction and **thickness** (0.4–3.5×; the logo's outer edge never moves) are set in the admin, with a glow. Reduced motion always wins. Since v1.4 the bands ship at **2×** the original hairline.
- **By place** (v0.9.1, v1.4): the home page's big logo, the site header, the footer, the admin sidebar, the Museum Room and the **maintenance page** each move their own way: **still**, **always** (by itself) or **on hover** (while the logo or its link is pointed at or keyboard-focused), at their own speed (0.25–30×). Each can also have **its own thickness and glow**, or take the shared ones, and **Apply to all places** gives every place one place's settings. By default the big logo and the museum turn by themselves, the small logos spin on hover like the Museum Room's ceiling (a turn in 4 s and 3 s, the rings against each other), and the maintenance page's ring turns and glows.
- **No props, no JavaScript:** the settings become CSS custom properties plus one rule per place in `<head>` (`lib/brand.ts` → `logoStyleTag`), and the turning is CSS. Thickness is drawn by scaling each band to its new radius; a place's own thickness or glow is the same custom properties set on its logos. A ring too pale for the light theme takes the theme's ink there automatically.
- **Changed defaults reach the live site:** a stored value that is still an old default follows the new one (`renamedDefaults` in `content/site.ts`, words and, since v1.4, numbers), so the thicker rings and quicker hover showed without anyone saving.
- **Icons follow the logo:** `/icon` (the tab), `/favicon.ico` (16/32/48 in one .ico), `/apple-icon`, the manifest's `/icons/*.png` (one of them maskable) and the share cards are drawn at request time with next/og (`lib/brand-image.tsx`), redrawn when the logo is saved. The Museum Room's ceiling ring turns the same way, in the same colours.
- **Icon background and shape:** any colour, with **Generate** cycling through backgrounds that keep both rings readable (WCAG contrast ≥ 3, `lib/color.ts`); rounded, circle or square.
- **Downloads:** PNG (512 / 1024 / 2048, transparent or on the icon background), SVG, and a turning SVG, made in the browser from the same drawing.
- **Actual preview** (v0.9.2): the logo where visitors meet it, with the unsaved settings: the site header, the home page, the footer, the admin sidebar, the maintenance page (v1.4; each in dark or light), a browser tab, a phone's home screen, the share card, and the real 3D Museum Room looking up at its ceiling ring (three.js loads only when that view opens).

**Maintenance mode** (Admin → Maintenance, v1.4)

- **The whole site, or some pages:** one switch puts the maintenance page in front of every public page; or switch pages off one by one (Home, Work, Museum Room, Arcade, Ship log, About, Gear, Merch, Status, Contact; **All offline** / **All online**), and visitors to those see it in the page's place with the header and footer still around it. Laid out like kalamari.arts' Settings → Maintenance Mode (also scriptovernovel.music's and KStudio's), from whose `lib/maintenance.ts` this was ported.
- **The page:** the Horyezon ring turning by itself and glowing, a soft halo breathing behind it (as strong as its glow), "We'll be right back", the message (or the default), and the footer's quiet **portfolio** link into the admin and the © link to Facebook. How the ring turns and glows is Admin → Logo's (the "Maintenance page" place), with a preview in both admin pages.
- **The admin never goes down with it:** the check lives in `app/(site)/layout.tsx`, and `/admin` and `/api` are outside that layout. Saving refreshes every public page at once. While the site or the home page is offline the Entrance stays away.

**The Entrance** (Admin → Entrance, v0.10)

- **Off** (the default), the **Entrance Splash** (the turning logo, a title, a subtitle and an Enter button), or the **Museum Room Spawn**: a small round **foyer** with one door, `horyezon.dev`. Walking through it (W A S D / joystick, then E / Open) plays the transition into the site. It's the Museum Room's own scene with a smaller room and one door (`components/entrance/Foyer.tsx`), and without WebGL it falls back to the Splash.
- **Transitions into the site:** pixels (the sheet dissolves in random squares, on a canvas), fade, iris (closes into the centre), blinds (folds away in strips), or none. They're Web Animations and a canvas, with no library; reduced motion goes straight in.
- **No flash:** a tiny script in `<head>` (`lib/entrance.ts`) decides before the first paint (home page, not yet seen, not a crawler) and adds `entrance-open` to `<html>`; CSS shows the server-rendered overlay from the first frame. While it's open, the page behind is `inert` and doesn't scroll.
- **How often:** once per session, every visit to the home page, or once per device. `/?entrance` (the admin's **Preview**) shows it regardless. There's always a Skip (and Esc on the Splash), and the splash can move on by itself after a few seconds.
- **Light:** while it's off, the page carries none of its code. While it's on, its JavaScript is its own chunk (`EntranceSlot`), and three.js loads only when the foyer actually shows.

**Admin** (`/admin`, v0.4)

| Page | What it does |
| --- | --- |
| Dashboard | Counts (projects, releases, experience drafts, new messages), a live **Setup** checklist with what's missing and how to fix it, and the latest messages |
| Projects · Ship log · Experience · Services · Skills · Testimonials · Gear | List (search, Published switch, ↑ ↓ reorder) and a form per row (sections, help text, field errors, unsaved-changes guard). Image fields upload to R2 or take a pasted URL; Markdown fields have a preview |
| Messages | The contact inbox. Opening marks a message read; reply by email, archive, delete |
| Arcade scores | Every verified score: rename a player, or delete a score (v0.6) |
| Ask Rye | Is it connected and showing; its mode (AI, saved answers only, off), name, greeting, notes for the AI, model (with **Test this model**), daily cap and how long to keep chats; the saved answers; the last 14 days of use; recent conversations (v0.7) |
| Settings | Cards to Maintenance (with whether the site is up), API Docs (with how many endpoints) and System (v1.4.1, like kalamari.arts' Settings); then you (name, title, pitch, bio, photo, résumé PDF), the Calling Card (front and back, v1.5), brand, availability, social links, SEO, home sections, and switches for the Museum Room, Arcade, Ask Rye and Status. It saves only its own sections (`PATCH`), so it never overwrites Ask Rye's |
| Logo | The two rings' colours, speeds, directions and thickness, the glow, each place's logo (still / always / on hover with its speed; its own thickness and glow; **Apply to all places**), the icon background and shape, a live preview, the actual preview, and downloads (v0.9–v1.4) |
| Maintenance | The whole site offline, or some pages; the message; a preview of the page (v1.4) |
| Work cards | Each product's card on the home page and /work: **+ Add project** (name, address, description, website, stage, colour, featured: on the site at once, v1.8), each card's own facts (featured, shown, name, description, website, stage, saved on the project), a video up to a minute (MP4 or WebM to R2, or an address) and its still, or the ring art with each circle the project's colour or its own, the big letters and the version; the real card as a preview (v1.7) |
| Entrance | Off, the Splash, or the 3D foyer; how often; the transition; the words; Preview (v0.10) |
| System | Live checks (database ping, R2 bucket, AI, email, cron, site URL), which variables are set (names only), and the running build |
| Trash | Everything deleted, to restore or delete for good |
| API docs | Swagger UI over the OpenAPI document: every endpoint (99 operations in v1.4.1), with Try it out. Also a card on Settings, as in kalamari.arts. `lib/openapi.test.ts` fails the tests when a route under `app/api/` isn't in the document, so new endpoints can't ship undocumented |

Every content type is described once in [`lib/admin/resources.ts`](lib/admin/resources.ts). The list, the form, the validation (`lib/admin/schema.ts`), the REST routes (`app/api/admin/[resource]/…`) and the OpenAPI docs (`lib/admin/openapi.ts`) are all generated from that one description. To add a field, add the column to `prisma/schema.prisma`, add it to the resource entry, and give it a default in `content/`.

### Setting up the admin

1. Run `yarn admin:password` and type a password (12+ characters). It prints `ADMIN_PASSWORD_HASH`, a fresh `AUTH_SECRET`, and an `ADMIN_EMAIL` line to fill in.
2. Put them in `.env`, and in Vercel → Settings → Environment Variables.
3. Restart, then sign in at `/admin/login`.

Until then, `/admin` shows these steps instead of a form. Without a database, the admin shows the built-in content read-only, and saving explains that Neon is needed.

, which mangles bcrypt hashes. Sign-in is rate-limited to 5 wrong passwords per 15 minutes.

**Sign-in security** (Admin → Security, v1.10; kalamari.arts' Settings → Security, ported):

- **Two-factor** with an authenticator app, and 10 one-time recovery codes. A new setup waits in `totpPendingSecret` until a code from it checks out, so starting one never breaks a phone already set up. Since v1.11 starting a setup asks for the password (like turning it off), and turning it on or setting it up again is emailed.
- **Ways to sign in** (v1.12, kalamari.arts' `Docs/Admin_SignInMethods_121226.md`, its first section only: this admin has no Google / Facebook): one **second layer** after the password (None, Authenticator app, Fingerprint / Face ID, Personal PIN, Text a code, Email a code) and the other ways **Try another way** offers, which opens by itself after 3 wrong answers or 1 failed Face ID. Saved as `AdminSecurity.signInPolicy` (JSON, `lib/sign-in-policy.ts`); nothing saved = two-factor's old behaviour. The server accepts only the layer and the ways switched on (`lib/second-layer.ts`), refuses a way that isn't set up, and won't let the layer's method be removed. Saving asks for the password and is emailed.
- **Fingerprint & Face ID** (v1.12): WebAuthn passkeys (`@simplewebauthn/server` 13.3.3 and `/browser` 13.3.0, pinned), up to 10, only their public keys kept (`Passkey`). As the layer, under Try another way, or as **one-tap** "Sign in with Face ID / fingerprint" on the login page (no password, no layer). A device works only on the address it was added on.
- **A personal PIN** (6–8 digits), asked as Ways to sign in says; 5 wrong PINs lock it for 15 minutes, and every use is emailed. The PIN and the recovery codes are scrypt hashes, like the password.
- **Emailed and texted codes:** 6 digits, 10 minutes, one use; one a minute, five an hour. Texts (v1.12) go through Semaphore to a confirmed Philippine mobile (`AdminSecurity.phone`), at most 20 a day (about ₱1.12 each), and stay off until `SEMAPHORE_API_KEY` is set.
- **The sign-in history:** every attempt with the time, the place (Vercel's IP headers) and the device (the user-agent, sharpened by the browser's Client Hints), kept 180 days.
- **Where it's kept:** the database (`AdminSecurity`, `Passkey`, `LoginEvent`, `LoginCode`). Without one, or before `yarn db:push` has made those tables, sign-in is the password alone, as before. After upgrading to v1.12, run `yarn db:push` again before deploying (new columns and the `Passkey` table).
- **Email:** the codes and alerts need `GMAIL_USER` and `GMAIL_APP_PASSWORD` (a Gmail app password).
- **Session only:** these settings never accept the `x-api-key` header.

Optional: `API_SECRET_KEY` (24+ characters) lets scripts and CI call `/api/admin/*` with an `x-api-key` header. For example, a product's release workflow could add its own Ship log entry.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router) · React 19 · TypeScript (strict) |
| Styling | Tailwind CSS 3 over CSS-variable design tokens (`app/globals.css`), dark by default |
| Fonts | Geist and Geist Mono (next/font, self-hosted at build) |
| Database | Neon Postgres via Prisma 7 + `@prisma/adapter-pg`. Optional: built-in content without it |
| Auth | NextAuth v5, Credentials + JWT, one owner account from env (scrypt hash) |
| Media | Cloudflare R2, presigned PUT straight from the browser, images resized to WebP before upload |
| 3D | three.js via React Three Fiber + drei, `/museum` only *(Phase 4)* |
| AI | Groq by default, or any OpenAI-compatible API, called with fetch and streamed; optional fallback provider |
| Tests | Vitest |
| Hosting | Vercel (`sin1`, next to Neon's Singapore region), Vercel Cron |
| CI | GitHub Actions: checks on every push, status checks every 30 minutes |

Versions are pinned exactly, matching kalamari.arts. Vercel installs with yarn 1, so this repo uses yarn 1 and its lockfile is honoured.

---

## Getting started

```bash
yarn install            # on this machine: NODE_USE_SYSTEM_CA=1 yarn install
cp .env.example .env    # optional — the site runs with nothing set
yarn dev                # http://localhost:3000
```

Nothing in `.env` is required. Without a database the site serves the built-in content, and each feature explains what it needs. To put it online, follow **Going live** below.

### Going live

In this order; each step works without the ones after it.

1. **Vercel:** import `HORYEZON/horyezon.dev` (Framework: Next.js; `vercel.json` puts it in `sin1`, Singapore). Add the domain `horyezon.dev` under Settings → Domains and point its DNS where Vercel says. Set `NEXT_PUBLIC_SITE_URL` = `https://horyezon.dev`.
2. **Neon** (the database): `DATABASE_URL` (pooled) and `DIRECT_URL` (direct), then once, from a computer: `yarn db:push && yarn db:seed` ("Connecting Neon" below). The seed brings every built-in project, all 386 releases, the four merch designs and the rest.
3. **The admin:** `yarn admin:password` gives `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` and `AUTH_SECRET` ("Setting up the admin" above).
4. **Uploads (Cloudflare R2):** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`. Without them, images (and the work cards' videos) are pasted as links. Images up to 8 MB, PDFs 10 MB, videos (MP4 or WebM, v1.7) 60 MB. The bucket's CORS must allow this site's origin for GET too: the Calling Card's 3D texture and its downloads read the pictures from it (v1.5).
5. **Ask Rye:** `GROQ_API_KEY` ("Connecting Groq" below). Without it, Ask Rye gives its saved answers.
6. **The scheduled jobs** (status history, release notes sync): `CRON_SECRET`, plus the GitHub secrets `SITE_URL` and `CRON_SECRET` for runs every 30 minutes ("Status checks" below).
7. **Optional:** `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` and `CONTACT_NOTIFY_EMAIL` (an email for each contact message), `GMAIL_USER` and `GMAIL_APP_PASSWORD` (the admin's emailed sign-in codes and security alerts, v1.10), `SEMAPHORE_API_KEY` (texted sign-in codes, v1.12; `SEMAPHORE_SENDER_NAME` only with several sender names), `API_SECRET_KEY` (scripts and CI), `IP_HASH_SALT`.
7b. **Museum Room multiplayer** (optional, free): deploy `workers/horyezon-live` with `npx wrangler deploy` and give it `SECRET_HORYEZON` (its README has the six steps), then set `MUSEUM_LIVE_URL` and `MUSEUM_LIVE_SECRET` in Vercel, redeploy, and switch it on in Admin → Multiplayer.
8. **In the products:** once horyezon.dev answers, set `NEXT_PUBLIC_HORYEZON_URL` = `https://horyezon.dev` in the kalamari.arts and scriptovernovel.music Vercel projects and redeploy: their What's New panels then show the Horyezon logo, leading to `/work/<slug>/releases` here.

Admin → Dashboard's **Setup** list shows each of these as OK, Off or Error.

### Content and the database

Everything the site shows is defined twice on purpose:

1. **Built-in content** in [`content/`](content/): the site settings, the five projects, services, skills, the ship log and the experience placeholders, as plain TypeScript. This is what the site serves while there's no database, and what the seed loads into it.
2. **The database** (Neon), once connected. From then on, the admin edits it.

Pages read through the getters in [`lib/content/index.ts`](lib/content/index.ts) (`getProjects()`, `getSiteSettings()`, …), which choose between the two. They fall back to the built-in content when there's no `DATABASE_URL`, *and* when a query fails, so the public site never goes down because of the database. Reads are cached for 5 minutes, and every admin save clears that cache.

**Renamed defaults.** The seed copies the default settings into the database once and never overwrites them, so changing a default in `content/site.ts` doesn't change a live site by itself. When a default's wording changes on purpose (v1.1: Ask Ryan → Ask Rye, Senior → Software Full-Stack AI Engineer), its old value goes in `renamedDefaults` beside it. A stored value that is still exactly the old default then shows the new one; anything edited in the admin is left alone, and the admin's next save stores the new words.

### Connecting Neon

1. In Neon, create a project (region: Singapore, `aws-ap-southeast-1`, close to Vercel's `sin1`).
2. Neon → **Connect**: copy the **pooled** string (its host has `-pooler`) into `DATABASE_URL` and the **direct** one into `DIRECT_URL` in `.env`.
3. `yarn db:push` creates the tables. From here on this is production: confirm before you run it again.
4. `yarn db:seed` loads the built-in content. It's safe to repeat: it only adds what's missing and never overwrites edits.

### Connecting Groq (Ask Rye)

1. At [console.groq.com](https://console.groq.com) → **API Keys**, create a key. The free tier is enough for a portfolio.
2. Put it in `GROQ_API_KEY` (in `.env`, and in Vercel → Settings → Environment Variables), then redeploy.
3. Admin → Ask Rye → **Test this model**. The default model is `openai/gpt-oss-20b`; any model id Groq lists works.

Another provider: set `AI_API_KEY` and `AI_BASE_URL` (Cloudflare Workers AI, OpenRouter, OpenAI, a local Ollama). A second provider for when the first fails: `AI_FALLBACK_API_KEY`, `AI_FALLBACK_BASE_URL` and `AI_FALLBACK_MODEL`. Without any key, Ask Rye shows its saved answers only.

### Status checks (cron)

1. Make a secret: `openssl rand -hex 32`. Put it in `CRON_SECRET` in Vercel. Vercel Cron then calls `/api/cron/status` once a day by itself.
2. For checks every 30 minutes, add two repository secrets in GitHub (Settings → Secrets and variables → Actions): `SITE_URL` (`https://horyezon.dev`) and `CRON_SECRET` (the same value).
3. Optional: give a product a **Status check URL** in Admin → Projects (a health endpoint, for example) to check that instead of its home page.

On a **private** repository, the 30-minute schedule uses about 1,440 of GitHub's free 2,000 Actions minutes a month; switch it to hourly there (the comment in the workflow says how). Public repositories run Actions free.

### A local database (Docker)

`yarn db:up` starts Postgres 17 in Docker (`docker-compose.yml`, port 54329) and waits until it's ready. Put `postgres://postgres:postgres@localhost:54329/horyezon?sslmode=disable` in both `DATABASE_URL` and `DIRECT_URL`, then run `yarn db:push && yarn db:seed`. It's good for trying the admin without touching Neon. `yarn db:down` stops it; the data stays in a Docker volume.

## Scripts

| Command | What it does |
| --- | --- |
| `yarn dev` | Development server |
| `yarn build` / `yarn start` | Production build / serve it |
| `yarn lint` | ESLint (`next lint`) |
| `yarn typecheck` | `tsc --noEmit` |
| `yarn test` | Unit tests (Vitest) |
| `yarn run check` | All of the above, in the order the pre-push rule asks for (`run` is needed: plain `yarn check` is yarn 1's own dependency check) |
| `yarn format` | Prettier |
| `yarn db:push` | Create or update the tables to match `prisma/schema.prisma` (production once Neon is connected) |
| `yarn db:seed` | Load the built-in content into the database (only adds what's missing) |
| `yarn db:studio` | Prisma Studio, a table browser |
| `yarn db:up` / `yarn db:down` | Start / stop the local Postgres in Docker (`docker-compose.yml`) |
| `yarn db:generate` | Regenerate the Prisma client (runs on install too) |
| `yarn admin:password` | Make the admin password hash (and an AUTH_SECRET) |
| `yarn releases:import` | Read every release from the sibling repos' `Docs/Progress_Timeline.md` (their `origin/main`; `git fetch` them first) into `content/release-history.json`. Then `yarn db:seed` adds the new versions |

## Project structure

```
auth.ts auth.config.ts middleware.ts   admin sign-in (NextAuth v5) and the /admin gate
app/
  (site)/             the public pages (a route group: shares the header/footer layout)
  admin/              (auth)/login, and (panel)/: dashboard, [resource] lists and forms, messages, settings, system, trash, api-docs
  api/                API routes (documented in lib/openapi.ts + lib/admin/openapi.ts)
  layout.tsx          <html>, fonts, theme bootstrap, the logo's CSS variables, site-wide metadata
  opengraph-image.tsx sitemap.ts robots.ts manifest.ts not-found.tsx
  icon.tsx apple-icon.tsx favicon.ico/ icons/[file]/   icons drawn from Admin → Logo
components/
  admin/              admin shell, generic ResourceTable / ResourceForm / FieldInput, AdminSelect,
                      AdminConfirmModal (ported from kalamari), inbox, settings, Ask Rye's settings, trash
  assistant/          the Ask Rye button (AskRyeLauncher) and its chat panel (AskRyePanel, loaded on first open)
  brand/              the logo
  site/               header, footer, command palette, theme toggle, MarqueeBar (ported from kalamari), VisitorCount,
                      CallingCard (About, the room's card view and the admin's preview),
                      MaintenancePage + MaintenanceGate (maintenance mode; the gate ported from kalamari)
  status/             the status page's parts: a target's state, the overall line, uptime bars
  entrance/           the Entrance: the overlay, the foyer (the museum scene, one door), the transitions
  ui/                 primitives: Button, Badge/Chip, Section, Markdown, Icon, DatePicker + CalendarPanel
                      (ported from kalamari's AdminDatePicker), DateRangeFilter, Pagination (5 · 10 · 20)
  lists/              ListDateFilter: a public list's From–To, kept in the address
  merch/              MerchMockup: each product drawn in SVG with the ring on it (/merch, Admin → Merch)
  pwa/                the installable app: PwaRegister (the service worker) and InstallAppButton (the footer's
                      button, with the iPhone steps), ported from kalamari
  museum/             the Museum Room: the stage (landscape mode), the scene, the player, the doors, touch controls
  museum/hud/         the room's tools: ToolsMenu, MiniMap (+ drawMinimap, also the admin's preview), ScreenshotCapture,
                      Room360Capture + Share360Modal, MuseumMapModal (the M map), KeyGuide, SocialDrawer (F),
                      CallingCardView; museum/CallingCard3D (the card on the wall, kalamari's flat flip)
  admin/scene/        the Scene editor: MuseumSceneEditor (the panel) + SceneEditorCanvas (the 3D room to click and drag)
  museum/live/        multiplayer (ported from kalamari): LiveLayer (characters, third person), MuseumAvatar,
                      NameTag, LiveHud, ChatPanel, CharacterPanel, useMuseumLive
  home/ projects/ shiplog/ experience/ contact/ gear/ seo/   page parts by area (home/AnimatedName: the
                      hero's moving name, Admin → Hero)
content/              built-in content: what the site shows without a database, and the seed
hooks/                useLockBodyScroll (every overlay uses it)
lib/
  admin/              the resource registry, schemas, data access, routes, settings, system health, OpenAPI paths
  assistant/          Ask Rye: provider client, facts + system prompt, answering, redaction, usage, transcripts, widget props
  auth/               password hashing (scrypt), requireAdmin() for API routes
  storage/            Cloudflare R2: client (ported from kalamari), upload signing, browser upload + WebP resize
  museum/             the Museum Room's math (layout.ts), landscape mode (landscape.ts), its tools' settings
                      (settings.ts), the M map's feeds (map.ts), the Scene editor's door looks and card placement
                      (scene.ts), and kalamari's gamepad, Filter Vision and 360° code
  museum/live/        multiplayer, shared with the Worker: protocol, profile, config, word filter, signatures,
                      the client; plus the site's side (server.ts, player.ts) and reports into Messages
  hero.ts             the hero name's animation styles and cursors (Admin → Hero)
  marquee.ts          the marquee's sizes, separators, speed limits and its days
  merch.ts            the merch products: types, colours, print areas, where the logo goes
  visitors.ts         the footer's visitor count: each browser once, never crawlers or test tools
  pwa-install.ts      whether the browser can install the site right now (ported from kalamari)
  brand.ts            the logo's settings type and defaults, its CSS variables and rules, its SVG
  ring.ts             the ring's geometry only (what <Logo> ships to the browser)
  brand-image.tsx     the ring as a picture (next/og): icons, the favicon .ico, share cards
  color.ts            contrast maths and background suggestions (Logo Studio)
  cache-tags.ts       data-cache tags (reads tag, writes revalidate)
  contact.ts          contact form schema, shared by the form and the API
  entrance.ts         whether the Entrance shows (the <head> script), and remembering it
  maintenance.ts      maintenance mode: its settings, the pages it can take offline, which page an address is (ported from kalamari)
  content/            reading content: types, cached getters, DB → type mappers, site settings
  db.ts               the Prisma client (or null), withFallback(), requireDb()
  env.ts              the only reader of process.env: `env` + `features`
  http.ts             API helpers: client IP, IP hashing, same-origin, JSON parsing, errors
  markdown.ts         the safe Markdown parser (no HTML ever)
  openapi.ts          the API's OpenAPI document
  og.tsx              share-card drawing
  cron.ts             who may run the scheduled jobs (CRON_SECRET, compared in constant time)
  rate-limit.ts       in-memory rate limiter
  security/csp.ts     the Content-Security-Policy, with why each source is allowed
  status/             status checks: what to check, one check, uptime math, history, getStatus(); the products'
                      own maintenance (maintenance.ts, v1.6)
  site-nav.ts         the navigation, in one list (and the Facebook page the © lines link to)
prisma/               schema.prisma and seed.ts
scripts/              one-off tools (icon generator)
tests/                test helpers
workers/horyezon-live/ the Museum Room's live server (a Cloudflare Worker, its own package.json; not part of the
                      site's build, tsc or tests)
Docs/                 plan, progress timeline, user training
.github/workflows/    ci.yml (checks on every push), status-check.yml (every 30 minutes)
vercel.json           region (sin1) and the daily cron
docker-compose.yml    the local Postgres
public/brand/         the original logo
public/fonts/         Space Grotesk .ttf (share cards, museum signs)
```

## Lighthouse notes

**v1.0 sweep** (Lighthouse 12.8.2, mobile, production build, every public page; the visitor count's request blocked so runs aren't counted):

| Page | Performance | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | 98 | 100 | 100 | 100 |
| `/work` | 97 | 100 | 100 | 100 |
| `/work/kalamari-arts` | 96 | 100 | 100 | 100 |
| `/work/kalamari-arts/releases` (199 releases, pages) | 97 | 100 | 100 | 100 |
| `/log` (pages and dates) | 97–98 | 100 | 100 | 100 |
| `/about` | 98 | 100 | 100 | 100 |
| `/contact` | 96 | 100 | 100 | 100 |
| `/play`, `/play/guess-logo` | 97 | 100 | 100 | 100 |
| `/gear`, `/merch`, `/status`, `/museum` | 98 | 100 | 100 | 100 |

Fixed in the sweep:

- the pager's "Newer" on the first page (drawn faint) failed contrast, so it's now kept for the layout but not drawn;
- metadata in the `<head>` for every visitor (`htmlLimitedBots: /.*/` in `next.config.ts`). Pages that read their address (`/log`, the release notes) otherwise had their description streamed in after the first bytes, which Lighthouse saw on some runs and not others.

**v1.7 (the work cards' clips):** `/` 96–97 and `/work` 96, Accessibility, Best Practices and SEO 100, CLS 0. A clip starts loading only after the page's own load and a moment's quiet; starting it at once had cost `/work` five points on the simulated phone.

**Known (not scored):** those same address-driven pages are sent with `Cache-Control: no-store` by Next, so the browser's back/forward cache doesn't keep them. Back still works; it asks the server again.

Earlier measurements, two runs each (v0.3 onwards):

| Page | Performance | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | 98 | 100 | 100 | 100 |
| `/work/kalamari-arts` | 98–99 | 100 | 100 | 100 |
| `/contact` | 98 | 100 | 100 | 100 |
| `/log` | 98 | 100 | 100 | 100 |
| `/museum` (v0.5, before entering) | 98 | 100 | 100 | 100 |
| `/museum` with multiplayer on and "Enter in landscape" (v1.2, before entering; `/about` beside it 97 / 97) | 96–98 | 100 | 100 | 100 |
| `/` and `/museum` with the footer's new links and the room's tools (v1.3) | 96–97 | 100 | 100 | 100 |
| `/play`, `/play/pipeline-fix` (v0.6) | 98 | 100 | 100 | 100 |
| `/play` with eight preview reels, `/play/guess-logo`, `/play/pick-stack` (v0.11) | 98 | 100 | 100 | 100 |
| `/gear`, `/about` with its Gear section (v0.12) | 98 | 100 | 100 | 100 |
| `/`, `/about` with the Ask Rye button (v0.7) | 98 | 100 | 100 | 100 |
| `/`, `/status` with live checks, the CSP and the footer status (v0.8) | 98 | 100 | 100 | 100 |
| `/` with the two turning rings (v0.9, three runs) | 98 | 100 | 100 | 100 |
| `/` with the Entrance off (v0.10, three runs) | 98 | 100 | 100 | 100 |
| `/` with the Entrance Splash on (v0.10) | 89 | 100 | 100 | 100 |

What was changed to get there:

- the stylesheet is inlined (`experimental.inlineCss`), which removed a render-blocking request;
- link names now start with their visible text (WCAG 2.5.3);
- Vercel Analytics loads only on Vercel, so local runs have no console errors.

**Known exception (v0.10):** with the Entrance Splash on, the home page's Speed Index reads 7.7 s, because the large turning logo keeps the screen changing for the whole trace. The page itself is as fast as without it (the splash text is the first paint). The Entrance is off by default, and visitors who ask for reduced motion see the logo still.

**Open:** the simulated LCP is 2.2–2.3s. The observed LCP is about 50ms, painted with the first frame. The simulation charges the framework's two JS chunks (~100KB) and the two preloaded fonts to the critical path. Leaving Geist Mono out of the preload gained nothing and added a small layout shift, so both stay preloaded. More in Phase 8.

## The logo

The ring is rebuilt as SVG from the original (`public/brand/horyezon-logo.jpg`). Its measured geometry and the reason it's drawn the way it is are documented in [`lib/brand.ts`](lib/brand.ts). The React component is [`components/brand/Logo.tsx`](components/brand/Logo.tsx): two rings, each in its own group so each can turn. How they look and move is set in Admin → Logo, and every icon is drawn from the same numbers and settings at request time (see "Logo Studio" above), so there's no icon script to rerun.

## Docs

| File | What it is |
| --- | --- |
| [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md) | The build plan: goals, decisions, design direction, architecture, phases |
| [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md) | What landed, when, and what was decided along the way |
| [`Docs/User_Training.md`](Docs/User_Training.md) | How to use the site and the admin, written for non-coders |
| [`CLAUDE.md`](CLAUDE.md) | Rules for Claude Code sessions in this repo |

## License

Code: Apache-2.0 (see [`LICENSE`](LICENSE)). The Horyezon name, logo and the product names are not licensed: see [`NOTICE`](NOTICE).
