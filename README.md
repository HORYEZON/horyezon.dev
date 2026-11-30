# horyezon.dev

The brand site of **Horyezon Indie Solutions Inc.** and the portfolio of **John Ryan Briz**, senior full-stack AI engineer. It covers the products with full case studies, a 3D **Museum Room** whose doors open onto each live product, an **Arcade** of DevOps-themed games, the **Ask Ryan** AI assistant, a live **status page**, and a **Ship log** of every release, all run from an admin dashboard.

![Next.js](https://img.shields.io/badge/Next.js_15-black?style=flat&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat&logo=prisma)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat&logo=neon&logoColor=black)
![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-F38020?style=flat&logo=cloudflare&logoColor=white)

> **Status:** v0.1, Phase 0 (foundation) of the build plan. The full plan, the design research and every decision so far are in [`Docs/Horyezon_Portfolio_Plan.md`](Docs/Horyezon_Portfolio_Plan.md), and what has landed is in [`Docs/Progress_Timeline.md`](Docs/Progress_Timeline.md).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router) · React 19 · TypeScript (strict) |
| Styling | Tailwind CSS 3 over CSS-variable design tokens (`app/globals.css`), dark by default |
| Fonts | Geist and Geist Mono (next/font, self-hosted at build) |
| Database | Neon Postgres via Prisma 7 + `@prisma/adapter-pg` *(Phase 1)* |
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

## Project structure

```
app/                  routes only (pages, layouts, API handlers, icons)
components/brand/     the logo
lib/                  logic, one folder per area
  brand.ts            the ring's geometry and colours (logo, icons, OG cards)
  env.ts              the only reader of process.env: `env` + `features`
  utils.ts            small helpers (cn, slugify, dates)
scripts/              one-off tools (icon generator)
tests/                test helpers
Docs/                 plan, progress timeline, user training
public/brand/         the original logo
public/icons/         generated app icons
```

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
