/**
 * lib/museum/live/live.test.ts — Multiplayer's pure parts: the word filter,
 * the settings, names and looks, the signatures between the site and its live
 * server, and how a report travels through Messages.
 *
 * The Worker runs the same files (workers/horyezon-live bundles them), so
 * these also cover what it enforces. Ported in spirit from kalamari.arts'
 * unit checks for the same code.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_LIVE_CONFIG, LIVE_CAP_MAX, LIVE_WORDS_MAX, NO_LIVE, cleanWordList, publicLiveConfig, sanitizeLiveConfig, splitWords } from "./config";
import { buildWordFilter, censorText } from "./filter";
import { verifyPlayerCookie } from "./player";
import { DEFAULT_LOOK, cleanName, fallbackName, sanitizeLook } from "./profile";
import { cleanChat } from "./protocol";
import { REPORT_TOPIC, reportMessage, reportedVisitor } from "./reports";
import { livePid, signChatLine, signLiveRequest, signLiveToken, verifyChatLine, verifyLiveRequest, verifyLiveToken } from "./token";

const SECRET = "test-secret-for-the-live-server";
const strict = buildWordFilter({ useDefaultWords: true, blockedWords: [], allowedWords: [], hideLinks: true });

describe("the word filter", () => {
  it("hides a blocked word as one # per letter and keeps the rest of the line", () => {
    expect(censorText("you are a gago talaga", strict).text).toBe("you are a #### talaga");
    expect(censorText("what the fuck", strict).text).toBe("what the ####");
  });

  it("catches stretched letters, look-alikes, endings and spaced-out letters", () => {
    expect(censorText("fuuuuck", strict).text).toBe("#######");
    expect(censorText("sh1t", strict).text).toBe("####");
    expect(censorText("bobong", strict).text).toBe("######");
    expect(censorText("g a g o", strict).text).toBe("# # # #");
  });

  it("leaves ordinary words that merely contain a blocked one", () => {
    expect(censorText("a class to assess", strict)).toEqual({ text: "a class to assess", hits: 0 });
  });

  it("hides links, and honours the owner's own lists", () => {
    expect(censorText("go to discord.gg/abc now", strict).text).toBe("go to ############## now");
    const own = buildWordFilter({ useDefaultWords: false, blockedWords: ["pangit ka"], allowedWords: [], hideLinks: false });
    expect(censorText("PANGIT KA talaga", own).text).toBe("###### ## talaga");
    expect(censorText("visit site.com", own).text).toBe("visit site.com");
    const allowed = buildWordFilter({ useDefaultWords: true, blockedWords: [], allowedWords: ["tanga"], hideLinks: true });
    expect(censorText("tanga", allowed).text).toBe("tanga");
  });
});

describe("the settings", () => {
  it("brings numbers into range and cleans the word lists", () => {
    const config = sanitizeLiveConfig({ cap: 5000, slowModeSeconds: 0, blockedWords: ["  Gago ", "gago", "", 42] });
    expect(config.cap).toBe(LIVE_CAP_MAX);
    expect(config.slowModeSeconds).toBe(1);
    expect(config.blockedWords).toEqual(["Gago"]);
  });

  it("keeps fields not sent from the base", () => {
    const base = { ...DEFAULT_LIVE_CONFIG, enabled: true, blockedWords: ["x1"] };
    expect(sanitizeLiveConfig({ chat: false }, base)).toEqual({ ...base, chat: false });
  });

  it("caps a word list and splits a pasted one", () => {
    expect(cleanWordList(Array.from({ length: LIVE_WORDS_MAX + 20 }, (_, i) => `word${i}`))).toHaveLength(LIVE_WORDS_MAX);
    expect(splitWords("one, two\nthree;; four")).toEqual(["one", "two", "three", "four"]);
  });

  it("gives visitors only the switches, and nothing live without the server", () => {
    const on = { ...DEFAULT_LIVE_CONFIG, enabled: true, blockedWords: ["secret"] };
    expect(publicLiveConfig(on, true)).toEqual({ enabled: true, chat: true, bubbles: true, thirdPerson: true, slowModeSeconds: 2 });
    expect(publicLiveConfig(on, false)).toMatchObject({ enabled: false, chat: false, bubbles: false, thirdPerson: true });
    expect(NO_LIVE).toMatchObject({ enabled: false, thirdPerson: false });
    expect(JSON.stringify(publicLiveConfig(on, true))).not.toContain("secret");
  });
});

describe("names, looks and chat text", () => {
  it("cleans a name, and falls back to Visitor and a number", () => {
    expect(cleanName("  Rye\u0000 <b>B.</b> ")).toBe("Rye bB.b");
    expect(cleanName("x")).toBe("");
    expect(fallbackName("abc")).toBe(fallbackName("abc"));
    expect(fallbackName("abc")).toMatch(/^Visitor \d{4}$/);
  });

  it("whitelists every part of a look", () => {
    expect(sanitizeLook({ hair: "mohawk", skin: "red", tag: "#ABCDEF", hat: "crown" })).toEqual({ ...DEFAULT_LOOK, tag: "#abcdef", hat: "crown" });
    expect(sanitizeLook("nonsense")).toEqual(DEFAULT_LOOK);
  });

  it("strips invisible characters from chat and cuts it to 140", () => {
    expect(cleanChat("hi​   there\n")).toBe("hi there");
    expect(Array.from(cleanChat("a".repeat(500)))).toHaveLength(140);
  });
});

describe("the signatures", () => {
  it("issues a token the live server accepts, and refuses a changed or expired one", async () => {
    const exp = Math.floor(Date.now() / 1000) + 60;
    const token = await signLiveToken({ pid: await livePid("player-1", SECRET), s: "horyezon", m: "museum", exp }, SECRET);
    expect(await verifyLiveToken(token, SECRET)).toMatchObject({ s: "horyezon", m: "museum" });
    expect(await verifyLiveToken(token, "another-secret-entirely")).toBeNull();
    expect(await verifyLiveToken(`${token.slice(0, -2)}xx`, SECRET)).toBeNull();
    expect(await verifyLiveToken(token, SECRET, (exp + 1) * 1000)).toBeNull();
  });

  it("signs the admin's calls with a time that must be recent", async () => {
    const body = JSON.stringify({ action: "status" });
    const header = await signLiveRequest(body, SECRET, 1_000_000);
    expect(await verifyLiveRequest(header, body, SECRET, 1_000_000 + 60_000)).toBe(true);
    expect(await verifyLiveRequest(header, body, SECRET, 1_000_000 + 10 * 60_000)).toBe(false);
    expect(await verifyLiveRequest(header, `${body} `, SECRET, 1_000_000)).toBe(false);
  });

  it("proves a reported chat line was really said, word for word", async () => {
    const line = { mid: "m1", id: "abcdefgh12", name: "Rye", text: "hello", at: 1 };
    const sig = await signChatLine(line, SECRET);
    expect(await verifyChatLine({ ...line, sig }, SECRET)).toBe(true);
    expect(await verifyChatLine({ ...line, text: "hello!", sig }, SECRET)).toBe(false);
  });

  it("refuses a player cookie this site didn't sign", () => {
    expect(verifyPlayerCookie("0123456789abcdef0123456789abcdef.forged", SECRET)).toBeNull();
    expect(verifyPlayerCookie("not-even-close", SECRET)).toBeNull();
  });
});

describe("a report in Messages", () => {
  it("names the line and the visitor, and the inbox finds the visitor again", () => {
    const message = reportMessage({ mid: "line123", id: "visitor42x", name: "Kyla", text: "####", at: Date.UTC(2026, 11, 5, 4, 30) }, "rude", "Museum Room");
    expect(message.email).toBe("");
    expect(message.topic).toBe(`${REPORT_TOPIC} · Rude or bullying`);
    expect(message.body).toContain("Said by: Kyla");
    expect(message.body).toContain("Line id: line123");
    expect(reportedVisitor(message.topic, message.body)).toBe("visitor42x");
  });

  it("finds no visitor in an ordinary message", () => {
    expect(reportedVisitor("Hiring", "Visitor id: visitor42x")).toBeNull();
    expect(reportedVisitor(REPORT_TOPIC, "Visitor id: <script>")).toBeNull();
  });
});
