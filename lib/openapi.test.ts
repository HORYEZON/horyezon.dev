/**
 * lib/openapi.test.ts — keeps Admin → API docs complete (v1.4.1).
 *
 * The owner, 12/06/26: keep the API docs "update[d] kapag may bagong
 * endpoints". The house rule already says a new route updates
 * lib/openapi.ts (or lib/admin/openapi.ts) in the same change; this test is
 * the net under that rule. It reads every route file under app/api/, finds
 * the HTTP methods it exports, and checks each one is in the OpenAPI
 * document; and the other way round, that nothing documented has lost its
 * route. A new endpoint without docs fails `yarn test`, so CI stops it before
 * it ships.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { adminPaths } from "@/lib/admin/openapi";
import { buildOpenApiSpec, countOperations } from "@/lib/openapi";

const API_DIR = join(process.cwd(), "app", "api");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** Routes left out of the docs on purpose, and why. */
const NOT_DOCUMENTED: Record<string, string> = {
  // NextAuth's own sign-in endpoints (CSRF token, session, callbacks): the
  // library's protocol, not this site's API. kalamari.arts leaves them out too.
  "/auth/{nextauth}": "NextAuth",
};

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? routeFiles(path) : name === "route.ts" ? [path] : [];
  });
}

/** The HTTP methods a route file exports, however it writes them. */
export function exportedMethods(source: string): string[] {
  const found = new Set<string>();
  // export async function GET(…) · export const PATCH = …
  for (const [, method] of source.matchAll(/export\s+(?:async\s+)?(?:function|const|let)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)) found.add(method);
  // export const { GET, POST } = handlers · export { handler as GET }
  for (const [, names] of source.matchAll(/export\s+(?:const\s+)?\{([^}]*)\}/g)) {
    for (const name of names.split(",").map((part) => part.trim().split(/\s+as\s+/).pop() ?? "")) if ((METHODS as readonly string[]).includes(name)) found.add(name);
  }
  return [...found].sort();
}

/** app/api/admin/[resource]/[id]/route.ts → /admin/{resource}/{id} (the spec's server is /api). */
function specPath(file: string): string {
  const route = relative(API_DIR, file).split(sep).slice(0, -1).join("/");
  return `/${route}`.replace(/\[\.\.\.(\w+)\]/g, "{$1}").replace(/\[(\w+)\]/g, "{$1}");
}

/** A path as a pattern: every {param} matches any one segment, so /admin/{resource} matches /admin/projects. */
const pattern = (path: string) => new RegExp(`^${path.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, "[^/]+")}$`);

const spec = buildOpenApiSpec(adminPaths());
const documented = Object.entries(spec.paths).flatMap(([path, item]) =>
  METHODS.filter((method) => item?.[method.toLowerCase() as Lowercase<(typeof METHODS)[number]>]).map((method) => ({ method, path }))
);
const routes = routeFiles(API_DIR).flatMap((file) => {
  const path = specPath(file);
  return exportedMethods(readFileSync(file, "utf8")).map((method) => ({ method, path, file: relative(process.cwd(), file) }));
});

describe("Admin → API docs cover every endpoint", () => {
  it("finds the routes and their methods", () => {
    expect(routes.length).toBeGreaterThan(30);
    expect(exportedMethods("export const { GET, POST } = handlers;")).toEqual(["GET", "POST"]);
    expect(exportedMethods("export async function GET() {}\nexport const PATCH = (r) => save(r);")).toEqual(["GET", "PATCH"]);
    expect(exportedMethods("export { handler as DELETE, helper };")).toEqual(["DELETE"]);
  });

  it("documents every method of every route (add new ones to lib/openapi.ts or lib/admin/openapi.ts)", () => {
    const missing = routes
      .filter((route) => !NOT_DOCUMENTED[route.path])
      // A generic route (/admin/{resource}) is documented once per resource, so any match will do.
      .filter((route) => !documented.some((doc) => doc.method === route.method && (doc.path === route.path || pattern(route.path).test(doc.path))))
      .map((route) => `${route.method} /api${route.path}  (${route.file})`);
    expect(missing, `Endpoints missing from the API docs:\n${missing.join("\n")}`).toEqual([]);
  });

  it("documents nothing that has no route any more", () => {
    const stale = documented
      .filter((doc) => !routes.some((route) => route.method === doc.method && (route.path === doc.path || pattern(route.path).test(doc.path))))
      .map((doc) => `${doc.method} /api${doc.path}`);
    expect(stale, `Documented, but no route answers:\n${stale.join("\n")}`).toEqual([]);
  });

  it("counts the operations it shows (the Settings card says how many)", () => {
    expect(countOperations(spec)).toBe(documented.length);
  });
});
