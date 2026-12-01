/**
 * /admin/hero — the home page's first screen: your name, title and pitch
 * (also at the top of About), and how the name moves. See
 * components/admin/HeroForm.tsx.
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { HeroForm } from "@/components/admin/HeroForm";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Hero" };

export default async function HeroPage() {
  const { settings, source } = await readSettings();
  const { name, title, pitch } = settings.person;
  return (
    <>
      <AdminPageHeader
        title="Hero"
        description="The first thing on the home page: your name, the title under it and your pitch (About shows them too), and how your name moves."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <HeroForm initialText={{ name, title, pitch }} initialHero={settings.hero} readOnly={source === "built-in"} />
    </>
  );
}
