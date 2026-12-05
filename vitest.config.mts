/**
 * vitest.config.mts — unit tests (`yarn test`).
 *
 * Tests sit next to the code they test as `*.test.ts`. They never need a
 * database or network: the parts worth testing (game generators and
 * verifiers, redaction, the content fallback, password hashing) are pure.
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  // tsconfig.json keeps JSX as written ("preserve", for Next.js); tests that
  // render a component (*.test.tsx) need it turned into React calls.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: [
      // `@/…` resolves from the repo root, as in tsconfig.json.
      { find: /^@\//, replacement: root },
      // `import "server-only"` throws outside a React Server Component bundle;
      // in tests it's a no-op.
      { find: /^server-only$/, replacement: `${root}tests/server-only-stub.ts` },
    ],
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules/**", ".next/**", "workers/**"],
  },
});
