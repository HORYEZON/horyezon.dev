# Local browser checks for v1.10 (sign-in security)

Throwaway harness scripts, kept in git history so the passkey phase can reuse them. Removed from the tree when v1.10 shipped (12/12/26): restore them with `git checkout <this commit> -- scripts/e2e-local`.

- `hz1-login.mjs`: the v1.10 checks (two-factor enrolment, the pending-secret guard, the PIN and its lock, the email code, Android Client Hints, the full list). **45/45 pass** on 12/12/26.
- `common.mjs`: shared helpers. Its Playwright path (`/Users/jbriz/.npm/_npx/…`) is the Mac's: elsewhere, run `npm i -D playwright` in this folder and import it normally.

**How the run is set up:**
- A Docker Postgres `hz-login-db` on port 55437, built from `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`.
- `yarn build`, then `next start -p 3243`, with these env vars:
  - `DATABASE_URL` / `DIRECT_URL` pointing at that database;
  - `ADMIN_EMAIL=e2e-admin@local.test`;
  - `ADMIN_PASSWORD_HASH`, from `hashPassword("e2e-local-password-only")` (run with `NODE_OPTIONS=--conditions=react-server`);
  - `AUTH_SECRET=local-test-secret-not-for-production-use-0001`;
  - `GMAIL_USER` / `GMAIL_APP_PASSWORD` set to dummies, so "Email a code" shows; the test stubs the route;
  - `AUTH_URL=http://localhost:3243` and `AUTH_TRUST_HOST=true`.
- psql prints booleans joined with `||` as `true`/`false` (a bare boolean as `t`/`f`).
