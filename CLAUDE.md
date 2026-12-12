# horyezon.dev — Claude instructions

The brand site of Horyezon Indie Solutions Inc. and the portfolio of John Ryan Briz.
Build plan and every decision so far: `Docs/Horyezon_Portfolio_Plan.md`. Read the sections a task touches before coding.
Progress and version numbers: `Docs/Progress_Timeline.md`.

## Shared Horyezon rules
@../claude-instructions/reply-language.md
@../claude-instructions/answer-questions-dont-fix-unasked.md
@../claude-instructions/ask-with-choices.md
@../claude-instructions/small-change-light-process.md
@../claude-instructions/no-deploy-wait.md
@../claude-instructions/delete-worktrees-after-ship.md
@../claude-instructions/plan-file-naming.md
@../claude-instructions/destructive-git-guardrail.md
@../claude-instructions/pre-push-checks.md
@../claude-instructions/per-task-delivery-workflow.md
@../claude-instructions/parallel-sessions-commit-scope.md
@../claude-instructions/swagger-update-rule.md
@../claude-instructions/shared-form-primitives.md
@../claude-instructions/modal-scroll-lock.md
@../claude-instructions/lighthouse-100.md
@../claude-instructions/media-on-r2.md
@../claude-instructions/repo-conventions.md

## Where horyezon.dev differs from the shared rules
- **Database: Neon, not Supabase, and not set up yet.** With no `DATABASE_URL`, the whole public site runs on the built-in content in `content/`. Once the owner connects Neon, `DATABASE_URL` is production, and database-is-production.md applies to it: confirm before `yarn db:push`.
- **Pre-push checks:** `yarn check`, which runs `tsc --noEmit`, `next lint`, `vitest run` and `next build`.
- **Git:** there is no GitHub remote until the owner creates `HORYEZON/horyezon.dev`. Until then each phase goes on its own `<name>-MMDDYY` branch, merged into local `main`. Never force-push.
- **Release notes:** there's no `yarn release-note` here. The site's own **Ship log** is the "what's new" list. After launch, a visitor-facing change gets a *draft* Ship log entry (Admin → Ship log, `published: false`), and the owner publishes it. Until Neon is set up, write the draft in `Docs/ship-log.md` instead (the owner, 12/06/26); they move into the admin once it is.
- **Versions:** take the next number from the top entry of `Docs/Progress_Timeline.md` (phases are v0.1 → v1.0).
- **Font picker:** none, so shared-font-selection.md doesn't apply. The museum's 3D signs use Space Grotesk `.ttf` from scriptovernovel.music.

## horyezon.dev rules
1. **Env:** only `lib/env.ts` reads `process.env`. Use `env.*` for values and `features.*` for "is it configured?".
2. **Content:** pages read through the getters in `lib/content/`, never Prisma directly. Every getter falls back to the built-in content when there's no database or it errors. **The public site must never go down because of the database.**
3. **Admin CRUD** is generated from `lib/admin/resources.ts`. A new field goes in the Prisma model, that resource entry and `content/` (the defaults).
4. **Porting:** `../kalamari.arts`, `../scriptovernovel.music` and `../kstudio` are READ-ONLY references. Copy and adapt, say where the code came from in the file's header comment, and remove their branding.
5. **Comments:** every file starts with a header comment (what it is, who uses it, anything surprising). Comments explain *why*. The owner reads this code to learn it, so clarity beats cleverness.
6. **WebGL:** you can't see 3D output directly. Check the Museum Room with `yarn build && yarn start` plus a headless-Chrome screenshot, then give the owner a short manual test checklist.
7. **Ask the owner first** before creating or changing cloud resources (Neon, R2, Vercel, DNS, GitHub), adding a paid service, or deviating from the plan doc.
8. **Network on this machine:** Node needs `NODE_USE_SYSTEM_CA=1` for `yarn install` and for `next build` (Google Fonts). Without it, both fail with "unable to get local issuer certificate". Vercel doesn't need it.
