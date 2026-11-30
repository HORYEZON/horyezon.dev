/**
 * app/admin/(auth)/login/LoginForm.tsx — email + password, posted to the
 * loginAction server action. useActionState shows its error message.
 *
 * The email is a controlled field on purpose: React 19 resets a form's
 * uncontrolled fields after every action, so a wrong password would
 * otherwise wipe the email too. The password is cleared, as it should be.
 */
"use client";

import { LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { loginAction } from "../../actions";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [error, action, pending] = useActionState(loginAction, null);
  const [email, setEmail] = useState("");

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="admin-input"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="admin-input" />
      </div>
      {error ? (
        <p role="alert" className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-fg">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        <LogIn size={15} /> {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
