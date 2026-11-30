/**
 * scripts/admin-password.ts — makes the admin password hash.
 *
 *   yarn admin:password
 *
 * Asks for the password twice (nothing is shown as you type), then prints the
 * lines to put in .env and in Vercel → Settings → Environment Variables. The
 * password itself is never stored anywhere; only its hash is.
 */
import { randomBytes } from "node:crypto";
import { hashPassword } from "../lib/auth/password";

/** Reads a line from the terminal without echoing it. */
function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (char: string) => {
      if (char === "\r" || char === "\n") {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (char === "\u0003") {
        process.exit(130); // Ctrl+C
      } else if (char === "\u007f") {
        value = value.slice(0, -1); // Backspace
      } else {
        value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const password = await ask("New admin password (12+ characters): ");
  const again = await ask("Type it again: ");
  if (password !== again) {
    console.error("The two didn't match. Nothing was changed.");
    process.exit(1);
  }
  const hash = await hashPassword(password);
  console.log(
    [
      "",
      "Add these to .env (and to Vercel → Settings → Environment Variables):",
      "",
      `ADMIN_PASSWORD_HASH="${hash}"`,
      `ADMIN_EMAIL="you@example.com"   # the email you'll sign in with`,
      "",
      "And, if you don't have one yet, a secret for the session cookie:",
      "",
      `AUTH_SECRET="${randomBytes(32).toString("base64url")}"`,
      "",
      "Restart `yarn dev` (or redeploy) for the change to take effect.",
    ].join("\n")
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
