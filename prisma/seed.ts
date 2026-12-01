/**
 * prisma/seed.ts — loads the built-in content (content/*.ts) into the database.
 *
 *   yarn db:push   # create the tables (first time, or after a schema change)
 *   yarn db:seed   # then this
 *
 * Safe to run again. It only ADDS what's missing and never overwrites edits:
 *   - site settings: created if there's no row yet;
 *   - projects: added by slug when that slug doesn't exist;
 *   - ship log: every release in the products' timelines (content/releases.ts)
 *     whose version isn't in the log yet, in any form: imported, synced from
 *     a note, written by hand, or in the Trash. A release deleted for good
 *     comes back (run it again after `yarn releases:import` for new ones);
 *   - every other list: filled only while its table is empty.
 *
 * It writes to whatever DATABASE_URL points at. Once Neon is connected,
 * that's production.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { builtInExperience } from "../content/experience";
import { builtInProjects } from "../content/projects";
import { builtInServices } from "../content/services";
import { builtInReleases } from "../content/releases";
import { builtInSite } from "../content/site";
import { builtInSkills } from "../content/skills";
import { builtInGear } from "../content/gear";
import { builtInMarquee } from "../content/marquee";
import { builtInMerch } from "../content/merch";
import { builtInTestimonials } from "../content/testimonials";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL isn't set. Add Neon's pooled connection string to .env first.");
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

/** ISO string (or null) → Date (or null), for Prisma. */
const date = (value: string | null): Date | null => (value ? new Date(value) : null);

async function main() {
  const report: string[] = [];

  // Site settings: one row, created once.
  const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
  if (!settings) {
    await db.siteSettings.create({ data: { id: "site", data: builtInSite } });
    report.push("site settings: created");
  } else {
    report.push("site settings: already there (left as is)");
  }

  // Projects: matched by slug.
  let addedProjects = 0;
  for (const project of builtInProjects) {
    const exists = await db.project.findUnique({ where: { slug: project.slug } });
    if (exists) continue;
    await db.project.create({
      data: {
        ...project,
        startedAt: date(project.startedAt),
        endedAt: date(project.endedAt),
        metrics: project.metrics,
      },
    });
    addedProjects++;
  }
  report.push(`projects: ${addedProjects} added, ${builtInProjects.length - addedProjects} already there`);

  // Ship log: by product and version.
  const logged = await db.shipLogEntry.findMany({ select: { projectSlug: true, version: true, externalId: true } });
  const have = new Set(logged.flatMap((row) => [`${row.projectSlug}|${row.version}`, `${row.projectSlug}|${row.externalId}`]));
  const releases = builtInReleases().filter(
    (release) => !have.has(`${release.projectSlug}|${release.version}`) && !have.has(`${release.projectSlug}|${release.externalId}`)
  );
  if (releases.length > 0) {
    await db.shipLogEntry.createMany({
      data: releases.map((release) => ({ ...release, shippedAt: new Date(release.shippedAt) })),
      skipDuplicates: true,
    });
  }
  report.push(`ship log: ${releases.length} added, ${builtInReleases().length - releases.length} already there`);

  // Lists without a natural key: only while their table is empty.

  if ((await db.experience.count()) === 0) {
    await db.experience.createMany({
      data: builtInExperience.map((item) => ({
        ...item,
        startDate: date(item.startDate),
        endDate: date(item.endDate),
      })),
    });
    report.push(`experience: ${builtInExperience.length} added (placeholders are drafts)`);
  } else report.push("experience: not empty (left as is)");

  if ((await db.service.count()) === 0) {
    await db.service.createMany({ data: builtInServices });
    report.push(`services: ${builtInServices.length} added`);
  } else report.push("services: not empty (left as is)");

  if ((await db.skill.count()) === 0) {
    await db.skill.createMany({ data: builtInSkills });
    report.push(`skills: ${builtInSkills.length} added`);
  } else report.push("skills: not empty (left as is)");

  if ((await db.testimonial.count()) === 0 && builtInTestimonials.length > 0) {
    await db.testimonial.createMany({ data: builtInTestimonials });
    report.push(`testimonials: ${builtInTestimonials.length} added`);
  }

  if ((await db.marqueeItem.count()) === 0) {
    await db.marqueeItem.createMany({
      data: builtInMarquee.map((item) => ({ ...item, startsAt: date(item.startsAt), endsAt: date(item.endsAt) })),
    });
    report.push(`marquee: ${builtInMarquee.length} added (a draft example)`);
  } else report.push("marquee: not empty (left as is)");

  if ((await db.merchDesign.count()) === 0) {
    await db.merchDesign.createMany({ data: builtInMerch });
    report.push(`merch: ${builtInMerch.length} designs added`);
  } else report.push("merch: not empty (left as is)");

  if ((await db.gearItem.count()) === 0) {
    await db.gearItem.createMany({ data: builtInGear });
    report.push(`gear: ${builtInGear.length} added (the drafts wait for details)`);
  } else report.push("gear: not empty (left as is)");

  console.log(["Seed finished:", ...report.map((line) => `  - ${line}`)].join("\n"));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
