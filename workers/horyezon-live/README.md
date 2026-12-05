# horyezon-live

The Museum Room's multiplayer server: a Cloudflare Worker with one **Durable Object** for the room. Every visitor in the Museum Room keeps one WebSocket open to it; it tells everyone who is there, where they walk, and what they say in the chat.

It's a copy of kalamari.arts' `workers/museum-live`, trimmed to one site (`horyezon`). The owner chose a Worker of its own (12/05/26) so kalamari's stays untouched; both fit in the same free Cloudflare account.

- `src/index.ts`: the front door. `GET /health`, `GET /ws/horyezon/museum?t=<token>` (a visitor), `POST /admin/horyezon/museum` (the site's admin calls, signed).
- `src/museum.ts`: the Durable Object (`MuseumLive`), with the WebSocket Hibernation API, so a quiet room costs nothing.
- `src/env.ts`: the binding and the site's secret.
- Shared with the site (bundled from `../../lib/museum/live/`): `config.ts` (the admin's settings), `filter.ts` + `defaultWords.ts` (blocked words become `#`s), `profile.ts` (names and looks), `protocol.ts` (the messages) and `token.ts` (the signatures).

## What it enforces

Everything a visitor sends is checked here, where it can't be skipped: a token signed by the site (one hour, tied to the visitor's anonymous cookie), at most 4 tabs per network, the admin's cap, names and looks whitelisted, chat cut to 140 characters, slowed (the admin's slow mode, 5 lines per 15 s, the same line twice dropped) and filtered: every blocked word and link shows as one `#` per letter. Moves are capped at 12 a second. A removed visitor can't rejoin for 30 minutes. Chat lines carry a signature, so a report sent to the site can only quote what was really said. Nothing is stored except the settings and the removals.

## Run it locally

```bash
cd workers/horyezon-live
npm install                            # on this Mac: NODE_USE_SYSTEM_CA=1 npm install
cp .dev.vars.example .dev.vars         # local secret, never committed
npx wrangler dev --port 8787 --ip 127.0.0.1
```

Point the site at it with `MUSEUM_LIVE_URL=http://127.0.0.1:8787` and `MUSEUM_LIVE_SECRET=` the value from `.dev.vars`, then build and start the site. `npm run check` type-checks the Worker.

## Deploy it (once, by the owner)

1. `cd workers/horyezon-live && npm install`
2. `npx wrangler login`: opens Cloudflare in the browser; use the account that has R2. (The first deploy also asks for a free `*.workers.dev` subdomain if the account has none.)
3. `npx wrangler deploy`: prints the address, e.g. `https://horyezon-live.<subdomain>.workers.dev`.
4. Make a long random password (`openssl rand -hex 32`) and run `npx wrangler secret put SECRET_HORYEZON`, pasting it in.
5. In Vercel → horyezon.dev → Settings → Environment Variables: `MUSEUM_LIVE_URL` = the address from step 3, `MUSEUM_LIVE_SECRET` = the password from step 4. Redeploy (the address also goes into the site's Content-Security-Policy at build time).
6. Admin → Multiplayer: switch **Multiplayer** on and save.

Optional: `ORIGINS_HORYEZON` in `wrangler.toml` (e.g. `https://horyezon.dev`) limits which pages may connect; empty allows any page (the token is still required).

## Costs

Workers Free plan: 100,000 requests and 13,000 GB-s a day. Incoming WebSocket messages count 20 to a request, outgoing ones are free, and a hibernating Object costs nothing: an evening with 20 visitors is well inside the free allowance. Past a daily allowance, requests fail until 00:00 UTC; nothing is billed unless the account is upgraded to Workers Paid. Logs are off.
