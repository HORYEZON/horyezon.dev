import { describe, expect, it } from "vitest";
import { builtInProjects } from "@/content/projects";
import { doorsFromProjects } from "./doors";
import { ROOM, angleBetween, clampToRoom, doorPlacement, facingDoor, forward, step, yawToward } from "./layout";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 5);

describe("museum room layout", () => {
  it("puts door 0 straight ahead, and spreads the rest evenly", () => {
    const first = doorPlacement(0, 5);
    close(first.x, 0);
    expect(first.z).toBeLessThan(0); // ahead is −Z
    const angles = [0, 1, 2, 3, 4].map((i) => doorPlacement(i, 5).angle);
    for (let i = 1; i < angles.length; i++) close(angles[i] - angles[i - 1], (2 * Math.PI) / 5);
  });

  it("every door faces the centre", () => {
    for (let i = 0; i < 7; i++) {
      const door = doorPlacement(i, 7);
      // The door's front normal (+Z turned by rotationY) points back at the origin.
      const normal = { x: Math.sin(door.rotationY), z: Math.cos(door.rotationY) };
      const toCentre = { x: -door.x, z: -door.z };
      const length = Math.hypot(toCentre.x, toCentre.z);
      close(normal.x, toCentre.x / length);
      close(normal.z, toCentre.z / length);
    }
  });

  it("yawToward a door makes forward() point at it", () => {
    for (let i = 0; i < 5; i++) {
      const door = doorPlacement(i, 5);
      const look = forward(yawToward(door.angle));
      const length = Math.hypot(door.x, door.z);
      close(look.x, door.x / length);
      close(look.z, door.z / length);
    }
  });

  it("keeps visitors inside the walkable circle", () => {
    const clamped = clampToRoom({ x: 30, z: 40 });
    close(Math.hypot(clamped.x, clamped.z), ROOM.walkRadius);
    expect(clampToRoom({ x: 1, z: 1 })).toEqual({ x: 1, z: 1 });
  });

  it("walks forward along the view and never faster on a diagonal", () => {
    const ahead = step({ x: 0, z: 0 }, 0, { forward: 1, strafe: 0 }, 2, 1);
    close(ahead.x, 0);
    close(ahead.z, -2);
    const diagonal = step({ x: 0, z: 0 }, 0, { forward: 1, strafe: 1 }, 2, 1);
    close(Math.hypot(diagonal.x, diagonal.z), 2);
    const right = step({ x: 0, z: 0 }, 0, { forward: 0, strafe: 1 }, 2, 1);
    close(right.x, 2); // strafing right at yaw 0 goes +X
  });

  it("finds the door you're facing, only within reach and aim", () => {
    const doors = [0, 1, 2, 3, 4].map((i) => doorPlacement(i, 5));
    const target = doors[2];
    // Stand 2 m in front of door 2, looking at it.
    const unit = { x: target.x / ROOM.radius, z: target.z / ROOM.radius };
    const near = { x: target.x - unit.x * 2, z: target.z - unit.z * 2 };
    expect(facingDoor(near, yawToward(target.angle), doors)).toBe(2);
    // Looking the opposite way: nothing.
    expect(facingDoor(near, yawToward(target.angle) + Math.PI, doors)).toBeNull();
    // From the centre every door is out of reach.
    expect(facingDoor({ x: 0, z: 0 }, yawToward(target.angle), doors)).toBeNull();
  });

  it("measures angles the short way round", () => {
    close(angleBetween(0.1, 2 * Math.PI - 0.1), 0.2);
    close(angleBetween(Math.PI, -Math.PI), 0);
  });

  it("live projects get a door to their site; the rest open their case study", () => {
    const doors = doorsFromProjects(builtInProjects);
    const live = doors.find((door) => door.slug === "kalamari-arts")!;
    expect(live.external).toBe(true);
    expect(live.href).toMatch(/^https:\/\//);
    const soon = doors.find((door) => door.slug === "questboard")!;
    expect(soon.comingSoon).toBe(true);
    expect(soon.href).toBe("/work/questboard");
  });
});
