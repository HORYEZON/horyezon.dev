// lib/login-history/hints-client.ts
//
// The browser's own word on its device, for the sign-in history (v1.10,
// kalamari.arts' Docs/Admin_LoginSecurity_120626.md). Chromium browsers (Chrome, Edge,
// Samsung Internet, Opera) answer with the real Android or Windows version,
// the phone's model and their own name, which their user-agent no longer
// carries. Safari and Firefox have no answer; the touch count still tells an
// iPad (which calls itself a Mac) from a Mac. Never throws: a sign-in
// mustn't wait on this or fail because of it.
import type { DeviceHints } from "./types";

interface UADataLike {
  platform?: string;
  mobile?: boolean;
  getHighEntropyValues?: (hints: string[]) => Promise<{
    platform?: string;
    platformVersion?: string;
    model?: string;
    mobile?: boolean;
    fullVersionList?: { brand: string; version: string }[];
  }>;
}

export async function collectDeviceHints(): Promise<DeviceHints> {
  const hints: DeviceHints = {};
  if (typeof navigator === "undefined") return hints;
  hints.touchPoints = navigator.maxTouchPoints ?? 0;
  const uaData = (navigator as Navigator & { userAgentData?: UADataLike }).userAgentData;
  if (!uaData) return hints;
  hints.platform = uaData.platform;
  hints.mobile = uaData.mobile;
  try {
    const values = await uaData.getHighEntropyValues?.(["model", "platformVersion", "fullVersionList"]);
    if (values) {
      hints.platform = values.platform ?? hints.platform;
      hints.platformVersion = values.platformVersion;
      hints.model = values.model;
      hints.mobile = values.mobile ?? hints.mobile;
      hints.browsers = values.fullVersionList?.map(({ brand, version }) => ({ brand, version }));
    }
  } catch {
    // A browser may refuse high-entropy hints; the low ones above still help.
  }
  return hints;
}
