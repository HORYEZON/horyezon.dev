import { describe, expect, it } from "vitest";
import { markdownToText, parseMarkdown, safeHref } from "./markdown";

const content = { allowExternalLinks: true, siteHost: "horyezon.dev" } as const;
const chat = { allowExternalLinks: false, siteHost: "horyezon.dev" } as const;

describe("safeHref", () => {
  it("keeps paths and anchors on this site", () => {
    expect(safeHref("/work/kstudio", chat)).toEqual({ href: "/work/kstudio", external: false });
    expect(safeHref("#overview", chat)).toEqual({ href: "#overview", external: false });
  });

  it("turns this site's full URLs into paths", () => {
    expect(safeHref("https://horyezon.dev/about?x=1", chat)).toEqual({ href: "/about?x=1", external: false });
    expect(safeHref("https://www.horyezon.dev/", chat)).toEqual({ href: "/", external: false });
  });

  it("allows external links only when asked", () => {
    expect(safeHref("https://kalamari-arts.vercel.app", content)?.external).toBe(true);
    expect(safeHref("https://kalamari-arts.vercel.app", chat)).toBeNull();
    expect(safeHref("mailto:hi@example.com", content)?.external).toBe(true);
  });

  it("never links to dangerous or protocol-relative targets", () => {
    for (const href of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "/\\evil.example"]) {
      expect(safeHref(href, content)).toBeNull();
    }
  });
});

describe("parseMarkdown", () => {
  it("parses headings at the requested level", () => {
    const blocks = parseMarkdown("# Overview\n## Detail", { ...content, headingBase: 3 });
    expect(blocks.map((b) => (b.kind === "h" ? b.level : null))).toEqual([3, 4]);
  });

  it("renders headings as bold lines in chat mode", () => {
    const [block] = parseMarkdown("# Hello", { ...chat, headings: "bold" });
    expect(block).toEqual({ kind: "p", children: [{ kind: "strong", children: [{ kind: "text", text: "Hello" }] }] });
  });

  it("groups list items and keeps numbered starts", () => {
    const blocks = parseMarkdown("- a\n- b\n\n3. c\n4. d", content);
    expect(blocks[0]).toMatchObject({ kind: "ul", items: [[{ text: "a" }], [{ text: "b" }]] });
    expect(blocks[1]).toMatchObject({ kind: "ol", start: 3 });
  });

  it("keeps fenced code literal", () => {
    const blocks = parseMarkdown("```ts\nconst a = **1**;\n```", content);
    expect(blocks).toEqual([{ kind: "pre", text: "const a = **1**;", lang: "ts" }]);
  });

  it("parses quotes, emphasis and inline code", () => {
    const blocks = parseMarkdown("> **Shipped** it\n\nUse `yarn` and *care*.", content);
    expect(blocks[0].kind).toBe("quote");
    expect(blocks[1]).toMatchObject({
      kind: "p",
      children: [{ text: "Use " }, { kind: "code", text: "yarn" }, { text: " and " }, { kind: "em" }, { text: "." }],
    });
  });

  it("shows a refused link as plain text with its address", () => {
    const [block] = parseMarkdown("See [this](https://evil.example).", chat);
    expect(block).toEqual({ kind: "p", children: [{ kind: "text", text: "See this (https://evil.example)." }] });
  });
});

describe("markdownToText", () => {
  it("strips formatting", () => {
    expect(markdownToText("**Bold** and [a link](https://x.dev)\n\n- one\n- two")).toBe("Bold and a link\none; two");
  });
});
