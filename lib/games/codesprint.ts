/**
 * lib/games/codesprint.ts — Code Sprint: type a real snippet, fast and clean.
 *
 * Score = words per minute × accuracy² × 10, so accuracy matters more than
 * raw speed. A "word" is five characters (the typing-test convention).
 * WPM counts only correctly typed characters, and the time is measured by the
 * server from the round's start, so neither can be inflated from the browser.
 *
 * The snippets are original, short, and from the stacks this site is about.
 */
import { createRng, int } from "./random";

export type Snippet = { id: string; language: string; code: string };

export const SNIPPETS: Snippet[] = [
  { id: "ts-fetch", language: "TypeScript", code: 'const res = await fetch("/api/status");\nconst { ok } = await res.json();\nif (!ok) throw new Error("degraded");' },
  { id: "ts-zod", language: "TypeScript", code: "const Project = z.object({\n  slug: z.string(),\n  live: z.boolean(),\n});" },
  { id: "ts-retry", language: "TypeScript", code: "for (let i = 0; i < 3; i++) {\n  try { return await call(); }\n  catch { await sleep(2 ** i * 100); }\n}" },
  { id: "py-sum", language: "Python", code: "def p95(samples):\n    ordered = sorted(samples)\n    return ordered[int(len(ordered) * 0.95)]" },
  { id: "py-dict", language: "Python", code: 'counts = {}\nfor line in open("access.log"):\n    code = line.split()[8]\n    counts[code] = counts.get(code, 0) + 1' },
  { id: "sql-top", language: "SQL", code: "SELECT name, score\nFROM game_score\nWHERE game = 'log-hunt'\nORDER BY score DESC\nLIMIT 10;" },
  { id: "sql-index", language: "SQL", code: "CREATE INDEX idx_checks_target\nON status_check (target, checked_at DESC);" },
  { id: "bash-deploy", language: "Bash", code: 'set -euo pipefail\nyarn check\ngit push origin main\necho "shipped $(git rev-parse --short HEAD)"' },
  { id: "bash-grep", language: "Bash", code: "grep -c ' 503 ' access.log\ntail -n 100 app.log | grep ERROR" },
  { id: "yaml-gha", language: "YAML", code: "on: push\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4" },
  { id: "yaml-k8s", language: "YAML", code: "resources:\n  requests:\n    cpu: 250m\n    memory: 256Mi\n  limits:\n    memory: 512Mi" },
  { id: "docker", language: "Dockerfile", code: "FROM node:24-alpine\nWORKDIR /app\nCOPY . .\nRUN yarn install --frozen-lockfile\nCMD [\"yarn\", \"start\"]" },
  { id: "tf-bucket", language: "Terraform", code: 'resource "cloudflare_r2_bucket" "media" {\n  account_id = var.account_id\n  name       = "horyezon-media"\n}' },
  { id: "go-handler", language: "Go", code: 'http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {\n\tw.WriteHeader(http.StatusOK)\n})' },
  { id: "tsx-hook", language: "React", code: "const [open, setOpen] = useState(false);\nuseEffect(() => {\n  if (open) track(\"palette_opened\");\n}, [open]);" },
  { id: "prisma", language: "Prisma", code: "model Release {\n  id        String   @id @default(cuid())\n  version   String\n  shippedAt DateTime\n}" },
];

export function snippetFor(seed: number): Snippet {
  return SNIPPETS[int(createRng(seed), 0, SNIPPETS.length - 1)];
}

/** Faster than this is a script, not a person. */
export const MAX_HUMAN_WPM = 220;

export type SprintResult = { correct: number; accuracy: number; wpm: number; score: number; finished: boolean };

/** Compares what was typed with the snippet, character by character. */
export function scoreSprint(code: string, typed: string, seconds: number): SprintResult {
  let correct = 0;
  for (let i = 0; i < Math.min(code.length, typed.length); i++) if (typed[i] === code[i]) correct++;
  const accuracy = correct / Math.max(code.length, typed.length, 1);
  const minutes = Math.max(seconds, 1) / 60;
  const wpm = correct / 5 / minutes;
  return {
    correct,
    accuracy,
    wpm: Math.round(wpm),
    score: Math.round(wpm * accuracy * accuracy * 10),
    finished: typed.length >= code.length,
  };
}
