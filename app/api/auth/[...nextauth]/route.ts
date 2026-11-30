/**
 * /api/auth/* — NextAuth's own endpoints (session, CSRF token, sign-in
 * callback, sign-out). Handled entirely by auth.ts.
 */
import { handlers } from "@/auth";

export const { GET, POST } = handlers;
