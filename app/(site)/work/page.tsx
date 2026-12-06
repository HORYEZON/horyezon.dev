/**
 * app/(site)/work/page.tsx — every published project, filterable by status.
 */
import type { Metadata } from "next";
import { ProjectFilter } from "@/components/projects/ProjectFilter";
import { PageHeader } from "@/components/ui/Section";
import { getProjects, getSiteSettings } from "@/lib/content";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Work",
  description: "Every product Horyezon has shipped or is building, each with a full case study and a link to the live site.",
  alternates: { canonical: "/work" },
};

export default async function WorkPage() {
  const [projects, settings] = await Promise.all([getProjects(), getSiteSettings()]);
  return (
    <>
      <PageHeader
        kicker="Work"
        title="Products, from idea to production"
        lede="Live platforms, a SaaS in the making, an engine and a plan. Each has a case study: what it does, how it's built, and what shipped when."
      />
      <div className="container-page py-12 sm:py-16">
        <ProjectFilter projects={projects} cards={settings.work.cards} />
      </div>
    </>
  );
}
