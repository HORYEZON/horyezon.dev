/**
 * lib/admin/client.ts — how the admin's browser code calls the admin API.
 *
 *   const { row } = await adminApi<{ row: Row }>("/api/admin/projects", { method: "POST", body: values });
 *
 * Throws AdminApiError with the server's message (and per-field errors for a
 * 400), so forms can show them where they belong.
 */
export class AdminApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string[] | undefined> = {}
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

export async function adminApi<T>(
  path: string,
  { method = "GET", body }: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown } = {}
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; fieldErrors?: Record<string, string[]> };
  if (!response.ok) {
    throw new AdminApiError(data.error ?? `Request failed (${response.status}).`, response.status, data.fieldErrors);
  }
  return data;
}
