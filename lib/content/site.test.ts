import { describe, expect, it, vi } from "vitest";
import { builtInSite, renamedDefaults } from "@/content/site";
import { followRenamedDefaults, parseSiteSettings, siteSettingsSchema } from "./site";

describe("parseSiteSettings (tolerant read)", () => {
  it("returns the defaults for nothing stored", () => {
    expect(parseSiteSettings(undefined)).toEqual(builtInSite);
    expect(parseSiteSettings({})).toEqual(builtInSite);
    expect(parseSiteSettings("not an object")).toEqual(builtInSite);
  });

  it("keeps saved fields and fills in the rest from the defaults", () => {
    const settings = parseSiteSettings({ person: { title: "Staff AI Engineer" } });
    expect(settings.person.title).toBe("Staff AI Engineer");
    expect(settings.person.name).toBe(builtInSite.person.name);
    expect(settings.seo).toEqual(builtInSite.seo);
  });

  it("shows the new wording where the stored value is still an old default (v1.1: Ask Rye, the new title)", () => {
    const oldAnswer = renamedDefaults.find((rename) => rename.path === "assistant.savedAnswers.*.answer")!.was;
    const stored = {
      person: { title: "Senior Full-Stack AI Engineer" },
      assistant: {
        name: "Ask Ryan",
        // Reordered by the owner: the old answer is no longer first.
        savedAnswers: [builtInSite.assistant.savedAnswers[1], { question: "What does Ryan do?", answer: oldAnswer }],
      },
      entrance: { subtitle: "John Ryan Briz · Senior Full-Stack AI Engineer" },
    };
    const settings = parseSiteSettings(stored);
    expect(settings.assistant.name).toBe("Ask Rye");
    expect(settings.person.title).toBe("Software Full-Stack AI Engineer");
    expect(settings.entrance.subtitle).toBe("John Ryan Briz · Software Full-Stack AI Engineer");
    expect(settings.assistant.savedAnswers[0]).toEqual(builtInSite.assistant.savedAnswers[1]);
    expect(settings.assistant.savedAnswers[1].answer).toBe(builtInSite.assistant.savedAnswers[0].answer);
    // The stored document itself is untouched.
    expect(stored.assistant.name).toBe("Ask Ryan");
  });

  it("keeps anything the owner edited, even when it mentions the old words", () => {
    const settings = parseSiteSettings({ person: { title: "Senior Full-Stack AI Engineer (contract)" }, assistant: { name: "Ask Ryan B." } });
    expect(settings.person.title).toBe("Senior Full-Stack AI Engineer (contract)");
    expect(settings.assistant.name).toBe("Ask Ryan B.");
  });

  it("follows a rename through lists and leaves everything else as it was", () => {
    const renames = [{ path: "socials.*.label", was: "Old", now: "New" }];
    const stored = { socials: [{ label: "Old" }, { label: "Keep" }], seo: { title: "Old" } };
    expect(followRenamedDefaults(stored, renames)).toEqual({ socials: [{ label: "New" }, { label: "Keep" }], seo: { title: "Old" } });
    expect(followRenamedDefaults({ socials: "not a list" }, renames)).toEqual({ socials: "not a list" });
  });

  it("falls back to a section's defaults when it no longer validates", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const settings = parseSiteSettings({
      availability: { status: "maybe" }, // not a known status
      features: { museum: false },
    });
    expect(settings.availability).toEqual(builtInSite.availability);
    expect(settings.features.museum).toBe(false); // valid sections still apply
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("siteSettingsSchema (strict save)", () => {
  it("rejects a social link that isn't a URL", () => {
    const bad = {
      ...builtInSite,
      socials: [{ label: "LinkedIn", url: "linkedin.com/in/me", icon: "linkedin" }],
    };
    expect(siteSettingsSchema.safeParse(bad).success).toBe(false);
  });

  it("turns an empty optional email into null", () => {
    const parsed = siteSettingsSchema.parse({ ...builtInSite, person: { ...builtInSite.person, email: "" } });
    expect(parsed.person.email).toBeNull();
  });

  it("checks the assistant: a model id, a sane cap and retention, at most 12 saved answers", () => {
    const withAssistant = (assistant: Partial<typeof builtInSite.assistant>) =>
      siteSettingsSchema.safeParse({ ...builtInSite, assistant: { ...builtInSite.assistant, ...assistant } }).success;
    expect(withAssistant({})).toBe(true);
    expect(withAssistant({ model: "llama-3.3-70b-versatile" })).toBe(true);
    expect(withAssistant({ model: "gpt 4; drop table" })).toBe(false);
    expect(withAssistant({ dailyCap: -1 })).toBe(false);
    expect(withAssistant({ retentionDays: 0 })).toBe(false);
    const thirteen = Array.from({ length: 13 }, (_, i) => ({ question: `Q${i}?`, answer: "A." }));
    expect(withAssistant({ savedAnswers: thirteen })).toBe(false);
  });
});

describe("the assistant's settings", () => {
  it("are filled in from the defaults for settings saved before it existed", () => {
    const stored = { ...builtInSite } as Record<string, unknown>;
    delete stored.assistant;
    expect(parseSiteSettings(stored).assistant).toEqual(builtInSite.assistant);
  });

  it("keep what was saved and fill in the rest", () => {
    const settings = parseSiteSettings({ assistant: { name: "Ask Horyezon", dailyCap: 50 } });
    expect(settings.assistant.name).toBe("Ask Horyezon");
    expect(settings.assistant.dailyCap).toBe(50);
    expect(settings.assistant.savedAnswers).toEqual(builtInSite.assistant.savedAnswers);
  });

  it("ship with saved answers that link only to this site's pages", () => {
    for (const { answer } of builtInSite.assistant.savedAnswers) {
      for (const [, href] of answer.matchAll(/\]\(([^)]+)\)/g)) expect(href.startsWith("/")).toBe(true);
    }
  });
});

describe("the logo's settings", () => {
  const withLogo = (logo: Partial<typeof builtInSite.logo>) =>
    siteSettingsSchema.safeParse({ ...builtInSite, logo: { ...builtInSite.logo, ...logo } }).success;

  it("take hex colours, sane speeds and the known options only", () => {
    expect(withLogo({})).toBe(true);
    expect(withLogo({ iconBackground: "navy" })).toBe(false);
    expect(withLogo({ outer: { ...builtInSite.logo.outer, seconds: 601 } })).toBe(false);
    const place = { trigger: "always" as const, speed: 1, thickness: null, glow: null };
    expect(withLogo({ places: { ...builtInSite.logo.places, header: { ...place, trigger: "sometimes" as never } } })).toBe(false);
    expect(withLogo({ places: { ...builtInSite.logo.places, hero: { ...place, speed: 30 } } })).toBe(true); // up to 30× since v1.4
    expect(withLogo({ places: { ...builtInSite.logo.places, hero: { ...place, speed: 31 } } })).toBe(false);
    expect(withLogo({ places: { ...builtInSite.logo.places, footer: { ...place, thickness: 3.5, glow: 1 } } })).toBe(true);
    expect(withLogo({ places: { ...builtInSite.logo.places, footer: { ...place, thickness: 3.6 } } })).toBe(false);
    expect(withLogo({ places: { ...builtInSite.logo.places, footer: { ...place, glow: 1.5 } } })).toBe(false);
    expect(withLogo({ inner: { ...builtInSite.logo.inner, thickness: 3.5 } })).toBe(true);
    expect(withLogo({ inner: { ...builtInSite.logo.inner, thickness: 4 } })).toBe(false);
    expect(withLogo({ glow: 2 })).toBe(false);
  });

  it("are filled in for settings saved before Admin → Logo existed", () => {
    const stored = { ...builtInSite } as Record<string, unknown>;
    delete stored.logo;
    expect(parseSiteSettings(stored).logo).toEqual(builtInSite.logo);
  });

  it("follow v1.4's bolder rings and quicker hover where the stored value is still the old default", () => {
    // A logo saved before v1.4: thin rings, 4× hover, places without thickness or glow, no maintenance place.
    const old = {
      ...builtInSite.logo,
      outer: { ...builtInSite.logo.outer, thickness: 1 },
      inner: { ...builtInSite.logo.inner, thickness: 1 },
      places: {
        hero: { trigger: "always", speed: 1 },
        header: { trigger: "hover", speed: 4 },
        footer: { trigger: "hover", speed: 4 },
        admin: { trigger: "hover", speed: 4 },
        museum: { trigger: "always", speed: 1 },
      },
    };
    const logo = parseSiteSettings({ logo: old }).logo;
    expect(logo.outer.thickness).toBe(2);
    expect(logo.inner.thickness).toBe(2);
    expect(logo.places.header).toEqual({ trigger: "hover", speed: 15, thickness: null, glow: null });
    expect(logo.places.admin.speed).toBe(15);
    expect(logo.places.maintenance).toEqual(builtInSite.logo.places.maintenance);
    // Anything the owner changed stays: a 1.4× ring and a 2× header.
    const edited = parseSiteSettings({ logo: { ...old, outer: { ...old.outer, thickness: 1.4 }, places: { ...old.places, header: { trigger: "hover", speed: 2 } } } }).logo;
    expect(edited.outer.thickness).toBe(1.4);
    expect(edited.places.header.speed).toBe(2);
  });

  it("follow a renamed number like a renamed word", () => {
    expect(followRenamedDefaults({ logo: { glow: 0 } }, [{ path: "logo.glow", was: 0, now: 0.5 }])).toEqual({ logo: { glow: 0.5 } });
    // "1" (a string) is not 1.
    expect(followRenamedDefaults({ logo: { glow: "0" } }, [{ path: "logo.glow", was: 0, now: 0.5 }])).toEqual({ logo: { glow: "0" } });
  });
});

describe("maintenance mode (Admin → Maintenance)", () => {
  it("is off until switched on", () => {
    expect(builtInSite.maintenance).toEqual({ enabled: false, message: "", pages: [] });
    expect(parseSiteSettings({}).maintenance.enabled).toBe(false);
  });

  it("keeps known pages only, in the list's order, without failing the section", () => {
    const settings = parseSiteSettings({ maintenance: { enabled: false, message: "  Back soon  ", pages: ["status", "nope", "home", "status"] } });
    expect(settings.maintenance).toEqual({ enabled: false, message: "Back soon", pages: ["home", "status"] });
  });

  it("caps the message", () => {
    const long = "x".repeat(401);
    expect(siteSettingsSchema.safeParse({ ...builtInSite, maintenance: { enabled: true, message: long, pages: [] } }).success).toBe(false);
  });
});

