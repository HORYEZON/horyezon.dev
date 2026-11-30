import { describe, expect, it } from "vitest";
import { builtInProjects } from "@/content/projects";
import { RESOURCES, getResource } from "./resources";
import { inputSchema } from "./schema";

const projects = getResource("projects")!;

/** A built-in row as the form would send it (dates as YYYY-MM-DD). */
function asForm(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const field of projects.fields) {
    const value = row[field.name];
    out[field.name] = field.type === "date" && typeof value === "string" ? value.slice(0, 10) : (value ?? "");
  }
  return out;
}

describe("admin input schemas", () => {
  it("every built-in project passes the create schema", () => {
    for (const project of builtInProjects) {
      const result = inputSchema(projects).safeParse(asForm(project));
      expect(result.success, JSON.stringify(result.error?.flatten().fieldErrors)).toBe(true);
    }
  });

  it("converts form values into database values", () => {
    const parsed = inputSchema(projects).parse({
      ...asForm(builtInProjects[0]),
      version: "",
      startedAt: "2026-05-06",
      endedAt: "",
      stack: [" Next.js ", "", "Prisma"],
      liveUrl: "",
    });
    expect(parsed.version).toBeNull(); // optional text: "" → null
    expect(parsed.startedAt).toEqual(new Date("2026-05-06T00:00:00.000Z"));
    expect(parsed.endedAt).toBeNull();
    expect(parsed.stack).toEqual(["Next.js", "Prisma"]); // trimmed, blanks dropped
    expect(parsed.liveUrl).toBeNull();
  });

  it("rejects bad values with field-level messages", () => {
    const result = inputSchema(projects).safeParse({
      ...asForm(builtInProjects[0]),
      slug: "Not A Slug",
      accentColor: "pink",
      liveUrl: "javascript:alert(1)",
      status: "SHIPPED",
    });
    expect(result.success).toBe(false);
    const fields = result.error!.flatten().fieldErrors;
    expect(Object.keys(fields).sort()).toEqual(["accentColor", "liveUrl", "slug", "status"]);
  });

  it("partial (update) schemas accept just one field", () => {
    expect(inputSchema(projects, { partial: true }).parse({ published: false })).toEqual({ published: false });
  });

  it("never writes read-only fields (a visitor's message can't be edited)", () => {
    const messages = getResource("messages")!;
    const parsed = inputSchema(messages, { partial: true }).parse({ status: "READ", body: "rewritten" });
    expect(parsed).toEqual({ status: "READ" });
  });

  it("every resource's sections name real fields, each exactly once", () => {
    for (const resource of RESOURCES) {
      const names = resource.fields.map((field) => field.name);
      const inSections = resource.sections.flatMap(([, fields]) => fields);
      expect([...inSections].sort()).toEqual([...names].sort());
    }
  });
});
