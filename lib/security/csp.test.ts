/**
 * lib/security/csp.test.ts — the Content-Security-Policy lets the Museum
 * Room's multiplayer socket through, and nothing else new (v1.2).
 */
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, liveSocketOrigin } from "./csp";

const connectSrc = (policy: string) => policy.split("; ").find((directive) => directive.startsWith("connect-src"));

describe("the live server's socket in connect-src", () => {
  it("turns the server's address into its WebSocket origin", () => {
    expect(liveSocketOrigin("https://horyezon-live.example.workers.dev")).toBe("wss://horyezon-live.example.workers.dev");
    expect(liveSocketOrigin("http://127.0.0.1:8787/")).toBe("ws://127.0.0.1:8787");
    expect(liveSocketOrigin("ftp://example.com")).toBeNull();
    expect(liveSocketOrigin("not a url")).toBeNull();
    expect(liveSocketOrigin(undefined)).toBeNull();
  });

  it("allows it only when MUSEUM_LIVE_URL is set", () => {
    const withLive = contentSecurityPolicy({ development: false, preview: false, museumLiveUrl: "https://horyezon-live.example.workers.dev" });
    expect(connectSrc(withLive)).toBe("connect-src 'self' wss://horyezon-live.example.workers.dev");
    expect(connectSrc(contentSecurityPolicy({ development: false, preview: false }))).toBe("connect-src 'self'");
  });
});
