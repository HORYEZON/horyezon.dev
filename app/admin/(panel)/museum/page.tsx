/**
 * /admin/museum — the Museum Room's admin, in two tabs:
 *
 *   Scene editor (v1.5, the default): the room itself, to click a door and
 *   change its colour, words and lock, and to hang and size the Calling Card.
 *   See components/admin/scene/MuseumSceneEditor.tsx.
 *   General settings (?tab=general, v1.3): the visitor tools, Filter Vision's
 *   looks and the minimap. See components/admin/MuseumSettingsForm.tsx.
 *
 * (Multiplayer has its own page, Admin → Multiplayer; which projects have
 * doors, and where they lead, are each project's, Admin → Projects.)
 */
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MuseumSettingsForm } from "@/components/admin/MuseumSettingsForm";
import { MuseumSceneEditor } from "@/components/admin/scene/MuseumSceneEditor";
import { readSettings } from "@/lib/admin/settings";
import { getProjects } from "@/lib/content";
import { doorsFromProjects } from "@/lib/museum/doors";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Museum Room" };

const TABS = [
  { id: "scene", label: "Scene editor", href: "/admin/museum" },
  { id: "general", label: "General settings", href: "/admin/museum?tab=general" },
] as const;

export default async function MuseumSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const active = tab === "general" ? "general" : "scene";
  const [{ settings, source }, projects] = await Promise.all([readSettings(), getProjects()]);
  const { person } = settings;
  return (
    <>
      <AdminPageHeader
        title="Museum Room"
        description={
          active === "scene"
            ? "Scene editor: click a door to change its colour and words or lock it, and hang the Calling Card where you want it, at the size you want."
            : "General settings: which tools visitors get in the 3D room (the map, filters, light, photos, jump, gyroscope, gamepad), Filter Vision's looks, and the minimap in the corner."
        }
      />
      <nav aria-label="Museum Room" className="mb-6 flex gap-1 border-b">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active === item.id ? "page" : undefined}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm transition-colors", active === item.id ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg")}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      {active === "scene" ? (
        <MuseumSceneEditor
          doors={doorsFromProjects(projects)}
          initialStyles={settings.museum.doors}
          initialCard={settings.museum.callingCard}
          card={person.callingCardFront ? { front: person.callingCardFront, back: person.callingCardBack } : null}
          logo={settings.logo}
          readOnly={source === "built-in"}
        />
      ) : (
        <MuseumSettingsForm initial={settings.museum} readOnly={source === "built-in"} />
      )}
    </>
  );
}
