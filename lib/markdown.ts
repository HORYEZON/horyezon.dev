/**
 * lib/markdown.ts — the small Markdown this site understands, parsed to data.
 *
 * Ported from KStudio's lib/chatbot/markdown.ts and extended for case
 * studies. The output is plain data that components/ui/Markdown.tsx renders
 * as React elements, so nothing written in the admin (or by the AI) is ever
 * injected as HTML.
 *
 * Supported: paragraphs and line breaks, # headings, - and 1. lists,
 * > quotes, ``` code blocks, **bold**, *italic* / _italic_, `code` and
 * [links](url).
 *
 * Links are the security-relevant part:
 *   - paths on this site ("/work", "#overview") are always links;
 *   - full URLs on this site's own host become paths;
 *   - other https/http/mailto URLs become links ONLY with allowExternalLinks
 *     (admin-written content); an AI answer can't link out, so a
 *     prompt-injected link stays visible as plain text;
 *   - anything else (javascript:, data:, "//evil.example") is never a link.
 */

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "break" }
  | { kind: "strong"; children: Inline[] }
  | { kind: "em"; children: Inline[] }
  | { kind: "code"; text: string }
  | { kind: "link"; href: string; external: boolean; children: Inline[] };

export type Block =
  | { kind: "p"; children: Inline[] }
  | { kind: "h"; level: 2 | 3 | 4; children: Inline[] }
  | { kind: "ul"; items: Inline[][] }
  | { kind: "ol"; start: number; items: Inline[][] }
  | { kind: "quote"; children: Inline[] }
  | { kind: "pre"; text: string; lang: string | null };

export type MarkdownOptions = {
  /** May links leave the site? Yes for admin content, no for AI answers. */
  allowExternalLinks: boolean;
  /** This site's host ("horyezon.dev"); full URLs on it become paths. */
  siteHost?: string;
  /** "native": real headings starting at `headingBase`. "bold": a bold line (chat bubbles). */
  headings?: "native" | "bold";
  /** The level "#" maps to (the page around it decides). Default 3. */
  headingBase?: 2 | 3;
};

/**
 * What a link may point to: { href, external }, or null when it must stay text.
 */
export function safeHref(
  href: string,
  { allowExternalLinks, siteHost }: Pick<MarkdownOptions, "allowExternalLinks" | "siteHost">
): { href: string; external: boolean } | null {
  const value = href.trim();
  if (value.startsWith("#")) return { href: value, external: false };
  if (value.startsWith("/")) {
    // "//evil.example" is another site, and a backslash can turn into one.
    if (value.startsWith("//") || value.includes("\\")) return null;
    return { href: value, external: false };
  }
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(value)) {
    return allowExternalLinks ? { href: value, external: true } : null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.host.toLowerCase();
    if (siteHost && (host === siteHost.toLowerCase() || host === `www.${siteHost.toLowerCase()}`)) {
      return { href: `${url.pathname}${url.search}${url.hash}` || "/", external: false };
    }
    return allowExternalLinks ? { href: url.toString(), external: true } : null;
  } catch {
    return null;
  }
}

// No lookbehind: Safari before 16.4 can't parse it, and a regex that fails to
// parse takes the whole page down. The character before an emphasis mark is
// captured instead and put back as text. (Kept from KStudio.)
const INLINE =
  /`([^`\n]+)`|\*\*([^*\n]+?)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)|(^|[^\w*])\*(?!\s)([^*\n]+?)\*(?![\w*])|(^|[^\w])_(?!\s)([^_\n]+?)_(?!\w)/;

function parseInline(text: string, options: MarkdownOptions, depth = 0): Inline[] {
  const out: Inline[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = out[out.length - 1];
    if (last?.kind === "text") last.text += value;
    else out.push({ kind: "text", text: value });
  };

  let rest = text;
  while (rest) {
    const match = depth > 3 ? null : INLINE.exec(rest);
    if (!match) {
      pushText(rest);
      break;
    }
    pushText(rest.slice(0, match.index));
    const [whole, code, strong, label, href, emBefore, em, em2Before, em2] = match;
    if (code !== undefined) {
      out.push({ kind: "code", text: code });
    } else if (strong !== undefined) {
      out.push({ kind: "strong", children: parseInline(strong, options, depth + 1) });
    } else if (label !== undefined && href !== undefined) {
      const safe = safeHref(href, options);
      if (safe) out.push({ kind: "link", ...safe, children: parseInline(label, options, depth + 1) });
      else pushText(`${label} (${href})`);
    } else {
      pushText(emBefore ?? em2Before ?? "");
      out.push({ kind: "em", children: parseInline(em ?? em2 ?? "", options, depth + 1) });
    }
    rest = rest.slice(match.index + whole.length);
  }
  return out;
}

/** A paragraph's lines, joined with line breaks. */
function paragraph(lines: string[], options: MarkdownOptions): Inline[] {
  const children: Inline[] = [];
  lines.forEach((line, i) => {
    if (i > 0) children.push({ kind: "break" });
    children.push(...parseInline(line, options));
  });
  return children;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const HEADING = /^\s*(#{1,6})\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const FENCE = /^\s*```\s*([\w+-]*)\s*$/;

export function parseMarkdown(source: string, options: MarkdownOptions): Block[] {
  const headings = options.headings ?? "native";
  const base = options.headingBase ?? 3;
  const blocks: Block[] = [];
  let lines: string[] = [];
  let quote: string[] = [];
  let code: { lang: string | null; lines: string[] } | null = null;

  const flush = () => {
    if (lines.length) blocks.push({ kind: "p", children: paragraph(lines, options) });
    lines = [];
    if (quote.length) blocks.push({ kind: "quote", children: paragraph(quote, options) });
    quote = [];
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    // Inside a code block everything is literal until the closing fence.
    if (code) {
      if (FENCE.test(raw)) {
        blocks.push({ kind: "pre", text: code.lines.join("\n"), lang: code.lang });
        code = null;
      } else {
        code.lines.push(raw);
      }
      continue;
    }

    const fence = FENCE.exec(raw);
    const bullet = BULLET.exec(raw);
    const numbered = NUMBERED.exec(raw);
    const heading = HEADING.exec(raw);
    const quoted = QUOTE.exec(raw);

    if (fence) {
      flush();
      code = { lang: fence[1] || null, lines: [] };
    } else if (bullet || numbered) {
      flush();
      const last = blocks[blocks.length - 1];
      const item = parseInline((bullet ? bullet[1] : numbered![2]).trim(), options);
      if (bullet && last?.kind === "ul") last.items.push(item);
      else if (numbered && last?.kind === "ol") last.items.push(item);
      else if (bullet) blocks.push({ kind: "ul", items: [item] });
      else blocks.push({ kind: "ol", start: Number(numbered![1]), items: [item] });
    } else if (heading) {
      flush();
      const children = parseInline(heading[2].trim(), options);
      if (headings === "bold") {
        blocks.push({ kind: "p", children: [{ kind: "strong", children }] });
      } else {
        const level = Math.min(4, base + heading[1].length - 1) as 2 | 3 | 4;
        blocks.push({ kind: "h", level, children });
      }
    } else if (quoted) {
      if (lines.length) {
        blocks.push({ kind: "p", children: paragraph(lines, options) });
        lines = [];
      }
      quote.push(quoted[1].trim());
    } else if (raw.trim() === "") {
      flush();
    } else {
      if (quote.length) {
        blocks.push({ kind: "quote", children: paragraph(quote, options) });
        quote = [];
      }
      lines.push(raw.trim());
    }
  }
  // An unclosed code block keeps what it has.
  if (code) blocks.push({ kind: "pre", text: code.lines.join("\n"), lang: code.lang });
  flush();
  return blocks;
}

/** The text of some Markdown without its formatting (meta descriptions, AI context). */
export function markdownToText(source: string): string {
  const inlineText = (items: Inline[]): string =>
    items
      .map((item) => {
        switch (item.kind) {
          case "text":
          case "code":
            return item.text;
          case "break":
            return " ";
          default:
            return inlineText(item.children);
        }
      })
      .join("");

  return parseMarkdown(source, { allowExternalLinks: true })
    .map((block) => {
      switch (block.kind) {
        case "ul":
        case "ol":
          return block.items.map(inlineText).join("; ");
        case "pre":
          return block.text;
        default:
          return inlineText(block.children);
      }
    })
    .join("\n")
    .trim();
}
