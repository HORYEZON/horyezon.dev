/**
 * components/museum/hud/drawMinimap.ts — the minimap's drawing, on a plain 2D
 * canvas (v1.3). Kept apart from MiniMap.tsx, which needs three.js for its
 * tracker, so Admin → Museum Room's live preview can draw the very same
 * picture without loading three.js.
 */
import type { MinimapConfig } from "@/lib/museum/settings";

export type MiniMapFrame = {
  /** The visitor, in metres; yaw in radians (0 looks toward −Z, the top of the map). */
  x: number;
  z: number;
  yaw: number;
  /** The door being aimed at, by index, or null. */
  target: number | null;
};

export type MiniMapRoom = {
  /** Wall radius, metres. */
  radius: number;
  /** Each door's angle round the room (0 = straight ahead from the centre at the start, clockwise). */
  doorAngles: number[];
};

/** A loaded face's real family name, from the CSS variable next/font sets (a canvas can't read var()). */
function fontFamily(kind: "sans" | "mono"): string {
  const fallback = kind === "mono" ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "ui-sans-serif, system-ui, sans-serif";
  if (typeof document === "undefined") return fallback;
  const loaded = getComputedStyle(document.documentElement).getPropertyValue(kind === "mono" ? "--font-geist-mono" : "--font-geist-sans").trim();
  return loaded ? `${loaded}, ${fallback}` : fallback;
}

/**
 * Draws one frame of the minimap into a canvas `width` × `height` CSS pixels
 * (the context already scaled for the screen's pixel ratio).
 */
export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: MiniMapFrame,
  room: MiniMapRoom,
  peers: Array<{ x: number; z: number }>,
  config: MinimapConfig
): void {
  ctx.clearRect(0, 0, width, height);

  // The label's band, top or bottom, then the room in what's left.
  const label = config.labelEnabled ? (config.labelUppercase ? config.label.toUpperCase() : config.label).trim() : "";
  const band = label ? config.labelSize + config.labelSpacing * 2 : 0;
  const top = config.labelPosition.startsWith("top");
  const areaTop = top ? band : 0;
  const areaHeight = height - band;
  const cx = width / 2;
  const cy = areaTop + areaHeight / 2;
  const radiusPx = Math.max(10, Math.min(width, areaHeight) / 2 - 8);
  const scale = radiusPx / room.radius;
  const toMap = (x: number, z: number) => ({ x: cx + x * scale, y: cy + z * scale });

  if (label) {
    const italic = config.labelStyle.includes("italic") ? "italic " : "";
    const weight = config.labelStyle.includes("bold") ? "600 " : "400 ";
    ctx.font = `${italic}${weight}${config.labelSize}px ${fontFamily(config.labelFont)}`;
    ctx.fillStyle = config.labelColor;
    ctx.textBaseline = "middle";
    if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = config.labelUppercase ? "0.12em" : "0px";
    const align = config.labelPosition.endsWith("left") ? "left" : config.labelPosition.endsWith("right") ? "right" : "center";
    ctx.textAlign = align;
    const x = align === "left" ? config.labelSpacing + 4 : align === "right" ? width - config.labelSpacing - 4 : width / 2;
    const y = top ? band / 2 : height - band / 2;
    ctx.fillText(label, x, y);
    if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
  }

  // The round wall.
  ctx.beginPath();
  ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
  ctx.strokeStyle = config.roomColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // The doors: a short arc of the wall each; the aimed-at one glows.
  const doorArc = Math.min(0.32, (Math.PI * 2) / Math.max(1, room.doorAngles.length) / 3);
  room.doorAngles.forEach((angle, index) => {
    const active = frame.target === index;
    // Angle a is clockwise from straight ahead (−Z, the top): canvas angles start at +x and run clockwise.
    const canvasAngle = angle - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, canvasAngle - doorArc / 2, canvasAngle + doorArc / 2);
    ctx.strokeStyle = active ? config.activeColor : config.doorColor;
    ctx.lineWidth = active ? 5 : 3.5;
    ctx.shadowColor = active ? config.activeColor : "transparent";
    ctx.shadowBlur = active ? 10 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // Other visitors.
  ctx.fillStyle = config.peerColor;
  for (const peer of peers) {
    const p = toMap(peer.x, peer.z);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // You: a wedge pointing where you look.
  const me = toMap(frame.x, frame.z);
  const forward = { x: -Math.sin(frame.yaw), y: -Math.cos(frame.yaw) };
  const side = { x: -forward.y, y: forward.x };
  ctx.beginPath();
  ctx.moveTo(me.x + forward.x * 9, me.y + forward.y * 9);
  ctx.lineTo(me.x - forward.x * 5 + side.x * 5.5, me.y - forward.y * 5 + side.y * 5.5);
  ctx.lineTo(me.x - forward.x * 2.5, me.y - forward.y * 2.5);
  ctx.lineTo(me.x - forward.x * 5 - side.x * 5.5, me.y - forward.y * 5 - side.y * 5.5);
  ctx.closePath();
  ctx.fillStyle = config.playerColor;
  ctx.fill();
}
