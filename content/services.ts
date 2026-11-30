/**
 * content/services.ts — what Horyezon builds for others (built-in content).
 */
import type { Service } from "@/lib/content/types";

export const builtInServices: Service[] = [
  {
    id: "service-ai",
    title: "AI features that ship",
    summary:
      "Assistants, retrieval and agent workflows inside real products, with the guard rails production needs: PII redaction, cost caps, fallbacks and evals.",
    bullets: [
      "LLM assistants and docents",
      "Retrieval over your own content",
      "Agentic workflows and tooling",
      "Provider-agnostic: Claude, Groq, any OpenAI-compatible API",
    ],
    icon: "sparkles",
    published: true,
    sortOrder: 1,
  },
  {
    id: "service-fullstack",
    title: "Full-stack products",
    summary:
      "From the Postgres schema to the admin dashboard: auth, payments, uploads, email, and an API documented end to end.",
    bullets: [
      "Next.js, TypeScript, Prisma",
      "Admin dashboards and CMSs",
      "Payments (PayMongo) and transactional email",
      "OpenAPI-documented APIs",
    ],
    icon: "layers",
    published: true,
    sortOrder: 2,
  },
  {
    id: "service-immersive",
    title: "Immersive web",
    summary:
      "Walk-through 3D spaces in the browser, on phones and in VR, built to load fast and to be edited by people who don't write code.",
    bullets: [
      "Three.js and React Three Fiber",
      "WebXR (VR mode)",
      "Realtime multiplayer",
      "Scene editors for non-coders",
    ],
    icon: "box",
    published: true,
    sortOrder: 3,
  },
  {
    id: "service-devops",
    title: "DevOps and reliability",
    summary:
      "Pipelines, previews and monitoring that make shipping every day uneventful: CI, edge deploys, uptime checks and performance budgets.",
    bullets: [
      "Vercel and Cloudflare (R2, Workers)",
      "CI/CD with GitHub Actions",
      "Status pages and uptime checks",
      "Lighthouse 100 as a budget",
    ],
    icon: "server-cog",
    published: true,
    sortOrder: 4,
  },
];
