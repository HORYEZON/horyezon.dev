import { describe, expect, it } from "vitest";
import { hintsFromHeaders, parseDevice, sanitizeHints } from "./device";

const ANDROID_FROZEN =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const WINDOWS_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const CHROME_BRANDS = [
  { brand: "Google Chrome", version: "131.0.6778.86" },
  { brand: "Chromium", version: "131.0.6778.86" },
  { brand: "Not_A Brand", version: "24.0.0.0" },
];

describe("parseDevice", () => {
  it("reads an iPhone from its user-agent alone", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(parseDevice(ua)).toEqual({ browser: "Safari 17.5", os: "iOS 17.5", deviceType: "phone", deviceModel: "iPhone" });
  });

  it("doesn't believe Chrome's frozen Android line without hints", () => {
    expect(parseDevice(ANDROID_FROZEN)).toEqual({ browser: "Chrome 131", os: "Android", deviceType: "phone", deviceModel: null });
  });

  it("takes the real Android version and the phone's model from Client Hints", () => {
    const hints = { platform: "Android", platformVersion: "14.0.0", model: "SM-S918B", mobile: true, browsers: CHROME_BRANDS };
    expect(parseDevice(ANDROID_FROZEN, hints)).toEqual({ browser: "Chrome 131", os: "Android 14", deviceType: "phone", deviceModel: "SM-S918B" });
  });

  it("reads Samsung Internet and an unfrozen model from the user-agent", () => {
    const ua =
      "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
    expect(parseDevice(ua)).toMatchObject({ browser: "Samsung Internet 25", os: "Android 14", deviceModel: "SAMSUNG SM-S918B" });
  });

  it("tells Windows 11 from Windows 10 by the hinted platform version", () => {
    expect(parseDevice(WINDOWS_CHROME).os).toBe("Windows");
    expect(parseDevice(WINDOWS_CHROME, { platform: "Windows", platformVersion: "15.0.0", browsers: CHROME_BRANDS }).os).toBe("Windows 11");
    expect(parseDevice(WINDOWS_CHROME, { platform: "Windows", platformVersion: "10.0.0" }).os).toBe("Windows 10");
  });

  it("names a Chromium browser by its own brand, not Chrome's", () => {
    const browsers = [
      { brand: "Microsoft Edge", version: "131" },
      { brand: "Chromium", version: "131" },
      { brand: "Not_A Brand", version: "24" },
    ];
    expect(parseDevice(WINDOWS_CHROME, { platform: "Windows", browsers }).browser).toBe("Edge 131");
  });

  it("shows a Mac as plain macOS, and an iPad asking for the desktop site as an iPad", () => {
    expect(parseDevice(MAC_SAFARI)).toEqual({ browser: "Safari 18.1", os: "macOS", deviceType: "computer", deviceModel: "Mac" });
    expect(parseDevice(MAC_SAFARI, { touchPoints: 5 })).toMatchObject({ os: "iPadOS", deviceType: "tablet", deviceModel: "iPad" });
  });

  it("names in-app browsers", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.40.104;]";
    expect(parseDevice(ua).browser).toBe("Facebook app");
  });

  it("knows nothing from nothing", () => {
    expect(parseDevice(null)).toEqual({ browser: null, os: null, deviceType: null, deviceModel: null });
  });
});

describe("hintsFromHeaders", () => {
  it("reads the low-entropy hints every Chromium request carries", () => {
    const headers = new Headers({
      "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
      "sec-ch-ua-platform": '"Android"',
      "sec-ch-ua-mobile": "?1",
    });
    expect(hintsFromHeaders(headers)).toEqual({
      platform: "Android",
      mobile: true,
      browsers: [
        { brand: "Google Chrome", version: "131" },
        { brand: "Chromium", version: "131" },
        { brand: "Not_A Brand", version: "24" },
      ],
    });
  });

  it("is null when the browser sends none (Safari, Firefox)", () => {
    expect(hintsFromHeaders(new Headers())).toBeNull();
  });
});

describe("sanitizeHints", () => {
  it("keeps only the expected keys and bounds every value", () => {
    const raw = JSON.stringify({
      platform: "Android",
      model: "x".repeat(100),
      touchPoints: 99,
      extra: "<script>",
      browsers: Array.from({ length: 9 }, (_, i) => ({ brand: `B${i}`, version: "1" })),
    });
    const hints = sanitizeHints(raw);
    expect(hints).not.toHaveProperty("extra");
    expect(hints?.model).toHaveLength(64);
    expect(hints?.touchPoints).toBe(20);
    expect(hints?.browsers).toHaveLength(6);
  });

  it("drops anything that isn't a small JSON object", () => {
    for (const raw of ["not json", "x".repeat(2001), null, 42, "\"text\""]) expect(sanitizeHints(raw)).toBeNull();
  });
});
