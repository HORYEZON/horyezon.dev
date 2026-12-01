/**
 * components/site/CommandPalette.tsx — the ⌘K / Ctrl+K palette.
 *
 * A quick way to any page, project, outside link or action (theme, copy
 * email, Ask Ryan). The items are built on the server (components/site/SiteHeader.tsx)
 * and passed in, so the palette itself fetches nothing.
 *
 * Opens with ⌘K / Ctrl+K, "/" (when not typing), the header's search button,
 * or `window.dispatchEvent(new Event("open-command-palette"))` from anywhere.
 *
 * Accessibility: a modal dialog with a combobox input and a listbox. ↑/↓ move,
 * Enter runs, Esc closes, and focus returns to where it was.
 */
"use client";

import { ArrowUpRight, CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { OPEN_ASK_RYAN } from "@/components/assistant/AskRyanLauncher";
import { Kbd } from "@/components/ui/Badge";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { cn } from "@/lib/utils";
import { applyTheme } from "./ThemeToggle";

export type PaletteItem = {
  id: string;
  group: "Go to" | "Projects" | "Elsewhere" | "Actions";
  label: string;
  hint?: string;
  href?: string;
  external?: boolean;
  action?: "toggle-theme" | "copy-email" | "ask-ryan";
  /** Extra words that should find this item. */
  keywords?: string;
};

const GROUP_ORDER: PaletteItem["group"][] = ["Go to", "Projects", "Actions", "Elsewhere"];

/** Every word typed must appear somewhere in the item; label matches rank first. */
function filterItems(items: PaletteItem[], query: string): PaletteItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items
    .map((item) => {
      const label = item.label.toLowerCase();
      const haystack = `${label} ${item.hint ?? ""} ${item.keywords ?? ""} ${item.group}`.toLowerCase();
      if (!words.every((word) => haystack.includes(word))) return null;
      return { item, rank: label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2 };
    })
    .filter((entry): entry is { item: PaletteItem; rank: number } => entry !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.item);
}

type CommandPaletteProps = {
  items: PaletteItem[];
  email: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CommandPalette({ items, email, open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useLockBodyScroll(open);

  // Global shortcuts and the "open-command-palette" event.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      } else if (event.key === "/" && !typing && !open) {
        event.preventDefault();
        onOpenChange(true);
      }
    };
    const onOpenEvent = () => onOpenChange(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-command-palette", onOpenEvent);
    };
  }, [open, onOpenChange]);

  // On open: remember focus and reset. (The input focuses itself with
  // autoFocus as it mounts, so keys typed right after the shortcut aren't
  // lost.) On close: give focus back.
  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setActive(0);
      setNotice(null);
    } else {
      returnFocusRef.current?.focus?.();
    }
  }, [open]);

  const results = useMemo(() => filterItems(items, query), [items, query]);
  // Shown grouped, but ↑/↓ walk one flat list in display order.
  const ordered = useMemo(
    () => GROUP_ORDER.flatMap((group) => results.filter((item) => item.group === group)),
    [results]
  );

  useEffect(() => setActive(0), [query]);

  const run = useCallback(
    async (item: PaletteItem) => {
      if (item.action === "toggle-theme") {
        applyTheme(!document.documentElement.classList.contains("dark"));
        onOpenChange(false);
        return;
      }
      if (item.action === "ask-ryan") {
        onOpenChange(false);
        window.dispatchEvent(new Event(OPEN_ASK_RYAN));
        return;
      }
      if (item.action === "copy-email" && email) {
        try {
          await navigator.clipboard.writeText(email);
          setNotice(`Copied ${email}`);
        } catch {
          setNotice(email);
        }
        return;
      }
      if (!item.href) return;
      onOpenChange(false);
      if (item.external) window.open(item.href, "_blank", "noopener,noreferrer");
      else router.push(item.href);
    },
    [email, onOpenChange, router]
  );

  const onInputKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, ordered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = ordered[active];
      if (item) void run(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
    }
  };

  // Keep the highlighted option in view while arrowing through a long list.
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  if (!open) return null;

  let index = -1;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 px-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="mx-auto mt-[12vh] w-full max-w-xl overflow-hidden rounded-xl border border-line-strong bg-panel shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b px-4">
          <Search size={16} className="text-subtle" aria-hidden="true" />
          <input
            ref={inputRef}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- a palette opened on purpose should be typed into at once
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKey}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={ordered[active] ? `${listId}-${active}` : undefined}
            aria-label="Search pages, projects and actions"
            placeholder="Search pages, projects and actions…"
            // 16px on phones, so iOS Safari doesn't zoom in when the palette opens.
            className="h-12 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-subtle sm:text-sm"
          />
          <Kbd>Esc</Kbd>
        </div>

        <ul id={listId} role="listbox" aria-label="Results" className="max-h-[min(55vh,420px)] overflow-y-auto p-2">
          {ordered.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-subtle" role="presentation">
              Nothing matches “{query}”.
            </li>
          ) : null}
          {GROUP_ORDER.map((group) => {
            const groupItems = ordered.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            return (
              <li key={group} role="presentation">
                <p className="px-3 pb-1 pt-3 font-mono text-[11px] uppercase tracking-[0.16em] text-subtle">{group}</p>
                <ul role="presentation">
                  {groupItems.map((item) => {
                    index += 1;
                    const position = index;
                    const selected = position === active;
                    return (
                      <li
                        key={item.id}
                        id={`${listId}-${position}`}
                        role="option"
                        aria-selected={selected}
                        onMouseMove={() => setActive(position)}
                        onClick={() => void run(item)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-sm",
                          selected ? "bg-raised text-fg" : "text-muted"
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate">{item.label}</span>
                          {item.hint ? <span className="block truncate text-xs text-subtle">{item.hint}</span> : null}
                        </span>
                        {item.external ? (
                          <ArrowUpRight size={14} className="shrink-0 text-subtle" aria-hidden="true" />
                        ) : selected ? (
                          <CornerDownLeft size={14} className="shrink-0 text-subtle" aria-hidden="true" />
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-between gap-4 border-t px-4 py-2 font-mono text-[11px] text-subtle">
          <span aria-live="polite">{notice ?? "↑↓ move · ↵ open · esc close"}</span>
          <span className="hidden sm:inline">horyezon://palette</span>
        </div>
      </div>
    </div>
  );
}
