/**
 * lib/icons.ts — the icon names content can use.
 *
 * Services and social links store an icon by NAME (a plain string in the
 * database). This list is what the admin offers and what the validation
 * accepts; components/ui/Icon.tsx maps each name to its Lucide component.
 * To add one: add the name here and its import in Icon.tsx.
 */
export const ICON_NAMES = [
  // General
  "sparkles",
  "layers",
  "box",
  "server-cog",
  "bot",
  "brain",
  "code",
  "database",
  "cloud",
  "shield",
  "gauge",
  "rocket",
  "workflow",
  "terminal",
  "globe",
  "file-text",
  // Social
  "github",
  "linkedin",
  "mail",
  "x",
  "youtube",
  "facebook",
  "instagram",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export function isIconName(value: string): value is IconName {
  return (ICON_NAMES as readonly string[]).includes(value);
}
