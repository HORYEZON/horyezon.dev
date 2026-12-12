// horyezon.dev v1.6 — two-factor (new here), the personal PIN, the email code, "Try another way" and the
// sign-in history, on a local production build (port 3243) against hz-login-db (port 55437).
import { execSync } from "node:child_process";
import { writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { OUT, check, launch } from "./common.mjs";

const BASE = "http://localhost:3243";
const WT = "/Users/jbriz/Documents/GitHub/0 Horyezon Indie Solutions/horyezon.dev-login-security";
const LOCAL_DB = "postgresql://postgres:e2e@localhost:55437/hz";
const AUTH_SECRET = "local-test-secret-not-for-production-use-0001";
const require = createRequire(`${WT}/package.json`);
const { generate } = require("otplib");
const EMAIL = "e2e-admin@local.test";
const PASSWORD = "e2e-local-password-only";

const sql = (q) => execSync(`docker exec -i hz-login-db psql -U postgres -d hz -tA -q`, { input: q }).toString().trim();
function issueEmailCode() {
  const file = `${WT}/scripts/zz-issue-code.ts`;
  writeFileSync(file, `import { issueLoginCode } from "@/lib/login-codes";\nimport { requireDb } from "@/lib/db";\nissueLoginCode({ id: null, email: "${EMAIL}" }, "email", null).then((r) => { console.log(JSON.stringify(r)); return requireDb().$disconnect(); });\n`);
  try {
    const out = execSync(`npx tsx scripts/zz-issue-code.ts`, { cwd: WT, env: { ...process.env, DATABASE_URL: LOCAL_DB, DIRECT_URL: LOCAL_DB, AUTH_SECRET, NODE_OPTIONS: "--conditions=react-server" } }).toString();
    return JSON.parse(out.trim().split("\n").pop());
  } finally {
    rmSync(file, { force: true });
  }
}

sql(`delete from "AdminSecurity"`);
sql(`delete from "LoginEvent"`);
sql(`delete from "LoginCode"`);

const QC = { "x-vercel-ip-city": "Quezon%20City", "x-vercel-ip-country": "PH", "x-vercel-ip-timezone": "Asia/Manila", "x-forwarded-for": "203.0.113.7" };
const browser = await launch({ gpu: true });
const errors = [];
let rotate = false;
let nextIp = 20;
async function freshPage(headers = QC, viewport = { width: 1280, height: 860 }) {
  const context = await browser.newContext({ viewport, extraHTTPHeaders: headers });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return { context, page };
}
async function maybeRotate(page) {
  if (rotate) await page.setExtraHTTPHeaders({ ...QC, "x-forwarded-for": `203.0.113.${nextIp++}` });
}
async function passwordStep(page, expectCode = true) {
  await maybeRotate(page);
  await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded" });
  await page.locator("#email").fill(EMAIL);
  await page.locator("#password").fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  if (expectCode) await page.locator("#code").waitFor({ timeout: 30_000 });
}
async function submitSecond(page) {
  await maybeRotate(page);
  await page.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !location.pathname.startsWith("/admin/login") || document.querySelector('[role="alert"]'), null, { timeout: 30_000 });
  await page.waitForTimeout(500);
}
const alertText = (page) => page.locator('[role="alert"]').first().textContent().catch(() => null);
async function wrongCode(page) {
  await page.locator("#code").fill("000000");
  await submitSecond(page);
}
const signedIn = (page) => page.waitForURL((url) => url.pathname.startsWith("/admin") && !url.pathname.startsWith("/admin/login"), { timeout: 30_000 }).then(() => true).catch(() => false);

let secret = "";
let recovery = "";

// ── A. Two-factor off: the password alone signs in (no second step) ──
{
  const { context, page } = await freshPage();
  await passwordStep(page, false);
  check("two-factor off: the password alone signs in", await signedIn(page));

  // ── B. Turn two-factor on from Admin → Security ──
  await page.goto(`${BASE}/admin/security`, { waitUntil: "domcontentloaded" });
  const card = page.locator("[data-totp-card]");
  await card.waitFor({ timeout: 30_000 });
  check("Security says two-factor is off", (await card.innerText()).includes("Two-factor authentication is off"));
  await card.getByRole("button", { name: "Turn on two-factor" }).click();
  await card.locator("code").waitFor({ timeout: 15_000 });
  secret = (await card.locator("code").textContent()).trim();
  check("the setup shows a QR code and its key", (await card.locator('img[alt^="QR code"]').count()) === 1 && /^[A-Z2-7]{32}$/.test(secret), secret.length);
  check("…and says to scan it on both phones now", (await card.innerText()).includes("Two phones?"));
  check("while pending, two-factor isn't on yet", sql(`select "totpEnabled" || '/' || ("totpPendingSecret" is not null) from "AdminSecurity"`) === "false/true");
  await page.screenshot({ path: `${OUT}hz1-1-enrol.png`, fullPage: true });
  await card.getByLabel("The 6-digit code from your app").fill(await generate({ secret }));
  await card.getByRole("button", { name: "Confirm" }).click();
  await card.locator("[data-recovery-codes] li").first().waitFor({ timeout: 15_000 });
  const codes = await card.locator("[data-recovery-codes] li").allTextContents();
  recovery = codes[0];
  check("10 recovery codes, shown once", codes.length === 10 && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(recovery), codes.length);
  check("two-factor is on, with that secret; 10 scrypt hashes kept", sql(`select "totpEnabled" || '/' || ("totpSecret" = '${secret}') || '/' || cardinality("totpRecoveryCodes") || '/' || ("totpRecoveryCodes"[1] like 'scrypt:%') from "AdminSecurity"`) === "true/true/10/true");
  await card.getByRole("button", { name: "I've saved them" }).click();

  // ── C. Starting a new enrolment doesn't break the phone already set up ──
  const restart = await page.evaluate(async () => (await fetch("/api/admin/security/totp/setup", { method: "POST" })).status);
  check("a second setup only makes a pending secret", restart === 200 && sql(`select ("totpSecret" = '${secret}') || '/' || ("totpPendingSecret" <> '${secret}') from "AdminSecurity"`) === "true/true");
  const viaKey = await page.evaluate(async () => (await fetch("/api/admin/security/pin", { method: "POST", headers: { "x-api-key": "anything", "Content-Type": "application/json" }, body: JSON.stringify({ pin: "482915", password: "x" }) })).status);
  check("an API key can never change security settings", viaKey === 403);
  await context.close();
}

// ── D. Two-factor on: the old phone still works; no PIN yet ──
rotate = true;
{
  const { context, page } = await freshPage();
  await passwordStep(page);
  for (let i = 0; i < 3; i++) await wrongCode(page);
  check("three wrong codes say so", /Invalid authenticator or recovery code/.test((await alertText(page)) ?? ""), await alertText(page));
  check("no PIN set: no PIN button", (await page.getByRole("button", { name: "Use personal PIN instead" }).count()) === 0);
  await page.getByRole("button", { name: "Try another way" }).click();
  const ways = await page.locator("[data-other-ways]").innerText();
  check("Try another way: the masked email code and the recovery note", /Email a code to e•••@local\.test/.test(ways) && /recovery code/.test(ways), ways.replace(/\n/g, " | "));
  await page.locator("#code").fill(await generate({ secret }));
  await submitSecond(page);
  check("the first phone's code still signs in after a second setup was started", await signedIn(page));

  // ── E. Set the PIN ──
  await page.goto(`${BASE}/admin/security`, { waitUntil: "domcontentloaded" });
  const pinCard = page.locator("[data-pin-card]");
  await pinCard.waitFor({ timeout: 30_000 });
  await pinCard.getByRole("button", { name: "Set a PIN" }).click();
  const save = pinCard.locator('form button[type="submit"]');
  for (const [pin, says] of [["111111", "Not the same digit"], ["123456", "Not a straight run"], ["12345", "Use 6 to 8 digits."]]) {
    await page.locator("#new-pin").fill(pin);
    check(`"${pin}" refused`, (await pinCard.innerText()).includes(says) && (await save.isDisabled()));
  }
  await page.locator("#new-pin").fill("482915");
  await page.locator("#confirm-pin").fill("482915");
  await page.locator("#pin-password").fill("not-the-password");
  await save.click();
  await page.waitForTimeout(1500);
  check("the wrong password is refused", sql(`select "pinHash" is null from "AdminSecurity"`) === "t");
  await page.locator("#pin-password").fill(PASSWORD);
  await save.click();
  await pinCard.getByText("A personal PIN is set").waitFor({ timeout: 15_000 });
  const stored = sql(`select "pinHash" from "AdminSecurity"`);
  check("the PIN is an scrypt hash, never itself", stored.startsWith("scrypt:32768:") && !stored.includes("482915"));
  await page.screenshot({ path: `${OUT}hz1-2-security.png`, fullPage: true });
  await context.close();
}

// ── F. The PIN at sign-in: offered after 3 wrong codes; 5 wrong lock it ──
{
  const { context, page } = await freshPage();
  await passwordStep(page);
  for (let i = 0; i < 2; i++) await wrongCode(page);
  check("after 2 wrong codes, no PIN button yet", (await page.getByRole("button", { name: "Use personal PIN instead" }).count()) === 0);
  await wrongCode(page);
  check("after the 3rd: Use personal PIN instead", (await page.getByRole("button", { name: "Use personal PIN instead" }).count()) === 1);
  await page.screenshot({ path: `${OUT}hz1-3-pin-offered.png` });
  await page.getByRole("button", { name: "Use personal PIN instead" }).click();
  for (let i = 1; i <= 4; i++) {
    await page.locator("#pin").fill("000111");
    await submitSecond(page);
    const left = 5 - i;
    check(`wrong PIN ${i}: ${left} left`, ((await alertText(page)) ?? "").includes(`${left} ${left === 1 ? "try" : "tries"} left`), await alertText(page));
  }
  await page.locator("#pin").fill("000111");
  await submitSecond(page);
  check("the 5th locks it", /locked for 15 minutes/.test((await alertText(page)) ?? ""));
  await page.locator("#pin").fill("482915");
  await submitSecond(page);
  check("the right PIN is refused while locked", page.url().includes("/admin/login"));
  await page.getByRole("button", { name: "Try another way" }).click();
  await page.locator("[data-other-ways]").getByRole("button", { name: /Authenticator app/ }).click();
  await page.locator("#code").fill(await generate({ secret }));
  await submitSecond(page);
  check("while locked, the authenticator still signs in", await signedIn(page));
  await context.close();
}

// ── G. After the lock: the PIN signs in ──
sql(`update "AdminSecurity" set "pinLockedUntil" = now() - interval '1 minute'`);
{
  const { context, page } = await freshPage();
  await passwordStep(page);
  for (let i = 0; i < 3; i++) await wrongCode(page);
  await page.getByRole("button", { name: "Use personal PIN instead" }).click();
  await page.locator("#pin").fill("482915");
  await submitSecond(page);
  check("the right PIN signs in", await signedIn(page));
  check("the history says pin", sql(`select method || '/' || outcome from "LoginEvent" order by "createdAt" desc limit 1`) === "pin/succeeded");
  await context.close();
}

// ── H. The email code (route stubbed in the browser; the code issued in the DB) ──
{
  const { context, page } = await freshPage();
  await page.route("**/api/auth/email-code", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, sentTo: "e•••@local.test", expiresInMinutes: 10 }) }));
  await passwordStep(page);
  await page.getByRole("button", { name: "Try another way" }).click();
  await page.locator("[data-other-ways]").getByRole("button", { name: /Email a code/ }).click();
  await page.getByText(/We emailed a code to e•••@local\.test/).waitFor({ timeout: 10_000 });
  const issued = issueEmailCode();
  check("a code is issued", issued.ok && /^\d{6}$/.test(issued.code));
  await page.locator("#email-code").fill(issued.code === "000000" ? "000001" : "000000");
  await submitSecond(page);
  check("a wrong email code: 4 tries left", /4 tries left/.test((await alertText(page)) ?? ""), await alertText(page));
  await page.locator("#email-code").fill(issued.code);
  await submitSecond(page);
  check("the emailed code signs in", await signedIn(page));
  check("the history says email-code", sql(`select method || '/' || outcome from "LoginEvent" order by "createdAt" desc limit 1`) === "email-code/succeeded");
  await context.close();
}

// ── I. Android (Client Hints emulated) ──
rotate = false;
{
  const { context, page } = await freshPage({ ...QC, "x-vercel-ip-city": "Cebu%20City", "x-forwarded-for": "198.51.100.24" }, { width: 412, height: 915 });
  const client = await context.newCDPSession(page);
  await client.send("Emulation.setUserAgentOverride", {
    userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    userAgentMetadata: {
      brands: [{ brand: "Google Chrome", version: "131" }, { brand: "Chromium", version: "131" }],
      fullVersionList: [{ brand: "Google Chrome", version: "131.0.6778.86" }, { brand: "Chromium", version: "131.0.6778.86" }],
      platform: "Android", platformVersion: "14.0.0", architecture: "", model: "SM-S918B", mobile: true,
    },
  });
  await passwordStep(page);
  check("phone: no sideways scroll on the code step", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator("#code").fill(await generate({ secret }));
  await submitSecond(page);
  check("phone: signs in", await signedIn(page));
  const device = sql(`select coalesce("deviceModel",'?') || ' | ' || coalesce(os,'?') || ' | ' || coalesce(browser,'?') || ' | ' || coalesce(city,'?') from "LoginEvent" order by "createdAt" desc limit 1`);
  check("the phone's model and real Android version", device === "SM-S918B | Android 14 | Chrome 131 | Cebu City", device);
  await page.goto(`${BASE}/admin/security`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-history-card]").waitFor({ timeout: 30_000 });
  check("phone: Security has no sideways scroll", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator("[data-history-card]").screenshot({ path: `${OUT}hz1-4-phone-history.png` });
  await context.close();
}

// ── J. The full list ──
rotate = true;
sql(`insert into "LoginEvent" (id, email, outcome, method, reason, ip, city, country, "createdAt")
     select 'seed' || g, 'someone@else.test', 'failed', 'password', 'unknown-account', '192.0.2.' || g, 'Makati City', 'PH', now() - (g || ' hours')::interval from generate_series(1, 25) g`);
{
  const { context, page } = await freshPage();
  await passwordStep(page);
  await page.locator("#code").fill(await generate({ secret }));
  await submitSecond(page);
  await signedIn(page);
  await page.goto(`${BASE}/admin/security/sign-ins`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-sign-in-list]").waitFor({ timeout: 30_000 });
  const total = Number(sql(`select count(*) from "LoginEvent"`));
  check("20 a page", (await page.locator("li[data-sign-in]").count()) === 20, `of ${total}`);
  check("…with 1–20 of N", (await page.locator("body").innerText()).includes(`1–20 of ${total}`));
  await page.getByRole("link", { name: "Failed", exact: true }).click();
  await page.waitForURL(/filter=failed/);
  check("Failed only", (await page.locator('li[data-sign-in="succeeded"]').count()) === 0);
  await page.getByRole("link", { name: "Next →" }).click();
  await page.waitForURL(/page=2/, { timeout: 10_000 }).catch(() => {});
  check("page 2 keeps the filter", page.url().includes("page=2") && page.url().includes("filter=failed"), page.url());
  await page.screenshot({ path: `${OUT}hz1-5-full-list.png`, fullPage: true });

  // ── K. Remove the PIN ──
  await page.goto(`${BASE}/admin/security`, { waitUntil: "domcontentloaded" });
  const pinCard = page.locator("[data-pin-card]");
  await pinCard.getByRole("button", { name: "Remove PIN" }).click();
  await page.locator("#remove-pin-password").fill(PASSWORD);
  await pinCard.locator('form button[type="submit"]').click();
  await pinCard.getByText("No personal PIN yet").waitFor({ timeout: 15_000 });
  check("Remove PIN clears the hash", sql(`select "pinHash" is null from "AdminSecurity"`) === "t");
  await context.close();
}
{
  const { context, page } = await freshPage();
  await passwordStep(page);
  for (let i = 0; i < 3; i++) await wrongCode(page);
  check("no PIN: no button after 3 wrong codes", (await page.getByRole("button", { name: "Use personal PIN instead" }).count()) === 0);
  await page.locator("#code").fill(recovery);
  await submitSecond(page);
  check("a saved recovery code signs in, once", (await signedIn(page)) && sql(`select cardinality("totpRecoveryCodes") from "AdminSecurity"`) === "9");
  await context.close();
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
