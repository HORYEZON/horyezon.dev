/**
 * lib/museum/layout.ts — the Museum Room's geometry, as plain math.
 *
 * The room is a round rotunda: you stand in the middle, the Horyezon ring
 * glows on the ceiling, and the doors stand evenly around the wall, each
 * facing the centre. Keeping this math out of the 3D components means it can
 * be unit-tested (you can't see WebGL in a test), and the components only
 * draw what these functions say.
 *
 * Conventions (three.js): y is up; the camera starts at the centre looking
 * down −Z. An angle `a` around the room is measured from that starting view,
 * clockwise seen from above: a = 0 is straight ahead.
 */

export const ROOM = {
  /** Wall radius, metres. Small enough that the doors read from the middle. */
  radius: 7.5,
  /** Wall height. */
  height: 4.4,
  /** How far from the centre a visitor may walk (keeps them off the doors). */
  walkRadius: 5.9,
  /** Eye height: kalamari's EYE_HEIGHT. */
  eyeHeight: 1.7,
  /** Walking speed, m/s: kalamari's MOVE_SPEED. Shift runs at 1.6×. */
  moveSpeed: 4.5,
  /** Radians per pixel of touch drag: kalamari's TOUCH_LOOK_SENSITIVITY. */
  touchLookSensitivity: 0.0035,
  /** Radians per pixel of mouse movement (three's PointerLockControls default). */
  mouseLookSensitivity: 0.0022,
  /** Arrow keys turn at this rate, rad/s (for keyboard-only visitors). */
  keyTurnSpeed: 1.9,
  /** Door size. */
  door: { width: 1.3, height: 2.5 },
  /** A door can be opened from this far away… */
  reach: 3.6,
  /** …while it's within this angle of where you're looking. */
  aimTolerance: (22 * Math.PI) / 180,
} as const;

export type Vec2 = { x: number; z: number };

/** A round room's size. The Museum Room uses ROOM's; the Entrance's foyer is smaller. */
export type RoomSize = { radius: number; height: number; walkRadius: number };

export const MUSEUM_SIZE: RoomSize = { radius: ROOM.radius, height: ROOM.height, walkRadius: ROOM.walkRadius };

/** The Entrance's foyer: one door, close enough to reach in a few steps. */
export const FOYER_SIZE: RoomSize = { radius: 4.4, height: 3.8, walkRadius: 2.9 };

/** Where door `index` of `count` stands: angle, position on the floor, and turn. */
export function doorPlacement(index: number, count: number, radius: number = ROOM.radius - 0.1) {
  const angle = count > 0 ? (2 * Math.PI * index) / count : 0;
  return {
    angle,
    x: radius * Math.sin(angle),
    z: -radius * Math.cos(angle),
    /** The door's front (+Z in its own frame) turned to face the centre. */
    rotationY: -angle,
  };
}

/** The yaw that faces the door at `angle` from the centre. */
export function yawToward(angle: number): number {
  return -angle;
}

/** The direction you look along for a given yaw (camera starts looking down −Z). */
export function forward(yaw: number): Vec2 {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Pulls a position back inside the walkable circle. */
export function clampToRoom(position: Vec2, limit: number = ROOM.walkRadius): Vec2 {
  const distance = Math.hypot(position.x, position.z);
  if (distance <= limit) return position;
  const scale = limit / distance;
  return { x: position.x * scale, z: position.z * scale };
}

/** The smallest difference between two angles, in [0, π]. */
export function angleBetween(a: number, b: number): number {
  const diff = Math.abs(a - b) % (2 * Math.PI);
  return diff > Math.PI ? 2 * Math.PI - diff : diff;
}

/**
 * The door you're facing and close enough to open, or null.
 * `doors` are floor positions; the nearest qualifying door wins.
 */
export function facingDoor(
  player: Vec2,
  yaw: number,
  doors: Vec2[],
  { reach = ROOM.reach, tolerance = ROOM.aimTolerance }: { reach?: number; tolerance?: number } = {}
): number | null {
  const look = forward(yaw);
  const lookAngle = Math.atan2(look.x, -look.z);
  let best: { index: number; distance: number } | null = null;
  doors.forEach((door, index) => {
    const dx = door.x - player.x;
    const dz = door.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance > reach) return;
    if (angleBetween(Math.atan2(dx, -dz), lookAngle) > tolerance) return;
    if (!best || distance < best.distance) best = { index, distance };
  });
  return best === null ? null : (best as { index: number }).index;
}

/** Moves `position` by a forward/strafe input for `seconds`, then keeps it in the room. */
export function step(
  position: Vec2,
  yaw: number,
  input: { forward: number; strafe: number },
  speed: number,
  seconds: number,
  walkRadius: number = ROOM.walkRadius
): Vec2 {
  const ahead = forward(yaw);
  // Right is ahead turned 90° clockwise (seen from above).
  const right = { x: -ahead.z, z: ahead.x };
  const length = Math.hypot(input.forward, input.strafe) || 1;
  const scale = (speed * seconds) / Math.max(1, length); // diagonals aren't faster
  return clampToRoom(
    {
      x: position.x + (ahead.x * input.forward + right.x * input.strafe) * scale,
      z: position.z + (ahead.z * input.forward + right.z * input.strafe) * scale,
    },
    walkRadius
  );
}
