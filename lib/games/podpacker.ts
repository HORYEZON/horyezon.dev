/**
 * lib/games/podpacker.ts — Pod Packer: schedule every pod onto a node.
 *
 * Each node has CPU (cores) and memory (GiB). Each pod asks for some of both.
 * Place every pod so no node goes over. Later levels add Kubernetes-style
 * rules:
 *   level 2  anti-affinity: replicas of one app must be on different nodes;
 *   level 3  a GPU node, tainted: only GPU pods may run there, and GPU pods
 *            may run nowhere else.
 *
 * Always solvable: a level is made by cutting each node's capacity into pods
 * (a known packing), labelling them so the rules hold for that packing, and
 * shuffling. Any valid placement is accepted, not just the one it was cut from.
 */
import { createRng, int, pick, shuffle, type Rng } from "./random";

export type PodNode = { id: string; name: string; cpu: number; mem: number; gpu: boolean };
export type Pod = { id: string; app: string; cpu: number; mem: number; gpu: boolean };
export type PodLevel = {
  level: 1 | 2 | 3;
  nodes: PodNode[];
  pods: Pod[];
  rules: { antiAffinity: boolean; gpuTaint: boolean };
};
/** pod id → node id */
export type Placement = Record<string, string>;

export const POD_LEVELS = [1, 2, 3] as const;

const APPS = ["cache", "queue", "cron", "search", "mailer", "metrics", "auth", "billing", "images", "feeds", "ledger", "notify"];

/** Cuts a capacity into pod-sized requests that add up to it exactly. */
function cut(rng: Rng, cpu: number, mem: number): Array<{ cpu: number; mem: number }> {
  const pods: Array<{ cpu: number; mem: number }> = [];
  let c = cpu;
  let m = mem;
  while (c > 0 && m > 0) {
    if (c <= 2 || m <= 2) {
      pods.push({ cpu: c, mem: m }); // the remainder becomes the last pod
      break;
    }
    const pc = int(rng, 1, Math.min(3, c - 1));
    const pm = pick(rng, [1, 2, 2, 4].filter((v) => v < m));
    pods.push({ cpu: pc, mem: pm });
    c -= pc;
    m -= pm;
  }
  return pods;
}

export function generatePodLevel(seed: number, level: 1 | 2 | 3): { level: PodLevel; solution: Placement } {
  const rng = createRng(seed);
  const nodeCount = level === 1 ? 2 : 3;
  const nodes: PodNode[] = Array.from({ length: nodeCount }, (_, i) => {
    const gpu = level === 3 && i === nodeCount - 1;
    return {
      id: `node-${i + 1}`,
      name: gpu ? `gpu-node-${i + 1}` : `node-${String.fromCharCode(97 + i)}`,
      cpu: gpu ? 4 : pick(rng, [4, 6, 8]),
      mem: gpu ? 8 : pick(rng, [8, 12, 16]),
      gpu,
    };
  });

  const solution: Placement = {};
  const pods: Pod[] = [];
  const apps = shuffle(rng, APPS);
  let appIndex = 0;
  let podIndex = 0;

  // Every app name is unique (a suffix once the list runs out), so only the
  // replicas labelled below can ever clash under anti-affinity.
  const nextApp = () => {
    const i = appIndex++;
    return i < apps.length ? apps[i] : `${apps[i % apps.length]}-${Math.floor(i / apps.length) + 1}`;
  };

  nodes.forEach((node) => {
    cut(rng, node.cpu, node.mem).forEach((size) => {
      const id = `pod-${++podIndex}`;
      pods.push({ id, app: node.gpu ? pick(rng, ["trainer", "inference"]) : nextApp(), cpu: size.cpu, mem: size.mem, gpu: node.gpu });
      solution[id] = node.id;
    });
  });

  if (level >= 2) {
    // One pod on each CPU node becomes a replica of "api", so the packing
    // above already spreads them across nodes, as anti-affinity requires.
    nodes
      .filter((node) => !node.gpu)
      .forEach((node) => {
        const pod = pods.find((p) => solution[p.id] === node.id && !p.gpu);
        if (pod) pod.app = "api";
      });
  }
  if (level === 3) {
    // GPU pods share a node by design; give each its own name to keep them clear.
    pods.filter((p) => p.gpu).forEach((p, i) => (p.app = `${p.app}-${i + 1}`));
  }

  return {
    level: { level, nodes, pods: shuffle(rng, pods), rules: { antiAffinity: level >= 2, gpuTaint: level === 3 } },
    solution,
  };
}

export function generatePodGame(seed: number) {
  return POD_LEVELS.map((level, i) => generatePodLevel(seed + i * 104729, level).level);
}

/** Why a placement is invalid, or null when it's valid. */
export function checkPlacement(level: PodLevel, placement: Placement): string | null {
  const nodes = new Map(level.nodes.map((node) => [node.id, node]));
  const used = new Map(level.nodes.map((node) => [node.id, { cpu: 0, mem: 0, apps: new Set<string>() }]));
  for (const pod of level.pods) {
    const nodeId = placement[pod.id];
    const node = nodeId ? nodes.get(nodeId) : undefined;
    if (!node) return `${pod.app} isn't scheduled`;
    const u = used.get(node.id)!;
    u.cpu += pod.cpu;
    u.mem += pod.mem;
    if (u.cpu > node.cpu) return `${node.name} is over its CPU`;
    if (u.mem > node.mem) return `${node.name} is over its memory`;
    if (level.rules.antiAffinity && u.apps.has(pod.app)) return `two ${pod.app} replicas on ${node.name}`;
    u.apps.add(pod.app);
    if (level.rules.gpuTaint && pod.gpu !== node.gpu) return pod.gpu ? `${pod.app} needs the GPU node` : `${node.name} only takes GPU pods`;
  }
  return null;
}

/**
 * Why `podId` can't go on `nodeId` given the rest of `placement`, or null if
 * it can. The game uses this for instant feedback while placing.
 */
export function canPlace(level: PodLevel, placement: Placement, podId: string, nodeId: string): string | null {
  const pod = level.pods.find((p) => p.id === podId);
  const node = level.nodes.find((n) => n.id === nodeId);
  if (!pod || !node) return "unknown pod or node";
  if (level.rules.gpuTaint && pod.gpu !== node.gpu) return pod.gpu ? "GPU pods only run on the GPU node" : `${node.name} only takes GPU pods`;
  const others = level.pods.filter((p) => p.id !== podId && placement[p.id] === nodeId);
  if (others.reduce((sum, p) => sum + p.cpu, pod.cpu) > node.cpu) return `${node.name} doesn't have the CPU`;
  if (others.reduce((sum, p) => sum + p.mem, pod.mem) > node.mem) return `${node.name} doesn't have the memory`;
  if (level.rules.antiAffinity && others.some((p) => p.app === pod.app)) return `${pod.app} replicas must be on different nodes`;
  return null;
}

/** 700 per level, plus up to 900 for speed overall. */
export function scorePodPacker(levels: number, seconds: number): number {
  return levels * 700 + Math.max(0, Math.round(900 - seconds * 5));
}
