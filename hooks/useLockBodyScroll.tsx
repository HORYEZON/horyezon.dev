/**
 * hooks/useLockBodyScroll.tsx — stops the page behind an overlay from scrolling.
 *
 * Ported from kalamari.arts (house rule: every full-screen overlay calls this).
 * Without it, a wheel or touch scroll that starts on the overlay falls through
 * to the page behind, so the site slides around under a dialog that stays put.
 *
 *   useLockBodyScroll(isOpen);
 */
"use client";

import { useEffect } from "react";

// Module-level so nested or overlapping overlays share one counter. If each
// lock remembered the body's "original" overflow on its own, one captured
// while another lock was active would restore the page as permanently locked.
let lockCount = 0;
let originalOverflow = "";

export function useLockBodyScroll(isLocked: boolean) {
  useEffect(() => {
    if (!isLocked) return;

    if (lockCount === 0) originalOverflow = document.body.style.overflow;
    lockCount++;
    document.body.style.overflow = "hidden";

    return () => {
      lockCount--;
      if (lockCount === 0) document.body.style.overflow = originalOverflow;
    };
  }, [isLocked]);
}
