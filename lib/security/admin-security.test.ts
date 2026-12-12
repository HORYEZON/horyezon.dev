import { describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const findFirst = vi.fn();
vi.mock("@/lib/db", () => ({ db: null, requireDb: () => ({ adminSecurity: { findUnique, findFirst } }) }));

const { isMissingTable, readAdminSecurity, securityTablesReady } = await import("./admin-security");

/** What Prisma throws when `yarn db:push` hasn't created the table yet. */
const missingTable = () => Object.assign(new Error("The table `public.AdminSecurity` does not exist in the current database."), { code: "P2021" });
const unreachable = () => Object.assign(new Error("Can't reach database server"), { code: "P1001" });

describe("a database without v1.10's tables", () => {
  it("knows Prisma's missing-table error, and only that one", () => {
    expect(isMissingTable(missingTable())).toBe(true);
    expect(isMissingTable(unreachable())).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });

  it("reads as no two-factor, so the password still signs in", async () => {
    findUnique.mockRejectedValueOnce(missingTable());
    expect(await readAdminSecurity()).toBeNull();
  });

  it("never reads an unreachable database as no two-factor", async () => {
    findUnique.mockRejectedValueOnce(unreachable());
    await expect(readAdminSecurity()).rejects.toThrow(/Can't reach/);
  });

  it("tells Admin → Security to wait for `yarn db:push`", async () => {
    findFirst.mockRejectedValueOnce(missingTable());
    expect(await securityTablesReady()).toBe(false);
    findFirst.mockResolvedValueOnce(null);
    expect(await securityTablesReady()).toBe(true);
  });
});
