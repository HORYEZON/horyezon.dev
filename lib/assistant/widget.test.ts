import { beforeEach, describe, expect, it, vi } from "vitest";
import { builtInSite } from "@/content/site";
import type { SiteSettings } from "@/lib/content/site";

vi.mock("./provider", () => ({ isAssistantConnected: vi.fn(() => true) }));

const { isAssistantConnected } = await import("./provider");
const { assistantWidget } = await import("./widget");

function site(assistant: Partial<SiteSettings["assistant"]> = {}, featureOn = true): SiteSettings {
  return { ...builtInSite, features: { ...builtInSite.features, assistant: featureOn }, assistant: { ...builtInSite.assistant, ...assistant } };
}

beforeEach(() => vi.mocked(isAssistantConnected).mockReturnValue(true));

describe("assistantWidget", () => {
  it("isn't shown when switched off, either way", () => {
    expect(assistantWidget(site({}, false))).toBeNull();
    expect(assistantWidget(site({ mode: "off" }))).toBeNull();
  });

  it("takes typed questions in AI mode with a provider", () => {
    expect(assistantWidget(site())?.mode).toBe("ai");
  });

  it("falls back to the saved answers without a key or with a cap of 0", () => {
    vi.mocked(isAssistantConnected).mockReturnValue(false);
    expect(assistantWidget(site())?.mode).toBe("faq");
    vi.mocked(isAssistantConnected).mockReturnValue(true);
    expect(assistantWidget(site({ dailyCap: 0 }))?.mode).toBe("faq");
  });

  it("isn't shown with nothing to say: saved answers only, and none saved", () => {
    expect(assistantWidget(site({ mode: "faq", savedAnswers: [] }))).toBeNull();
    // With the AI on it still shows, even with no saved answers.
    expect(assistantWidget(site({ savedAnswers: [] }))?.questions).toEqual([]);
  });

  it("tells visitors when chats are kept, and for how long", () => {
    expect(assistantWidget(site({ saveTranscripts: false }))?.keepNotice).toBeNull();
    expect(assistantWidget(site({ saveTranscripts: true, retentionDays: 1 }))?.keepNotice).toContain("kept for 1 day ");
    expect(assistantWidget(site({ saveTranscripts: true, retentionDays: 30 }))?.keepNotice).toContain("kept for 30 days");
  });
});
