/**
 * components/seo/JsonLd.tsx — structured data for search engines.
 *
 * `<` is escaped so a value containing "</script>" can't close the tag early:
 * the data includes admin-written text.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
