// v1.11: setting two-factor up asks for the password, and confirming it
// emails the admin (turned on, or set up again).
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  row: { totpEnabled: false, totpSecret: null as string | null, totpPendingSecret: null as string | null },
  updates: [] as { data: Record<string, unknown> }[],
  mails: [] as { to: string; again: boolean }[],
}));

vi.mock("@/lib/auth/require-admin-session", () => ({ requireAdminSession: async () => null }));
vi.mock("@/lib/env", () => ({ env: { auth: { adminEmail: "owner@example.com", adminPasswordHash: "stored-hash" } } }));
vi.mock("@/lib/auth/password", () => ({ verifyPassword: async (password: string, stored: string) => stored === "stored-hash" && password === "right-password" }));
vi.mock("@/lib/db", () => ({
  requireDb: () => ({
    adminSecurity: {
      update: async (args: { data: Record<string, unknown> }) => {
        state.updates.push(args);
        Object.assign(state.row, args.data);
        return state.row;
      },
    },
  }),
}));
vi.mock("@/lib/security/admin-security", () => ({
  ADMIN_SECURITY_ID: "singleton",
  ensureAdminSecurity: async () => state.row,
  readAdminSecurity: async () => ({ ...state.row }),
}));
vi.mock("@/lib/security/totp", () => ({
  generateTotpSecret: () => "NEWSECRET",
  totpKeyUri: () => "otpauth://totp/x",
  totpQrCodeDataUrl: async () => "data:image/png;base64,QR",
  verifyTotpToken: async (code: string, secret: string) => code === "123456" && secret === "NEWSECRET",
  generateRecoveryCodes: async () => ({ plaintext: ["A"], hashed: ["h(A)"] }),
}));
vi.mock("@/lib/security/notify", () => ({
  notifyTotpSetUp: async (to: string, again: boolean) => {
    state.mails.push({ to, again });
  },
}));

const { POST: setup } = await import("./setup/route");
const { POST: verify } = await import("./verify/route");

const post = (handler: (request: Request) => Promise<Response>, body: unknown) =>
  handler(new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));

describe("setting two-factor up", () => {
  beforeEach(() => {
    state.row = { totpEnabled: false, totpSecret: null, totpPendingSecret: null };
    state.updates = [];
    state.mails = [];
  });

  it("refuses without a password, or with a wrong one, and stores nothing", async () => {
    expect((await post(setup, {})).status).toBe(400);
    const wrong = await post(setup, { password: "nope" });
    expect(wrong.status).toBe(403);
    expect(state.updates).toHaveLength(0);
  });

  it("with the password, holds the new secret as pending only", async () => {
    state.row = { totpEnabled: true, totpSecret: "OLDSECRET", totpPendingSecret: null };
    const res = await post(setup, { password: "right-password" });
    expect(res.status).toBe(200);
    expect(state.row).toEqual({ totpEnabled: true, totpSecret: "OLDSECRET", totpPendingSecret: "NEWSECRET" });
  });

  it("confirming emails 'turned on' the first time", async () => {
    await post(setup, { password: "right-password" });
    const res = await post(verify, { code: "123456" });
    expect(res.status).toBe(200);
    expect(state.row).toEqual({ totpEnabled: true, totpSecret: "NEWSECRET", totpPendingSecret: null, totpRecoveryCodes: ["h(A)"] });
    expect(state.mails).toEqual([{ to: "owner@example.com", again: false }]);
  });

  it("confirming emails 'set up again' when two-factor was already on", async () => {
    state.row = { totpEnabled: true, totpSecret: "OLDSECRET", totpPendingSecret: null };
    await post(setup, { password: "right-password" });
    await post(verify, { code: "123456" });
    expect(state.row.totpSecret).toBe("NEWSECRET");
    expect(state.mails).toEqual([{ to: "owner@example.com", again: true }]);
  });

  it("a wrong code changes nothing and emails nothing", async () => {
    state.row = { totpEnabled: true, totpSecret: "OLDSECRET", totpPendingSecret: "NEWSECRET" };
    const res = await post(verify, { code: "000000" });
    expect(res.status).toBe(400);
    expect(state.row.totpSecret).toBe("OLDSECRET");
    expect(state.mails).toHaveLength(0);
  });
});
