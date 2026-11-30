/**
 * components/ui/Markdown.tsx — renders Markdown as React elements (never HTML).
 *
 * Parsing and the link-safety rules live in lib/markdown.ts. This file only
 * decides how each block looks.
 *
 *   <Markdown source={project.body} />                      admin content: may link out
 *   <Markdown source={answer} mode="chat" />                AI answer: on-site links only
 */
import Link from "next/link";
import { Fragment } from "react";
import { parseMarkdown, type Block, type Inline } from "@/lib/markdown";
import { cn } from "@/lib/utils";

type MarkdownProps = {
  source: string;
  /** "content": admin-written, may link out, real headings. "chat": AI answers. */
  mode?: "content" | "chat";
  /** This site's host, so its full URLs become internal links. */
  siteHost?: string;
  /** The level "#" maps to (2 when the page has no h2 above it). */
  headingBase?: 2 | 3;
  className?: string;
};

function renderInline(items: Inline[]): React.ReactNode {
  return items.map((item, i) => {
    switch (item.kind) {
      case "text":
        return <Fragment key={i}>{item.text}</Fragment>;
      case "break":
        return <br key={i} />;
      case "strong":
        return (
          <strong key={i} className="font-semibold text-fg">
            {renderInline(item.children)}
          </strong>
        );
      case "em":
        return <em key={i}>{renderInline(item.children)}</em>;
      case "code":
        return (
          <code key={i} className="rounded bg-raised px-1 py-0.5 font-mono text-[0.9em] text-fg">
            {item.text}
          </code>
        );
      case "link":
        return item.external ? (
          <a
            key={i}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-text underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
          >
            {renderInline(item.children)}
          </a>
        ) : (
          <Link
            key={i}
            href={item.href}
            className="text-accent-text underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
          >
            {renderInline(item.children)}
          </Link>
        );
    }
  });
}

const HEADING_CLASS = {
  2: "mt-10 text-2xl font-semibold tracking-tight text-fg first:mt-0",
  3: "mt-8 text-lg font-semibold tracking-tight text-fg first:mt-0",
  4: "mt-6 font-semibold text-fg first:mt-0",
} as const;

function renderBlock(block: Block, key: number): React.ReactNode {
  switch (block.kind) {
    case "p":
      return <p key={key}>{renderInline(block.children)}</p>;
    case "h": {
      const Tag = `h${block.level}` as const;
      return (
        <Tag key={key} className={HEADING_CLASS[block.level]}>
          {renderInline(block.children)}
        </Tag>
      );
    }
    case "ul":
      return (
        <ul key={key} className="list-disc space-y-1.5 pl-5 marker:text-subtle">
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} start={block.start} className="list-decimal space-y-1.5 pl-5 marker:text-subtle">
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    case "quote":
      return (
        <blockquote key={key} className="border-l-2 border-accent/60 pl-4 italic text-fg/90">
          {renderInline(block.children)}
        </blockquote>
      );
    case "pre":
      return (
        <pre key={key} className="overflow-x-auto rounded-lg border bg-panel p-4 font-mono text-[13px] leading-relaxed text-fg">
          <code>{block.text}</code>
        </pre>
      );
  }
}

export function Markdown({ source, mode = "content", siteHost, headingBase = 3, className }: MarkdownProps) {
  const blocks = parseMarkdown(source, {
    allowExternalLinks: mode === "content",
    siteHost,
    headings: mode === "chat" ? "bold" : "native",
    headingBase,
  });
  return (
    <div className={cn("space-y-4 leading-relaxed text-muted", className)}>
      {blocks.map((block, i) => renderBlock(block, i))}
    </div>
  );
}
