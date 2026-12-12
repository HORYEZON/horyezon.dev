/**
 * app/(site)/museum/page.tsx — the Museum Room.
 *
 * The 3D room (components/museum/MuseumStage, loaded on "Enter") sits on top;
 * the same doors as a plain list sit below. The list is what search engines,
 * screen readers and devices without WebGL get, and it's always there for
 * anyone who'd rather not walk.
 *
 * /museum?door=<slug> starts the visitor facing that door (case studies link
 * here). It's read in the browser, so this page stays static.
 *
 * Multiplayer's switches (Admin → Multiplayer) reach the room through
 * getPublicLiveConfig(): only on/off, never the word lists.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorList } from "@/components/museum/DoorList";
import { MuseumStage } from "@/components/museum/MuseumStage";
import { getProjects, getSiteSettings } from "@/lib/content";
import { doorsFromProjects } from "@/lib/museum/doors";
import { styleDoors } from "@/lib/museum/scene";
import { getProductMaintenance, withMaintenance } from "@/lib/status/maintenance";
import { getPublicLiveConfig } from "@/lib/museum/live/server";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Museum Room",
  description: "One round room with a door for every product. Walk up to a door and open it to step into the live product.",
  alternates: { canonical: "/museum" },
};

export default async function MuseumPage() {
  const [settings, projects, live, maintenance] = await Promise.all([getSiteSettings(), getProjects(), getPublicLiveConfig(), getProductMaintenance()]);
  if (!settings.features.museum) notFound();
  // Admin → Museum Room → Scene editor: each door's own colour, words and lock;
  // then a product under maintenance locks its own door (v1.6), with its message.
  const doors = withMaintenance(styleDoors(doorsFromProjects(projects), settings.museum.doors), maintenance);
  const { person, socials } = settings;
  // F in the room (the links drawer), and the Calling Card on the wall.
  const profile = {
    name: person.knownAs,
    socials,
    email: person.email,
    card: person.callingCardFront ? { front: person.callingCardFront, back: person.callingCardBack } : null,
  };

  return (
    <>
      <header className="container-page pb-8 pt-12 sm:pt-16">
        <p className="kicker">Museum Room</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-display sm:text-5xl">A door for every product</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Step into the rotunda under the Horyezon ring. Open a door and you&apos;re in the product itself. Doors that aren&apos;t live yet lead to
          their case study.
        </p>
      </header>

      <div className="container-page">
        <MuseumStage doors={doors} logo={settings.logo} live={live} museum={settings.museum} profile={profile} />
      </div>

      <section id="doors" aria-labelledby="doors-heading" className="container-page scroll-mt-24 py-16">
        <h2 id="doors-heading" className="text-2xl font-semibold tracking-tight">
          The doors
        </h2>
        <p className="mb-8 mt-2 text-muted">The same doors, without the walking.</p>
        <DoorList doors={doors} />
      </section>
    </>
  );
}
