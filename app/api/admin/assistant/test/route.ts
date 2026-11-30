/**
 * POST /api/admin/assistant/test — asks the AI provider for a one-word reply.
 *
 * Body (optional): { model }. Defaults to the saved model, so the owner can
 * try a new one before saving it. Answers { ok, ms, provider?, reply?, error? }
 * with 200 either way: a failed test is a result to show, not an API error.
 */
import { z } from "zod";
import { readSettings } from "@/lib/admin/settings";
import { isAssistantConnected, testConnection } from "@/lib/assistant/provider";
import { requireAdmin } from "@/lib/auth/require-admin";
import { HttpError, apiError, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// The same rule as the saved model (lib/content/site.ts).
const testSchema = z.object({ model: z.string().trim().min(1).max(120).regex(/^[\w@./:-]+$/, "Not a model id.").optional() });

export async function POST(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    if (!isAssistantConnected()) throw new HttpError(503, "No AI key is set. Add AI_API_KEY (or GROQ_API_KEY) to the environment, then redeploy.");
    // An empty body is fine: test the saved model.
    const text = await request.clone().text();
    const body = text.trim() ? await readJson(request, testSchema) : {};
    const model = body.model ?? (await readSettings()).settings.assistant.model;
    return Response.json({ model, ...(await testConnection(model)) });
  } catch (error) {
    return apiError(error);
  }
}
