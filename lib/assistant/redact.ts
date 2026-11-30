/**
 * lib/assistant/redact.ts — takes contact details and card-like numbers out
 * of a visitor's message before it reaches the AI provider or a transcript.
 *
 * Ported from KStudio (lib/chatbot/redact.ts). The assistant never needs
 * them: the contact form exists for that, and the Data Privacy Act (RA 10173)
 * asks us to keep no more than we need.
 *
 * Numbers are judged by how many digits they hold, so prices ("₱1,499"),
 * dates ("2026-10-06") and counts survive: 10–12 digits read as a phone
 * number (09171234567, +63 917 123 4567), 13 or more as a card or account number.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;
const NUMBER_RUN = /\+?\d[\d\s().-]{7,}\d/g;

export function redactPersonalDetails(text: string): string {
  return text.replace(EMAIL, "[email]").replace(NUMBER_RUN, (run) => {
    const digits = run.replace(/\D/g, "").length;
    if (digits >= 13) return "[number]";
    if (digits >= 10) return "[phone]";
    return run;
  });
}
