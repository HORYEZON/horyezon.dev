import { describe, expect, it, vi } from "vitest";
import { BadRequestError } from "@/lib/http";

vi.mock("@/lib/db", () => ({ db: null, requireDb: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

const { patchSettings } = await import("./settings");

describe("patchSettings", () => {
  it("takes only an object of known sections", async () => {
    await expect(patchSettings([])).rejects.toBeInstanceOf(BadRequestError);
    await expect(patchSettings("assistant")).rejects.toBeInstanceOf(BadRequestError);
    await expect(patchSettings({ assistant: {}, theme: "dark" })).rejects.toThrow("Unknown settings section: theme.");
  });
});
