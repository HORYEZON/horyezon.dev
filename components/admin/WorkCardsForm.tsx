/**
 * components/admin/WorkCardsForm.tsx — Admin → Work cards (v1.7, v1.8): how
 * each product's card looks in "Products I've designed, built and run" (the
 * home page) and on /work, and (v1.8) which products have one.
 *
 * The owner, 12/05/26: upload a sample video per project, a minute at most,
 * and without one, the drawn ring art with its circle colours, project name
 * and version changeable, "at may preview para makita ano itsura sa
 * sitepage". 12/06/26: "+ Add project" here, with its description and its
 * own URL, and the same for the ones already there. So, per project (picked
 * at the top, or added with + Add project):
 *
 *   Card details  featured on the home page, shown on the site, the name, the
 *           description (tagline) and the website (the live URL), and the
 *           stage: the project's own fields, saved on the project (PATCH
 *           /api/admin/projects/<id>). The case study and the rest stay in
 *           Admin → Projects, linked.
 *   Video   an MP4 or WebM up to a minute (checked here before it uploads;
 *           R2, like every upload), or a pasted address. kalamari.arts and
 *           ScriptOverNovel start with the recorded samples (public/videos/).
 *   Still   the picture behind it until it plays, and for visitors who ask
 *           for less motion.
 *   Ring art  shown when there's no video (and no cover screenshot): each of
 *           the three circles the project's colour or its own, and the big
 *           letters and the version on it.
 *
 * + Add project creates the project (POST /api/admin/projects, the same
 * validation as Admin → Projects; published, featured unless switched off) so
 * its card shows right away. Beside it all, the real card (ProjectCard) with
 * what's on screen, and the drawing on its own. Save writes the changed
 * projects, then the looks (the `work` section of the site settings).
 */
"use client";

import { ArrowUpRight, Film, Loader2, Plus, RotateCcw, Save, Star, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectCover, initials } from "@/components/projects/ProjectCover";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import { emptyFormValues, writableValues } from "@/lib/admin/form-values";
import { getResource } from "@/lib/admin/resources";
import { PROJECT_STATUS_META } from "@/lib/content/labels";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/content/types";
import { uploadFile, uploadImage } from "@/lib/storage/browser";
import { cn, slugify } from "@/lib/utils";
import {
  DEFAULT_WORK_CARD,
  SAMPLE_CARDS,
  VIDEO_MAX_BYTES,
  VIDEO_MAX_SECONDS,
  WORK_NAME_MAX,
  WORK_VERSION_MAX,
  cardDetailsOf,
  defaultCardFor,
  type CardDetails,
  type CardProject,
  type WorkCardStyle,
} from "@/lib/work";
import { AdminSelect } from "./AdminSelect";
import { Switch } from "./FieldInput";
import { toast } from "./toast";

const PANEL = "space-y-5 rounded-2xl border bg-panel/40 p-5";
const LABEL = "mb-1.5 block text-sm font-medium";
const RING_NAMES = ["Outer circle", "Middle circle", "Inner circle (and the letters)"] as const;

/** A clip's length in seconds, read from the file itself before it uploads. */
function videoSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(video.duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That video can't be read: try an MP4 (H.264) or a WebM."));
    };
    video.src = url;
  });
}

function Segmented<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn("h-8 rounded-md px-3 text-sm transition-colors", value === option.value ? "bg-raised text-fg" : "text-muted hover:text-fg")}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** An address field with an upload button and Remove. */
function MediaField({
  id,
  label,
  value,
  placeholder,
  onChange,
  onFile,
  accept,
  busy,
  uploadsEnabled,
  disabled,
}: {
  id: string;
  label: string;
  value: string | null;
  placeholder: string;
  onChange: (value: string | null) => void;
  onFile: (file: File) => void;
  accept: string;
  busy: boolean;
  uploadsEnabled: boolean;
  disabled: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input id={id} value={value ?? ""} disabled={disabled} placeholder={placeholder} onChange={(e) => onChange(e.target.value.trim() ? e.target.value.trim() : null)} className="admin-input min-w-0 flex-1" />
        {uploadsEnabled ? (
          <Button size="sm" variant="secondary" disabled={disabled || busy} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />} {busy ? "Uploading…" : "Upload"}
          </Button>
        ) : null}
        {value ? (
          <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange(null)} aria-label={`Remove the ${label.toLowerCase()}`}>
            <X size={14} aria-hidden="true" /> Remove
          </Button>
        ) : null}
      </div>
      <input ref={fileRef} type="file" accept={accept} hidden onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onFile(file);
        e.target.value = "";
      }} />
    </div>
  );
}

const STATUS_OPTIONS = PROJECT_STATUSES.map((value) => ({ value, label: PROJECT_STATUS_META[value].label }));
const TAGLINE_MAX = 200;

/** What + Add project asks for; the rest of a project starts as Admin → Projects' new form does. */
type Draft = { name: string; slug: string; slugEdited: boolean; tagline: string; liveUrl: string; status: ProjectStatus; accentColor: string; featured: boolean };
const NEW_DRAFT: Draft = { name: "", slug: "", slugEdited: false, tagline: "", liveUrl: "", status: "BUILDING", accentColor: "#7AD6FA", featured: true };

/** The first problem an admin API error names, for a toast. */
function apiMessage(error: unknown, fallback: string): string {
  if (!(error instanceof AdminApiError)) return fallback;
  const field = Object.entries(error.fieldErrors).find(([, list]) => list?.length);
  return field ? `${error.message} ${field[0]}: ${field[1]![0]}` : error.message;
}

export function WorkCardsForm({ projects, initial, readOnly, uploadsEnabled }: { projects: CardProject[]; initial: Record<string, WorkCardStyle>; readOnly: boolean; uploadsEnabled: boolean }) {
  const router = useRouter();
  const lookOf = (cards: Record<string, WorkCardStyle>, slug: string) => ({ ...DEFAULT_WORK_CARD, ...(cards[slug] ?? {}) });
  const [cards, setCards] = useState<Record<string, WorkCardStyle>>(() => Object.fromEntries(projects.map((p) => [p.slug, lookOf(initial, p.slug)])));
  const [saved, setSaved] = useState(cards);
  const [details, setDetails] = useState<Record<string, CardDetails>>(() => Object.fromEntries(projects.map((p) => [p.id, cardDetailsOf(p)])));
  const [savedDetails, setSavedDetails] = useState(details);
  const [slug, setSlug] = useState(projects[0]?.slug ?? "");
  const [busy, setBusy] = useState<"video" | "poster" | null>(null);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [creating, setCreating] = useState(false);
  const cardsDirty = JSON.stringify(cards) !== JSON.stringify(saved);
  const changedIds = Object.keys(details).filter((id) => JSON.stringify(details[id]) !== JSON.stringify(savedDetails[id]));
  const dirty = cardsDirty || changedIds.length > 0;

  // A project added here (or elsewhere) arrives with the refreshed list: give it its place in the form.
  useEffect(() => {
    const fresh = projects.filter((p) => !(p.id in details));
    if (!fresh.length) return;
    const add = <T,>(make: (p: CardProject) => T) => (all: Record<string, T>, key: (p: CardProject) => string) => ({ ...all, ...Object.fromEntries(fresh.map((p) => [key(p), make(p)])) });
    setDetails((all) => add(cardDetailsOf)(all, (p) => p.id));
    setSavedDetails((all) => add(cardDetailsOf)(all, (p) => p.id));
    setCards((all) => add((p) => lookOf(initial, p.slug))(all, (p) => p.slug));
    setSaved((all) => add((p) => lookOf(initial, p.slug))(all, (p) => p.slug));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the list itself changes
  }, [projects]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const project = projects.find((p) => p.slug === slug) ?? projects[0];
  const card = project ? (cards[project.slug] ?? lookOf(initial, project.slug)) : DEFAULT_WORK_CARD;
  const facts = project ? (details[project.id] ?? cardDetailsOf(project)) : null;
  const set = (patch: Partial<WorkCardStyle>) => project && setCards((all) => ({ ...all, [project.slug]: { ...card, ...patch } }));
  const setRing = (index: number, color: string | null) => set({ rings: card.rings.map((ring, i) => (i === index ? color : ring)) as WorkCardStyle["rings"] });
  const setFacts = (patch: Partial<CardDetails>) => project && facts && setDetails((all) => ({ ...all, [project.id]: { ...facts, ...patch } }));

  async function uploadVideo(file: File) {
    if (!["video/mp4", "video/webm"].includes(file.type)) return toast.error("Use an MP4 or a WebM video.");
    if (file.size > VIDEO_MAX_BYTES) return toast.error(`That's ${(file.size / 1048576).toFixed(0)} MB: a card's video can be ${VIDEO_MAX_BYTES / 1048576} MB at most.`);
    setBusy("video");
    try {
      const seconds = await videoSeconds(file);
      if (seconds > VIDEO_MAX_SECONDS + 0.5) throw new Error(`That video is ${Math.round(seconds)} seconds: a card's video can be a minute at most.`);
      set({ video: await uploadFile(file, file.name, "projects") });
      toast.success("Video uploaded. Remember to save.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadPoster(file: File) {
    setBusy("poster");
    try {
      set({ poster: await uploadImage(file, { folder: "projects", maxSide: 1280, quality: 0.8 }) });
      toast.success("Still uploaded. Remember to save.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setSaving(true);
    try {
      // The projects' own facts first (each its own row), then the looks.
      for (const id of changedIds) {
        const next = details[id];
        await adminApi(`/api/admin/projects/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: { name: next.name, tagline: next.tagline, liveUrl: next.liveUrl ?? "", status: next.status, featured: next.featured, published: next.published },
        });
        setSavedDetails((all) => ({ ...all, [id]: next }));
      }
      if (cardsDirty) {
        await adminApi("/api/admin/settings", { method: "PATCH", body: { work: { cards } } });
        setSaved(cards);
      }
      toast.success("Saved. The home page and /work show it now.");
      router.refresh();
    } catch (error) {
      toast.error(apiMessage(error, "Couldn't save the work cards."));
    } finally {
      setSaving(false);
    }
  }

  async function create() {
    if (!draft) return;
    const name = draft.name.trim();
    const slugValue = (draft.slug || slugify(name)).trim();
    if (!name || !slugValue) return toast.error("Give the project a name.");
    const resource = getResource("projects");
    if (!resource) return;
    setCreating(true);
    try {
      const body = writableValues(resource, {
        ...emptyFormValues(resource),
        name,
        slug: slugValue,
        tagline: draft.tagline.trim(),
        liveUrl: draft.liveUrl.trim(),
        status: draft.status,
        accentColor: draft.accentColor.toUpperCase(),
        featured: draft.featured,
        published: true,
      });
      await adminApi("/api/admin/projects", { method: "POST", body });
      toast.success(`Added ${name}: its card is on ${draft.featured ? "the home page and " : ""}/work now. Give it a video or its ring art below.`);
      setDraft(null);
      setSlug(slugValue);
      router.refresh();
    } catch (error) {
      toast.error(apiMessage(error, "Couldn't add the project."));
    } finally {
      setCreating(false);
    }
  }

  const sample = project ? SAMPLE_CARDS[project.slug] : undefined;
  const usingSample = Boolean(sample && card.video === sample.video);
  const stay = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("a")) event.preventDefault();
  };

  return (
    <div className="pb-28">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Project" className="flex flex-wrap gap-2">
          {projects.map((p) => {
            const pFacts = details[p.id] ?? cardDetailsOf(p);
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={p.slug === project?.slug}
                onClick={() => setSlug(p.slug)}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors", p.slug === project?.slug ? "border-accent/70 bg-accent/10 text-fg" : "text-muted hover:text-fg", !pFacts.published && "opacity-60")}
              >
                <span className="size-2 rounded-full" style={{ background: p.accentColor }} aria-hidden="true" />
                {pFacts.name.split(" — ")[0] || p.slug}
                {pFacts.featured ? <Star size={11} aria-label="featured" /> : null}
                {cards[p.slug]?.video ? <Film size={12} aria-label="has a video" /> : null}
                {!pFacts.published ? <span className="font-mono text-[10px] uppercase">draft</span> : null}
              </button>
            );
          })}
        </div>
        <Button size="sm" variant="secondary" disabled={readOnly || draft !== null} onClick={() => setDraft(NEW_DRAFT)}>
          <Plus size={14} aria-hidden="true" /> Add project
        </Button>
      </div>

      {draft ? (
        <fieldset className={cn(PANEL, "mb-6 border-accent/40")}>
          <legend className="sr-only">Add a project</legend>
          <h2 className="kicker">Add a project</h2>
          <p className="text-xs text-subtle">It goes on the site straight away, with the ring art in its colour until you give it a video. Its case study and the rest can wait for Admin → Projects.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-name" className={LABEL}>
                Name <span className="text-down">*</span>
              </label>
              <input id="new-name" value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value, slug: draft.slugEdited ? draft.slug : slugify(e.target.value) })} className="admin-input" placeholder="Kalamari — House of Arts" />
            </div>
            <div>
              <label htmlFor="new-slug" className={LABEL}>
                Address
              </label>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs text-subtle">/work/</span>
                <input id="new-slug" value={draft.slug} maxLength={80} onChange={(e) => setDraft({ ...draft, slug: slugify(e.target.value), slugEdited: true })} className="admin-input font-mono" placeholder="my-project" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="new-tagline" className={LABEL}>
                Description
              </label>
              <textarea id="new-tagline" rows={2} value={draft.tagline} maxLength={TAGLINE_MAX} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} className="admin-input resize-y" placeholder="One line on the card: what it is, for whom." />
            </div>
            <div>
              <label htmlFor="new-url" className={LABEL}>
                Website
              </label>
              <input id="new-url" type="url" value={draft.liveUrl} onChange={(e) => setDraft({ ...draft, liveUrl: e.target.value })} className="admin-input" placeholder="https://…" />
              <p className="mt-1 text-xs text-subtle">The card&apos;s &quot;Live ↗&quot;. Empty while it isn&apos;t out.</p>
            </div>
            <div>
              <label htmlFor="new-status" className={LABEL}>
                Stage
              </label>
              <AdminSelect id="new-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as ProjectStatus })}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </AdminSelect>
            </div>
            <div>
              <p className={LABEL}>Colour</p>
              <span className="flex items-center gap-2">
                <input type="color" aria-label="New project's colour picker" value={draft.accentColor} onChange={(e) => setDraft({ ...draft, accentColor: e.target.value.toUpperCase() })} className="h-9 w-12 cursor-pointer rounded-md border bg-panel p-1" />
                <input aria-label="New project's colour" value={draft.accentColor} onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && setDraft({ ...draft, accentColor: e.target.value.toUpperCase() })} className="admin-input w-28 font-mono" />
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 self-end rounded-xl border p-3">
              <label htmlFor="new-featured" className="text-sm">
                Featured on the home page
              </label>
              <Switch id="new-featured" checked={draft.featured} onChange={(featured) => setDraft({ ...draft, featured })} label="Featured on the home page" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={creating || !draft.name.trim()} onClick={() => void create()}>
              <Plus size={14} aria-hidden="true" /> {creating ? "Adding…" : "Add it to the site"}
            </Button>
            <Button size="sm" variant="ghost" disabled={creating} onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </fieldset>
      ) : null}

      {!project || !facts ? (
        <p className="text-sm text-subtle">No projects yet: + Add project puts the first one on the site.</p>
      ) : (
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <fieldset className={PANEL}>
            <legend className="sr-only">Card details</legend>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="kicker">Card details</h2>
              <a href={`/admin/projects/${encodeURIComponent(project.id)}`} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
                Case study, stack, door and the rest in Admin → Projects <ArrowUpRight size={12} aria-hidden="true" />
              </a>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-4 rounded-xl border p-3">
                <label htmlFor="card-featured" className="text-sm">
                  Featured on the home page
                </label>
                <Switch id="card-featured" checked={facts.featured} disabled={readOnly} onChange={(featured) => setFacts({ featured })} label="Featured on the home page" />
              </div>
              <div className="flex items-center justify-between gap-4 rounded-xl border p-3">
                <label htmlFor="card-published" className="text-sm">
                  Shown on the site
                </label>
                <Switch id="card-published" checked={facts.published} disabled={readOnly} onChange={(published) => setFacts({ published })} label="Shown on the site" />
              </div>
            </div>
            <p className="text-xs text-subtle">The home page shows the featured ones (every one, when none is). Off &quot;Shown&quot; keeps it as a draft: no card, no case study.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="card-title" className={LABEL}>
                  Name
                </label>
                <input id="card-title" value={facts.name} maxLength={120} disabled={readOnly} onChange={(e) => setFacts({ name: e.target.value })} className="admin-input" />
              </div>
              <div>
                <label htmlFor="card-status" className={LABEL}>
                  Stage
                </label>
                <AdminSelect id="card-status" value={facts.status} disabled={readOnly} onChange={(e) => setFacts({ status: e.target.value as ProjectStatus })}>
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </AdminSelect>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="card-tagline" className={LABEL}>
                  Description
                </label>
                <textarea id="card-tagline" rows={2} value={facts.tagline} maxLength={TAGLINE_MAX} disabled={readOnly} onChange={(e) => setFacts({ tagline: e.target.value })} className="admin-input resize-y" />
                <p className="mt-1 text-xs text-subtle">
                  {facts.tagline.length}/{TAGLINE_MAX}: the line under the name on the card (and the Museum Room door&apos;s words, unless the door has its own).
                </p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="card-url" className={LABEL}>
                  Website
                </label>
                <input id="card-url" type="url" value={facts.liveUrl ?? ""} disabled={readOnly} onChange={(e) => setFacts({ liveUrl: e.target.value.trim() ? e.target.value.trim() : null })} className="admin-input" placeholder="https://…" />
                <p className="mt-1 text-xs text-subtle">The card&apos;s &quot;Live ↗&quot;, the status checks and the Museum Room door go here. Empty while it isn&apos;t out.</p>
              </div>
            </div>
          </fieldset>

          <fieldset className={PANEL}>
            <legend className="sr-only">Video</legend>
            <h2 className="kicker">Video</h2>
            <p className="text-xs text-subtle">
              Muted and looping, it plays while the card is on screen (with a pause button), and loads only when the card comes near. MP4 or WebM, a minute at most. Without one, the ring art below shows.
              {usingSample ? " This one is the recorded sample: a walk through the live site." : ""}
            </p>
            <MediaField
              id="card-video"
              label="Video"
              value={card.video}
              placeholder="None: the ring art shows"
              onChange={(video) => set({ video })}
              onFile={(file) => void uploadVideo(file)}
              accept="video/mp4,video/webm"
              busy={busy === "video"}
              uploadsEnabled={uploadsEnabled}
              disabled={readOnly}
            />
            <MediaField
              id="card-poster"
              label="Still"
              value={card.poster}
              placeholder="None: the cover screenshot, or nothing until it plays"
              onChange={(poster) => set({ poster })}
              onFile={(file) => void uploadPoster(file)}
              accept="image/jpeg,image/png,image/webp"
              busy={busy === "poster"}
              uploadsEnabled={uploadsEnabled}
              disabled={readOnly}
            />
            {!uploadsEnabled ? <p className="text-xs text-subtle">Uploads switch on with Cloudflare R2 (Admin → System); until then, paste an address.</p> : null}
          </fieldset>

          <fieldset className={PANEL}>
            <legend className="sr-only">Ring art</legend>
            <h2 className="kicker">Ring art</h2>
            <p className="text-xs text-subtle">The drawing a card shows when it has no video and no cover screenshot (and the case study&apos;s header, which never plays).</p>
            {RING_NAMES.map((name, index) => (
              <div key={name}>
                <p className={LABEL}>{name}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Segmented
                    label={name}
                    value={card.rings[index] === null ? "project" : "own"}
                    disabled={readOnly}
                    onChange={(choice) => setRing(index, choice === "own" ? project.accentColor.toUpperCase() : null)}
                    options={[{ value: "project", label: "The project's" }, { value: "own", label: "Its own" }]}
                  />
                  {card.rings[index] !== null ? (
                    <span className="flex items-center gap-2">
                      <input type="color" aria-label={`${name} colour picker`} value={card.rings[index]!} disabled={readOnly} onChange={(e) => setRing(index, e.target.value.toUpperCase())} className="h-9 w-12 cursor-pointer rounded-md border bg-panel p-1" />
                      <input aria-label={`${name} colour`} value={card.rings[index]!} disabled={readOnly} onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && setRing(index, e.target.value.toUpperCase())} className="admin-input w-28 font-mono" />
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="card-name" className={LABEL}>
                  Big letters
                </label>
                <input id="card-name" value={card.name ?? ""} maxLength={WORK_NAME_MAX} disabled={readOnly} placeholder={initials(facts.name || project.name)} onChange={(e) => set({ name: e.target.value.trim() ? e.target.value : null })} className="admin-input" />
                <p className="mt-1 text-xs text-subtle">Empty: the project&apos;s initials. Up to {WORK_NAME_MAX}.</p>
              </div>
              <div>
                <label htmlFor="card-version" className={LABEL}>
                  Version
                </label>
                <input id="card-version" value={card.version ?? ""} maxLength={WORK_VERSION_MAX} disabled={readOnly} placeholder={project.version ?? "v1.0"} onChange={(e) => set({ version: e.target.value.trim() ? e.target.value : null })} className="admin-input" />
                <p className="mt-1 text-xs text-subtle">Empty: its newest release ({project.version ?? "none yet"}).</p>
              </div>
            </div>
          </fieldset>

          <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => set(defaultCardFor(project.slug))}>
            <RotateCcw size={14} aria-hidden="true" /> Back to the default look{sample ? " (the sample video)" : ""}
          </Button>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Preview">
          <div className={PANEL}>
            <p className="kicker">On the site</p>
            {/* The real card, with what's on screen; its links stay put here. */}
            <div onClickCapture={stay} className={cn(!facts.published && "opacity-50")}>
              <ProjectCard project={{ ...project, ...facts }} card={card} />
            </div>
            {!facts.published ? <p className="text-xs text-warn">A draft: it isn&apos;t on the site.</p> : null}
          </div>
          <div className={PANEL}>
            <p className="kicker">The ring art alone</p>
            <ProjectCover project={{ ...project, name: facts.name || project.name }} card={card} artOnly />
          </div>
        </aside>
      </div>
      )}

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          {dirty && !saving ? (
            <Button
              variant="ghost"
              className="ml-auto"
              onClick={() => {
                setCards(saved);
                setDetails(savedDetails);
              }}
            >
              Discard
            </Button>
          ) : null}
          <a href="/#work" target="_blank" rel="noopener" className={cn("inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-fg", !(dirty && !saving) && "ml-auto")}>
            Open the home page
          </a>
          <Button disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
