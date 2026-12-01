/**
 * components/entrance/EntranceSlot.tsx — where the Entrance goes in the
 * site's layout, as its own chunk.
 *
 * A dynamic import from a client component is what splits the code: the
 * Entrance's JavaScript is downloaded only on pages that render this slot,
 * which the layout does only while Admin → Entrance is on. It's still
 * rendered on the server, so the overlay is in the HTML before the first paint.
 */
"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { Entrance as EntranceComponent } from "./Entrance";

const Entrance = dynamic(() => import("./Entrance").then((module) => module.Entrance));

export function EntranceSlot(props: ComponentProps<typeof EntranceComponent>) {
  return <Entrance {...props} />;
}
