# horyezon.dev — Timeline & Patch Notes

### Product Versions

- v0.1 → Foundation (build plan Phase 0)
- v0.2 → Content & data *(planned, Phase 1)*
- v0.3 → Public site *(planned, Phase 2)*
- v0.4 → Admin *(planned, Phase 3)*
- v0.5 → Museum Room *(planned, Phase 4)*
- v0.6 → Arcade *(planned, Phase 5)*
- v0.7 → Ask Ryan *(planned, Phase 6)*
- v0.8 → Status & DevOps *(planned, Phase 7)*
- v1.0 → Polish & launch *(planned, Phase 8)*

The plan behind these is [`Horyezon_Portfolio_Plan.md`](Horyezon_Portfolio_Plan.md). A third number is a follow-up (fixes, docs) to the release just below it, not a release of its own.

> **Picking a number:** take it from the **top `##` heading in this file**, not from the last release you remember. Entries go at the top, newest first.

---

## 2026-11-30 — v0.1 Foundation (Phase 0)

The owner, 11/30/26: a personal portfolio named "Horyezon Indie Solutions Inc. (Ryan Briz)" for a senior full-stack AI engineer with a DevOps touch, on Next.js, Tailwind, Neon and Cloudflare R2 (Neon and R2 to be set up later), with clean, commented code, reusing code from the other Horyezon projects where it fits. Their answers to the opening questions are in the plan's §2.

**What landed**

- The plan, [`Horyezon_Portfolio_Plan.md`](Horyezon_Portfolio_Plan.md): goals, decisions, the design research (Vercel Geist, Brittany Chiang, Lee Robinson, Paco Coursey, Rauno Freiberg), architecture, data model, reuse map and the nine phases.
- The repo, on kalamari.arts's stack with every version pinned exactly: next 15.5.22, react 19.2.8, prisma 7.9.1, next-auth 5.0.0-beta.31, three 0.169.0, R3F 9.7.0, drei 10.7.8, zod 3.25.76, plus Vitest 5.0.3 and Vite 8.3.1 (as in KStudio).
  - **yarn 1** with a v1 lockfile. Vercel installs with yarn 1, which ignores a yarn 4 lockfile (the kalamari v6.87 failure). With a v1 lockfile, Vercel builds exactly what was tested.
- **The logo as code.** The ring was measured off the 1080px JPG: two bands (white outside, sky `#7AD6FA` inside), broken from 111.5° to 138.5° by two 6° dashes. It was rebuilt as SVG in [`lib/brand.ts`](../lib/brand.ts) and [`components/brand/Logo.tsx`](../components/brand/Logo.tsx).
  - Light mode turns the white band to ink, and `spin` turns the ring once a minute.
  - The dash lengths are computed per radius instead of using `pathLength`, because librsvg (sharp) ignores `pathLength` and drew the first icons as a closed ring.
  - The inner band reaches 0.25 units under the outer one, which removes the dark anti-aliasing seam between them.
- `yarn icons` (`scripts/generate-icons.ts`) renders `app/icon.svg`, `app/favicon.ico` (16/32/48), `app/apple-icon.png` and the manifest icons (192, 512, maskable) from those numbers.
- **Design tokens** in `app/globals.css`, one set per theme. Dark is the default, on the logo's own black `#040205`, so the mark never sits in a visible box. Every text colour is checked to ≥ 4.5:1 against the background.
  - Tailwind reads them as `bg`, `panel`, `raised`, `fg`, `muted`, `subtle`, `accent`, `accent-text`, `ok`, `warn`, `down` and `line`.
  - Geist and Geist Mono come through next/font.
- The root layout applies the theme before first paint (no flash). `lib/env.ts` is the only reader of `process.env` (`env` plus `features`, for the admin's future setup checklist). `.env.example` documents every variable, and all of them are optional.
- Security headers from day one: `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy` and HSTS. The CSP waits for Phase 7.
- Unit tests for the ring geometry and the helpers. `yarn check` runs tsc, lint, test and build.
- `CLAUDE.md`: imports the shared Horyezon rules from `../claude-instructions/`, says where this repo differs, and lists its own rules. Also `LICENSE` (Apache-2.0) and `NOTICE` (names and logo reserved, Geist under OFL), as in KStudio.

**Decisions made along the way**

- Folder `horyezon.dev`, as the owner named it. `NEXT_PUBLIC_SITE_URL` decides the real domain.
- **Geist for the site's type.** It's Vercel's own face, which fits the "DevOps" brief. There's no font picker on this site, so the shared 26-font catalog doesn't apply. The museum's 3D signs will use Space Grotesk from scriptovernovel.music, since troika can't read `.woff2`.
- **No reCAPTCHA** on the contact form (planned for Phase 2). A honeypot, a minimum fill time and rate limits keep Lighthouse clean.

**Follow-ups**

- On this machine, Node needs `NODE_USE_SYSTEM_CA=1` to reach the npm registry and Google Fonts. Without it, `yarn install` fails with "unable to get local issuer certificate". Vercel isn't affected.
- No GitHub remote yet. The phases merge into local `main` until the owner creates `HORYEZON/horyezon.dev`.
