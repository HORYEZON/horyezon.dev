/**
 * content/skills.ts — the stack, grouped (built-in content).
 *
 * Groups show in the order they first appear here. Drawn from the tools the
 * products actually use; edit in Admin → Skills.
 */
import type { Skill } from "@/lib/content/types";

const groups: Array<[group: string, names: string[]]> = [
  [
    "AI engineering",
    [
      "LLM APIs (OpenAI-compatible, Groq)",
      "Claude & agentic coding",
      "Retrieval / RAG",
      "Prompt design & evals",
      "AI guard rails (PII, caps, fallbacks)",
    ],
  ],
  [
    "Frontend",
    ["TypeScript", "React 19", "Next.js (App Router)", "Tailwind CSS", "Framer Motion", "Accessibility"],
  ],
  [
    "Backend & data",
    ["Node.js", "PostgreSQL", "Prisma", "Zod", "REST + OpenAPI", "Auth (NextAuth, TOTP)", "PHP / Laravel"],
  ],
  ["3D & media", ["Three.js", "React Three Fiber", "WebXR", "Web Audio", "Canvas 2D", "glTF / Draco"]],
  [
    "DevOps & cloud",
    [
      "Vercel",
      "Cloudflare R2 & Workers",
      "Durable Objects",
      "Docker",
      "GitHub Actions",
      "Terraform",
      "Neon / Supabase",
      "Lighthouse budgets",
    ],
  ],
];

export const builtInSkills: Skill[] = groups.flatMap(([group, names], groupIndex) =>
  names.map((name, index) => ({
    id: `skill-${groupIndex + 1}-${index + 1}`,
    name,
    group,
    published: true,
    sortOrder: (groupIndex + 1) * 100 + index,
  }))
);
