/**
 * lib/museum/live/reports.ts — a visitor's report of a chat line, as it lands
 * in Admin → Messages.
 *
 * The reasons are kalamari.arts' (lib/museum/live/reports.ts). Where the report
 * goes is this site's own choice (owner, 12/05/26): kalamari writes it to its
 * Activity Log; here it becomes a message in the contact inbox, topic "Museum
 * chat report", with the email alert when that's set up, so no new table was
 * needed. The visitor's connection id is written into the message on a line of
 * its own, which is how the inbox's "Remove this visitor" finds it again.
 *
 * Framework-free: the report route writes with it, MessagesInbox reads with it.
 */

export const REPORT_REASONS = {
  rude: "Rude or bullying",
  inappropriate: "Inappropriate",
  spam: "Spam",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === "string" && value in REPORT_REASONS;
}

/** The inbox topic every report starts with (then " · " and the reason). */
export const REPORT_TOPIC = "Museum chat report";

/** A live connection id, as the Worker makes them (newId in workers/horyezon-live/src/museum.ts). */
export const VISITOR_ID = /^[a-z0-9]{6,32}$/;

const VISITOR_LINE = "Visitor id: ";
const LINE_ID = "Line id: ";

/** How a report names the chat line it's about: the route looks for it to keep one message per line. */
export function reportLineTag(mid: string): string {
  return `${LINE_ID}${mid}`;
}

export interface ReportedLine {
  /** The chat line's id. */
  mid: string;
  /** The sender's connection id. */
  id: string;
  name: string;
  text: string;
  at: number;
}

/** The Message row a report becomes (without the fields the route adds: ipHash, userAgent). */
export function reportMessage(line: ReportedLine, reason: ReportReason, room: string | null): { name: string; email: string; topic: string; body: string } {
  const when = new Date(line.at).toISOString().replace("T", " ").slice(0, 16);
  return {
    name: `Report: ${line.name}`,
    // Nobody to reply to: the inbox hides Reply for an empty address.
    email: "",
    topic: `${REPORT_TOPIC} · ${REPORT_REASONS[reason]}`,
    body: [
      `A visitor reported this line in the Museum Room's chat (${REPORT_REASONS[reason].toLowerCase()}):`,
      "",
      `“${line.text}”`,
      "",
      `Said by: ${line.name}`,
      `When: ${when} UTC`,
      room ? `Where: ${room}` : null,
      `${VISITOR_LINE}${line.id}`,
      reportLineTag(line.mid),
      "",
      "The line carried the live server's signature, so it was really said under that name. Remove this visitor below (30 minutes out, their lines gone from everyone's chat), or turn the chat off in Admin → Multiplayer.",
    ]
      .filter((part) => part !== null)
      .join("\n"),
  };
}

/** The reported visitor's connection id, when `topic` and `body` are a report's. */
export function reportedVisitor(topic: string | null, body: string): string | null {
  if (!topic?.startsWith(REPORT_TOPIC)) return null;
  const line = body.split("\n").find((part) => part.startsWith(VISITOR_LINE));
  const id = line?.slice(VISITOR_LINE.length).trim() ?? "";
  return VISITOR_ID.test(id) ? id : null;
}
