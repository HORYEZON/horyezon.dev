/**
 * lib/contact.ts — the contact form's rules, shared by the form and the API.
 *
 * The browser validates with the same schema before sending, so most mistakes
 * are caught without a round trip; the server validates again because a
 * request can come from anywhere.
 *
 * Spam protection without a CAPTCHA (keeps the page fast, and Lighthouse clean):
 *   - `website` is a honeypot: hidden from people, filled in by bots;
 *   - `startedAt` is when the form appeared: a real person needs a few seconds;
 *   - the API also rate-limits per (hashed) IP.
 */
import { z } from "zod";

export const BUDGET_OPTIONS = [
  "Not sure yet",
  "Under ₱100k",
  "₱100k – ₱500k",
  "₱500k – ₱1M",
  "Over ₱1M",
] as const;

export const TOPIC_OPTIONS = [
  "A new product",
  "AI features",
  "3D / immersive web",
  "DevOps & reliability",
  "A role or hiring",
  "Something else",
] as const;

/** A real person takes at least this long to fill the form in. */
export const MIN_FILL_MS = 3_000;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please write your name.").max(100),
  email: z.string().trim().email("That email doesn't look right.").max(200),
  company: z.string().trim().max(120).optional().default(""),
  topic: z.enum(TOPIC_OPTIONS).optional(),
  budget: z.enum(BUDGET_OPTIONS).optional(),
  message: z
    .string()
    .trim()
    .min(20, "A few more words, please (at least 20 characters).")
    .max(5000, "That's a little long; 5,000 characters at most."),
  /**
   * Honeypot: people leave it empty. Any value is ACCEPTED here on purpose:
   * the API then answers a filled one with a quiet "ok", so a bot never
   * learns there's a trap (rejecting it with a field error would tell it).
   */
  website: z.string().max(500).optional().default(""),
  /** Date.now() when the form was shown. */
  startedAt: z.number().int().positive(),
});

export type ContactInput = z.input<typeof contactSchema>;
export type ContactMessage = z.output<typeof contactSchema>;
