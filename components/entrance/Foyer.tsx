/**
 * components/entrance/Foyer.tsx — the Entrance's "Museum Room Spawn": a small
 * round foyer with one door, horyezon.dev.
 *
 * It's the Museum Room's own scene (components/museum/MuseumScene) with one
 * door, a smaller room (FOYER_SIZE) and `onEnter` instead of leaving the
 * page: walk up (or tap Open), the door swings open, you glide through, the
 * view fades into the logo's inner colour, and the Entrance's transition
 * takes over from that colour into the home page.
 *
 * Loaded only when the foyer is actually shown (components/entrance/Entrance).
 */
"use client";

import { useMemo, useRef } from "react";
import MuseumScene from "@/components/museum/MuseumScene";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import { FOYER_SIZE } from "@/lib/museum/layout";

type FoyerProps = {
  logo: LogoStyle;
  doorLabel: string;
  /** The door was walked through; `color` is what the view faded into. */
  onEnter: (color: string) => void;
  onSkip: () => void;
};

export default function Foyer({ logo, doorLabel, onEnter, onSkip }: FoyerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const doors = useMemo<Door[]>(
    () => [
      {
        slug: "horyezon-dev",
        name: doorLabel,
        tagline: "Step inside",
        // The foyer's door has no words on it, as before v1.5.
        description: "",
        status: "LIVE",
        accentColor: logo.inner.color,
        version: null,
        href: "/",
        external: false,
        comingSoon: false,
        locked: false,
        lockedMessage: "",
        maintenance: false,
      },
    ],
    [doorLabel, logo.inner.color]
  );

  return (
    <div ref={stageRef} className="absolute inset-0">
      <MuseumScene
        doors={doors}
        logo={logo}
        initialSlug={null}
        stageRef={stageRef}
        size={FOYER_SIZE}
        label={`Foyer · ${doorLabel}`}
        leaveLabel="Skip"
        onExit={onSkip}
        onEnter={() => onEnter(logo.inner.color)}
      />
    </div>
  );
}
