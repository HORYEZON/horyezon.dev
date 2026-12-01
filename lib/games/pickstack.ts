/**
 * lib/games/pickstack.ts — Pick the Stack: a brief, four stacks, and why.
 *
 * Each game draws five briefs ("a bank's core ledger", "chat for 100k people
 * at once"…). Every stack offered earns 0–3: 3 fits the brief best, 2 works
 * with trade-offs, 1 can be made to work but fights the brief, 0 doesn't fit.
 * After each pick the game shows why, for every option.
 *
 * Plus points: the player may write why they chose (optional). The server
 * asks the AI to grade it 0–3 against the brief (lib/games/grading.ts); with
 * no AI available a real sentence earns a flat 1.
 *
 * The briefs, options and their points are content, shared by the browser
 * and the server; the server rebuilds the game from the seed to score it.
 */
import { createRng, shuffle } from "./random";

export type StackOption = { stack: string; points: 0 | 1 | 2 | 3; why: string };
export type Scenario = { id: string; title: string; brief: string; options: StackOption[] };

export const PICK_STACK_ROUNDS = 5;
export const REASON_MAX = 400;
/** Points per stack point, and per reason point. */
export const STACK_POINT = 100;
export const REASON_POINT = 40;

export const SCENARIOS: Scenario[] = [
  {
    id: "ledger",
    title: "A bank's core ledger",
    brief: "Money moves between accounts. Every transfer must be exact, audited and applied once, never twice, at thousands of transactions a second at peak.",
    options: [
      { stack: "Java + Spring Boot, PostgreSQL (an append-only ledger table, serializable transactions), Kafka for events", points: 3, why: "ACID transactions and double-entry rows keep money exact and auditable; Kafka carries events without being the source of truth." },
      { stack: "Go services, PostgreSQL, idempotency keys on every transfer", points: 2, why: "Strong consistency and safe retries; fewer ready-made banking libraries, so more to build yourself." },
      { stack: "Node.js + MongoDB with multi-document transactions", points: 1, why: "Possible since MongoDB added transactions, but a relational ledger with constraints is the safer default for money." },
      { stack: "Firestore written directly from the mobile app", points: 0, why: "A client changing balances can't be trusted, and there's no server-side ledger to audit." },
    ],
  },
  {
    id: "chat",
    title: "Chat for 100,000 people at once",
    brief: "A real-time chat: messages arrive in under a second, people stay connected for hours, and history is kept.",
    options: [
      { stack: "Elixir + Phoenix Channels, Redis pub/sub, PostgreSQL for history", points: 3, why: "Built for huge numbers of long-lived connections; Redis fans messages out across servers; Postgres keeps the history." },
      { stack: "Node.js + Socket.IO with the Redis adapter, MongoDB for history", points: 2, why: "Proven and quick to build; scaling sockets across many servers needs care." },
      { stack: "Django serving long-polling requests", points: 1, why: "Works for a few users; each waiting request holds a worker, so it gets expensive fast." },
      { stack: "Serverless functions polling the database every second", points: 0, why: "100,000 clients polling would hammer the database, and functions aren't made for long connections." },
    ],
  },
  {
    id: "marketing",
    title: "A product launch's marketing site",
    brief: "Ten pages that must load fast and rank on search, edited by the marketing team without waiting for a developer.",
    options: [
      { stack: "Astro (static pages) + a headless CMS, on a CDN", points: 3, why: "Static pages are the fastest and cheapest to serve; the CMS lets marketing publish without a deploy." },
      { stack: "WordPress with a caching plugin on managed hosting", points: 2, why: "Marketers know it; heavier, and plugins need patching." },
      { stack: "A React app rendered only in the browser", points: 1, why: "Slower first paint and weaker SEO for content that rarely changes." },
      { stack: "Microservices on a Kubernetes cluster", points: 0, why: "Far more to run than ten pages need." },
    ],
  },
  {
    id: "analytics",
    title: "Dashboards over billions of events",
    brief: "Product analytics: billions of rows, dashboards that answer in about a second, and a tight budget, self-hosted.",
    options: [
      { stack: "ClickHouse (columnar), a small TypeScript API, React charts", points: 3, why: "Columnar storage scans billions of rows in seconds and compresses well, on modest hardware." },
      { stack: "A managed warehouse (BigQuery or Snowflake) with dbt", points: 2, why: "Excellent at scale, but paying per query adds up when dashboards refresh all day." },
      { stack: "PostgreSQL with an index on every column", points: 1, why: "Fine for millions of rows; ad-hoc aggregates over billions get slow, and the indexes slow the writes." },
      { stack: "One MongoDB node running aggregation pipelines", points: 0, why: "One document-store node doing billion-row aggregations will be slow and expensive." },
    ],
  },
  {
    id: "smallshop",
    title: "An online shop for a small business",
    brief: "About 500 products, card payments and shipping, for a business with no engineers on staff.",
    options: [
      { stack: "Shopify with a theme", points: 3, why: "No servers to run: payments, taxes, security and updates are handled, and staff can manage it." },
      { stack: "Next.js + Stripe Checkout + a headless commerce API", points: 2, why: "Fast and flexible, but someone has to build and maintain it." },
      { stack: "A custom Laravel shop built from scratch", points: 1, why: "Possible, but it reinvents carts, payments and security for 500 products." },
      { stack: "Microservices with event sourcing on Kubernetes", points: 0, why: "Heavy machinery nobody on staff can run." },
    ],
  },
  {
    id: "iot",
    title: "Readings from 50,000 sensors",
    brief: "Each sensor reports every 10 seconds over spotty mobile data; the team needs live charts and a year of history.",
    options: [
      { stack: "MQTT broker → Kafka → InfluxDB or TimescaleDB, with Grafana", points: 3, why: "MQTT is made for small devices on poor networks; a time-series database handles the writes and the range queries." },
      { stack: "HTTPS posts to an API, PostgreSQL with partitioned tables", points: 2, why: "Works with care; an HTTP request per reading is heavier on devices and servers than MQTT." },
      { stack: "Each sensor writes straight to MongoDB", points: 1, why: "Devices holding database credentials is a security risk, and time-range queries are harder." },
      { stack: "Append every reading to one CSV file on a server", points: 0, why: "One file can't take 5,000 writes a second, or answer queries over a year." },
    ],
  },
  {
    id: "admintool",
    title: "An internal tool for 20 staff",
    brief: "Forms and tables over an existing PostgreSQL database, with logins, needed in days, not months.",
    options: [
      { stack: "Django admin (or Retool) on the existing database", points: 3, why: "Forms, tables, search and logins nearly for free: days, not weeks." },
      { stack: "Next.js + Prisma + a component library", points: 2, why: "Fully custom and pleasant to use, but more to build and maintain." },
      { stack: "A native desktop app", points: 1, why: "Installs and updates for 20 people, for a problem a web page solves." },
      { stack: "Microservices with event sourcing", points: 0, why: "A lot of machinery for simple create-read-update-delete." },
    ],
  },
  {
    id: "mlserving",
    title: "Serving a machine-learning model",
    brief: "A Python model that must answer in under 100 ms, with traffic that swings through the day.",
    options: [
      { stack: "FastAPI around the model in Docker on Kubernetes with autoscaling, Redis caching repeat answers", points: 3, why: "The model stays in Python, containers scale with traffic, and the cache absorbs repeats." },
      { stack: "A managed endpoint (SageMaker or Vertex AI)", points: 2, why: "Less to run; costs more and ties you to one cloud." },
      { stack: "Rewrite the model in JavaScript to run in the browser", points: 1, why: "Only works for tiny models, and it hands the model to anyone who opens the page." },
      { stack: "The notebook on a laptop, shared through a tunnel", points: 0, why: "No uptime, no scaling, and it's gone when the laptop sleeps." },
    ],
  },
  {
    id: "multiplayer",
    title: "Rooms for an online party game",
    brief: "Rooms of up to 8 players, moves shared in real time, players all over the world, and no cheating.",
    options: [
      { stack: "One Cloudflare Durable Object per room, over WebSockets", points: 3, why: "Each room has one authoritative place to run, created near its players, and it scales room by room." },
      { stack: "An authoritative Node.js game server with Redis for matchmaking", points: 2, why: "The server decides what's true; you run, place and scale the servers yourself." },
      { stack: "Peer-to-peer WebRTC with one player as the host", points: 1, why: "Cheap to run, but the host can cheat, and a host who leaves ends the game." },
      { stack: "Clients posting moves to a REST API and polling for others", points: 0, why: "Polling adds lag every turn and loads the server for nothing." },
    ],
  },
  {
    id: "mvp",
    title: "A startup's first mobile app",
    brief: "Logins, a database, file uploads and push notifications, built by two developers in six weeks.",
    options: [
      { stack: "Supabase or Firebase (auth, database, storage, functions)", points: 3, why: "Most of an MVP's backend, managed: build the product now, move off later if needed." },
      { stack: "Next.js API routes + PostgreSQL (Neon) + an auth library", points: 2, why: "Full control with little to operate, but more code to write and own." },
      { stack: "Spring Boot microservices on Kubernetes", points: 1, why: "Great at scale; far too much for two people and six weeks." },
      { stack: "Everything stored only on the phone", points: 0, why: "No accounts across devices, no backup, nothing shared." },
    ],
  },
  {
    id: "search",
    title: "Search across a product catalogue",
    brief: "Two million items, results while typing, forgiving of typos, with filters by brand and price.",
    options: [
      { stack: "Elasticsearch or OpenSearch (or Typesense), fed from the main database", points: 3, why: "Made for relevance, typo tolerance, facets and fast results." },
      { stack: "PostgreSQL full-text search with trigram indexes", points: 2, why: "Good enough for many catalogues; fewer controls over relevance." },
      { stack: "SQL LIKE '%term%' queries", points: 1, why: "No typo tolerance, and slow on two million rows." },
      { stack: "Loop over every product in the API on each keystroke", points: 0, why: "Two million comparisons a keystroke: slow for one user, down for many." },
    ],
  },
  {
    id: "spikyapi",
    title: "A public API with sudden spikes",
    brief: "Normally quiet, then ten times the traffic for an hour when a partner sends a newsletter.",
    options: [
      { stack: "Stateless containers behind a load balancer with autoscaling, Redis cache, PostgreSQL read replicas", points: 3, why: "Scale out for the spike and back in after; the cache and replicas take the read load." },
      { stack: "Serverless functions with a serverless database", points: 2, why: "Scales up fast and down to zero; watch cold starts and database connection limits." },
      { stack: "One large server, resized by hand before the newsletter", points: 1, why: "Works if you know the spike is coming; one machine is still one point of failure." },
      { stack: "Sessions kept in one server's memory", points: 0, why: "Can't add servers, and a restart logs everyone out mid-spike." },
    ],
  },
];

/** What the player sees: the briefs, each with its options in shuffled order. */
export type PickStackRound = { id: string; title: string; brief: string; options: StackOption[] };

export function generatePickStack(seed: number): PickStackRound[] {
  const rng = createRng(seed);
  return shuffle(rng, SCENARIOS)
    .slice(0, PICK_STACK_ROUNDS)
    .map((scenario) => ({ ...scenario, options: shuffle(rng, scenario.options) }));
}

/** A reason worth reading: a real sentence, not "idk". */
export function isRealReason(reason: string): boolean {
  const text = reason.trim();
  return text.length >= 40 && text.split(/\s+/).length >= 6;
}

export function scorePickStack(rounds: PickStackRound[], picks: number[], bonuses: number[]): { stackPoints: number; reasonPoints: number; score: number } {
  const stackPoints = rounds.reduce((sum, round, i) => sum + (round.options[picks[i]]?.points ?? 0), 0);
  const reasonPoints = bonuses.reduce((sum, bonus) => sum + Math.max(0, Math.min(3, Math.round(bonus))), 0);
  return { stackPoints, reasonPoints, score: stackPoints * STACK_POINT + reasonPoints * REASON_POINT };
}
