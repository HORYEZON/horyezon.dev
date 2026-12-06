/**
 * /admin/api-docs — interactive API reference (Swagger UI over /api/openapi.json).
 *
 * Pattern ported from kalamari.arts: swagger-ui-react only runs in the
 * browser, so it's loaded with ssr: false. Its stylesheet is re-coloured for
 * the dark theme below (it ships light-only).
 *
 * Reached from the sidebar (Site → API docs) and, since v1.4.1, from a card
 * on Admin → Settings, as in kalamari.arts. lib/openapi.test.ts keeps the
 * document complete: a route that isn't in it fails the tests.
 */
"use client";

import dynamic from "next/dynamic";
import "swagger-ui-react/swagger-ui.css";

const SwaggerUI = dynamic(() => import("swagger-ui-react"), {
  ssr: false,
  loading: () => <p className="py-24 text-center text-sm text-subtle">Loading the API docs…</p>,
});

export default function ApiDocsPage() {
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">API docs</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Every route, generated from the same definitions the admin runs on. Admin routes take your session cookie (you&apos;re signed in, so
          “Try it out” just works) or an <code className="rounded bg-raised px-1 font-mono text-xs">x-api-key</code> header for scripts and CI.
        </p>
      </div>
      <div className="swagger-shell overflow-hidden rounded-2xl border bg-white">
        <SwaggerUI url="/api/openapi.json" displayRequestDuration persistAuthorization defaultModelsExpandDepth={-1} docExpansion="list" filter />
      </div>
      <style>{`
        .swagger-shell .swagger-ui .topbar { display: none; }
        .swagger-shell .swagger-ui, .swagger-shell .swagger-ui * { font-family: inherit; }
        .swagger-shell .swagger-ui .info { margin: 1.5rem 0 0.5rem; }
        .swagger-shell .swagger-ui .wrapper { padding: 0 1.25rem; }
        .swagger-shell .swagger-ui .opblock-summary-path > svg { display: none !important; }
        /* Dark theme: the panel is light (Swagger's own colours stay readable), framed by the admin. */
        html.dark .swagger-shell { background: #fafafb; }
      `}</style>
    </>
  );
}
