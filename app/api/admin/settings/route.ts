/**
 * /api/admin/settings — the site settings document.
 *
 *   GET → { settings, source }   source: "database" | "built-in"
 *   PUT → save the whole document (strict validation: lib/content/site.ts)
 */
import { ZodError } from "zod";
import { readSettings, saveSettings } from "@/lib/admin/settings";
import { requireAdmin } from "@/lib/auth/require-admin";
import { BadRequestError, apiError } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    return Response.json(await readSettings());
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const body = await request.json().catch(() => {
      throw new BadRequestError("The request body must be JSON.");
    });
    try {
      return Response.json({ settings: await saveSettings(body) });
    } catch (error) {
      if (error instanceof ZodError) {
        // Paths like "person.email" so the form can point at the field.
        const fieldErrors: Record<string, string[]> = {};
        for (const issue of error.issues) (fieldErrors[issue.path.join(".")] ??= []).push(issue.message);
        throw new BadRequestError("Some settings need another look.", fieldErrors);
      }
      throw error;
    }
  } catch (error) {
    return apiError(error);
  }
}
