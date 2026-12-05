/**
 * components/museum/hud/renderCamera.ts — which camera the Museum Room is
 * drawn from right now.
 *
 * PlayerRig's camera, unless third person is on: then LiveLayer's
 * ThirdPersonCamera draws from its own camera behind the visitor and puts it
 * here. A saved photo ([R]) and a 360° photo read it, so they show what's on
 * the screen. One museum scene exists at a time, so a module-level ref is
 * enough.
 */
import type { Camera } from "three";

export const renderCameraRef: { current: Camera | null } = { current: null };
