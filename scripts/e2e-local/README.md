# Local browser checks for v1.6 (work in progress)

Throwaway harness scripts from the MacBook session of 12/06/26, kept so v1.6 can be finished on another machine.
They are not part of the app and can be deleted once v1.6 ships.

- `hz1-login.mjs`: the v1.6 checks (two-factor enrolment, the pending-secret guard, the PIN and its lock, the email code, Android Client Hints, the full list). 26 passed; 3 failed on the test itself:
  - psql concatenates booleans as `true`/`false`, not `t`/`f`: change the expected strings in the three `sql(...)` checks;
  - the email-code helper runs `lib/login-codes.ts` through `tsx`, and `lib/db.ts` imports `server-only`: run it with `NODE_OPTIONS=--conditions=react-server`.
- `common.mjs`: shared helpers. Its Playwright path (`/Users/jbriz/.npm/_npx/…`) is the Mac's: on Windows run `npm i -D playwright` in this folder and import it normally.

**How the run was set up:**
- A Docker Postgres `hz-login-db` on port 55437, built from `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`.
- `yarn build`, then `next start -p 3243`, with these env vars:
  - `DATABASE_URL` / `DIRECT_URL` pointing at that database;
  - `ADMIN_EMAIL=e2e-admin@local.test`;
  - `ADMIN_PASSWORD_HASH`, from `hashPassword("e2e-local-password-only")`;
  - `AUTH_SECRET=local-test-secret-not-for-production-use-0001`;
  - `GMAIL_USER` / `GMAIL_APP_PASSWORD` set to dummies, so "Email a code" shows; the test stubs the route;
  - `AUTH_URL=http://localhost:3243` and `AUTH_TRUST_HOST=true`.
