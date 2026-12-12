// Shared helpers for the local e2e checks (local only).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("/Users/jbriz/.npm/_npx/705bc6b22212b352/node_modules/playwright");

export const BASE = process.env.BASE ?? "http://localhost:3240";
// fileURLToPath, not .pathname: the folder has spaces, which .pathname leaves as %20.
export const OUT = fileURLToPath(new URL("./out/", import.meta.url));

/** `gpu`: Chrome's own canvas, for timings; otherwise SwiftShader, as the museum checks used. */
export async function launch({ gpu = false } = {}) {
  return chromium.launch({
    channel: "chrome",
    headless: true,
    args: gpu
      ? ["--autoplay-policy=no-user-gesture-required"]
      : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
  });
}

/** A page with the intro splash already seen. */
export async function newPage(browser, { mobile = false, viewport } = {}) {
  const context = await browser.newContext({
    viewport: viewport ?? (mobile ? { width: 390, height: 844 } : { width: 1366, height: 820 }),
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    acceptDownloads: true,
  });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem("kalamari-intro-shown", "1");
    } catch {}
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("  [pageerror]", error.message));
  return { context, page };
}

export function check(label, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

/** Opens the studio on a new graffiti piece of this wall, from the Graffiti tab. */
export async function newGraffiti(page, background = "white") {
  await page.goto(`${BASE}/gallery/draw?tab=graffiti`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-graffiti-panel]", { timeout: 60_000 });
  await page.locator(`[data-new-wall="${background}"]`).click();
  await studioReady(page);
}

export async function studioReady(page) {
  await page.locator('[role="dialog"][aria-label^="Draw with Kalamari"]').waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => {
    const done = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Done");
    return done && !done.disabled;
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(300);
}
