/**
 * globals.d.ts — type declarations for imports TypeScript can't see into.
 *
 * `import "./globals.css"` is handled by Next.js, not TypeScript. Newer
 * editors check side-effect imports and flag it without this line.
 */
declare module "*.css";
