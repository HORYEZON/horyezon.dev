/**
 * tests/server-only-stub.ts — stands in for the `server-only` package in tests.
 *
 * In the app, `import "server-only"` makes the build fail if a client component
 * imports server code. Vitest isn't a React bundler, so the real package would
 * throw on import; vitest.config.mts points it here instead.
 */
export {};
