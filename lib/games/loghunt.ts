/**
 * lib/games/loghunt.ts — Log Hunt: one wrong line in a screen of logs.
 *
 * Each round shows ten log lines of one kind (HTTP access logs, Kubernetes
 * events, rollouts, disk usage, cache stats…) where exactly one line is off:
 * a 503 hiding among 200s, a 4.8 s request among 40 ms ones, an OOMKill, a
 * rollout stuck at 2/3, a disk at 97 %, a clock going backwards.
 *
 * Fairness: the odd line is always odd in the same family's terms, so a
 * player who reads the lines can always find it.
 *
 * In online play the server keeps the answer key (GameSession.secret) and
 * sends only the lines; each pick is judged by the server.
 */
import { createRng, int, pick, shuffle, type Rng } from "./random";

export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";
export type LogLine = { time: string; level: LogLevel; service: string; message: string };
/** What the player sees: a log file's name and its lines. */
export type PublicLogRound = { file: string; lines: LogLine[] };
/** Plus the family (which kind of anomaly), kept on the server and in tests. */
export type LogRound = PublicLogRound & { family: string };

export const LOG_HUNT_ROUNDS = 10;
export const LINES_PER_ROUND = 10;

const ROUTES = ["/v1/projects", "/v1/releases", "/v1/status", "/health", "/v1/search", "/v1/auth/session", "/v1/games/top"];
const METHODS = ["GET", "GET", "GET", "POST", "PATCH"];
const SERVICES = ["api-gateway", "web", "worker", "billing", "search"];
const PODS = ["api", "web", "worker", "cron", "search", "queue"];

const hex = (rng: Rng, n: number) => Array.from({ length: n }, () => "0123456789abcdef"[int(rng, 0, 15)]).join("");

type Family = {
  name: string;
  /** What the round is titled: a plain log file name, so it doesn't give the anomaly away. */
  file: string;
  normal: (rng: Rng) => Omit<LogLine, "time">;
  odd: (rng: Rng) => Omit<LogLine, "time">;
  /** clock-skew is the one family judged on time, not text. */
  oddTime?: boolean;
};

const http = (rng: Rng, status: number, ms: number): Omit<LogLine, "time"> => ({
  level: "INFO",
  service: pick(rng, SERVICES),
  message: `${pick(rng, METHODS)} ${pick(rng, ROUTES)} ${status} ${ms}ms req=${hex(rng, 6)}`,
});

const FAMILIES: Family[] = [
  {
    name: "http-status",
    file: "access.log",
    normal: (rng) => http(rng, pick(rng, [200, 200, 200, 201, 204, 304]), int(rng, 12, 140)),
    odd: (rng) => http(rng, pick(rng, [500, 502, 503]), int(rng, 12, 140)),
  },
  {
    name: "http-latency",
    file: "access.log",
    normal: (rng) => http(rng, 200, int(rng, 18, 160)),
    odd: (rng) => http(rng, 200, int(rng, 2400, 6800)),
  },
  {
    name: "k8s-events",
    file: "kubelet.log",
    normal: (rng) => {
      const pod = `${pick(rng, PODS)}-${hex(rng, 5)}`;
      return { level: "INFO", service: "kubelet", message: pick(rng, [`pod/${pod} Started container`, `pod/${pod} Readiness probe succeeded`, `pod/${pod} Pulled image in 1.${int(rng, 1, 9)}s`]) };
    },
    odd: (rng) => ({ level: "INFO", service: "kubelet", message: `pod/${pick(rng, PODS)}-${hex(rng, 5)} Container terminated: OOMKilled (exit 137)` }),
  },
  {
    name: "rollout",
    file: "deploy.log",
    normal: (rng) => {
      const n = int(rng, 2, 4);
      return { level: "INFO", service: "deploy", message: `deployment/${pick(rng, PODS)} ${n}/${n} replicas ready · rev ${int(rng, 40, 99)}` };
    },
    odd: (rng) => {
      const n = int(rng, 3, 4);
      return { level: "INFO", service: "deploy", message: `deployment/${pick(rng, PODS)} ${n - 1}/${n} replicas ready · rev ${int(rng, 40, 99)}` };
    },
  },
  {
    name: "disk",
    file: "node-exporter.log",
    normal: (rng) => ({ level: "INFO", service: "node-exporter", message: `node-${pick(rng, ["a", "b", "c", "d"])} ${pick(rng, ["/", "/var", "/data"])} ${int(rng, 31, 68)}% used` }),
    odd: (rng) => ({ level: "INFO", service: "node-exporter", message: `node-${pick(rng, ["a", "b", "c", "d"])} ${pick(rng, ["/", "/var", "/data"])} ${int(rng, 95, 99)}% used` }),
  },
  {
    name: "cache",
    file: "cache.log",
    normal: (rng) => ({ level: "DEBUG", service: "cache", message: `hit ratio 0.${int(rng, 91, 99)} · keys ${int(rng, 12, 19)}k · evictions ${int(rng, 0, 9)}` }),
    odd: (rng) => ({ level: "DEBUG", service: "cache", message: `hit ratio 0.${int(rng, 21, 39)} · keys ${int(rng, 12, 19)}k · evictions ${int(rng, 700, 990)}` }),
  },
  {
    name: "tls",
    file: "cert-manager.log",
    normal: (rng) => ({ level: "INFO", service: "cert-manager", message: `certificate ${pick(rng, ["api", "www", "app", "cdn"])}.horyezon.dev valid · expires in ${int(rng, 40, 88)}d` }),
    odd: (rng) => ({ level: "INFO", service: "cert-manager", message: `certificate ${pick(rng, ["api", "www", "app", "cdn"])}.horyezon.dev valid · expires in ${int(rng, 1, 3)}d` }),
  },
  {
    name: "clock-skew",
    file: "access.log",
    normal: (rng) => http(rng, 200, int(rng, 18, 120)),
    odd: (rng) => http(rng, 200, int(rng, 18, 120)),
    oddTime: true,
  },
];

function stamp(ms: number): string {
  return new Date(ms).toISOString().slice(11, 23); // HH:MM:SS.mmm
}

export function generateLogHunt(seed: number): { rounds: LogRound[]; answers: number[] } {
  const rng = createRng(seed);
  // Every family before any repeats, in a random order.
  const order = [...shuffle(rng, FAMILIES), ...shuffle(rng, FAMILIES)].slice(0, LOG_HUNT_ROUNDS);
  const rounds: LogRound[] = [];
  const answers: number[] = [];

  order.forEach((family, round) => {
    const odd = int(rng, 1, LINES_PER_ROUND - 2); // never the first or last line
    let time = Date.UTC(2026, 10, 30, 14, round * 3, 0) + int(rng, 0, 50_000);
    const lines: LogLine[] = [];
    for (let i = 0; i < LINES_PER_ROUND; i++) {
      time += int(rng, 40, 900);
      const isOdd = i === odd;
      const body = isOdd && !family.oddTime ? family.odd(rng) : family.normal(rng);
      // clock-skew: the odd line's time jumps back before the line above it.
      const when = isOdd && family.oddTime ? time - int(rng, 4_000, 9_000) : time;
      lines.push({ time: stamp(when), ...body });
    }
    rounds.push({ family: family.name, file: family.file, lines });
    answers.push(odd);
  });
  return { rounds, answers };
}

/** Seconds allowed per round: 15 at first, down to 8. */
export function roundTimeLimit(round: number): number {
  return Math.max(8, 15 - round);
}

/** 100 per right answer, plus up to 500 for speed overall. */
export function scoreLogHunt(correct: number, seconds: number): number {
  return correct * 100 + Math.max(0, Math.round(500 - seconds * 3)) * (correct > 0 ? 1 : 0);
}
