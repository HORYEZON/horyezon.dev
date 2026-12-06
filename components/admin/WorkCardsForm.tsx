/**
 * components/admin/WorkCardsForm.tsx — Admin → Work cards (v1.7): how each
 * product's card looks in "Products I've designed, built and run" (the home
 * page) and on /work.
 *
 * The owner, 12/05/26: upload a sample video per project, a minute at most,
 * and without one, the drawn ring art with its circle colours, project name
 * and version changeable, "at may preview para makita ano itsura sa
 * sitepage". So, per project (picked at the top):
 *
 *   Video   an MP4 or WebM up to a minute (checked here before it uploads;
 *           R2, like every upload), or a pasted address. kalamari.arts and
 *           ScriptOverNovel start with the recorded samples (public/videos/).
 *   Still   the picture behind it until it plays, and for visitors who ask
 *           for less motion.
 *   Ring art  shown when there's no video (and no cover screenshot): each of
 *           the three circles the project's colour or its own, and the big
 *           letters and the version on it.
 *
 * Beside it, the real card (ProjectCard) with what's on screen, and the
 * drawing on its own. Saved as the `work` section (PATCH /api/admin/settings
 * { work: { cards } }), every project's look at once.
 */
"use client";

import { Film, Loader2, RotateCcw, Save, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectCover, initials } from "@/components/projects/ProjectCover";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { Project } from "@/lib/content/types";
import { uploadFile, uploadImage } from "@/lib/storage/browser";
import { cn } from "@/lib/utils";
import { DEFAULT_WORK_CARD, SAMPLE_CARDS, VIDEO_MAX_BYTES, VIDEO_MAX_SECONDS, WORK_NAME_MAX, WORK_VERSION_MAX, defaultCardFor, type WorkCardStyle } from "@/lib/work";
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

export function WorkCardsForm({ projects, initial, readOnly, uploadsEnabled }: { projects: Project[]; initial: Record<string, WorkCardStyle>; readOnly: boolean; uploadsEnabled: boolean }) {
  const router = useRouter();
  const complete = (cards: Record<string, WorkCardStyle>) => Object.fromEntries(projects.map((p) => [p.slug, { ...DEFAULT_WORK_CARD, ...(cards[p.slug] ?? {}) }]));
  const [cards, setCards] = useState<Record<string, WorkCardStyle>>(() => complete(initial));
  const [saved, setSaved] = useState(cards);
  const [slug, setSlug] = useState(projects[0]?.slug ?? "");
  const [busy, setBusy] = useState<"video" | "poster" | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(cards) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const project = projects.find((p) => p.slug === slug);
  if (!project) return <p className="text-sm text-subtle">There are no published projects yet.</p>;
  const card = cards[slug];
  const set = (patch: Partial<WorkCardStyle>) => setCards((all) => ({ ...all, [slug]: { ...all[slug], ...patch } }));
  const setRing = (index: number, color: string | null) => set({ rings: card.rings.map((ring, i) => (i === index ? color : ring)) as WorkCardStyle["rings"] });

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
      await adminApi("/api/admin/settings", { method: "PATCH", body: { work: { cards } } });
      setSaved(cards);
      toast.success("Saved. The home page and /work show it now.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't save the work cards.");
    } finally {
      setSaving(false);
    }
  }

  const sample = SAMPLE_CARDS[slug];
  const usingSample = Boolean(sample && card.video === sample.video);
  const stay = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("a")) event.preventDefault();
  };

  return (
    <div className="pb-28">
      <div role="tablist" aria-label="Project" className="mb-6 flex flex-wrap gap-2">
        {projects.map((p) => (
          <button
            key={p.slug}
            type="button"
            role="tab"
            aria-selected={p.slug === slug}
            onClick={() => setSlug(p.slug)}
            className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors", p.slug === slug ? "border-accent/70 bg-accent/10 text-fg" : "text-muted hover:text-fg")}
          >
            <span className="size-2 rounded-full" style={{ background: p.accentColor }} aria-hidden="true" />
            {p.name.split(" — ")[0]}
            {cards[p.slug]?.video ? <Film size={12} aria-hidden="true" /> : null}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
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
                <input id="card-name" value={card.name ?? ""} maxLength={WORK_NAME_MAX} disabled={readOnly} placeholder={initials(project.name)} onChange={(e) => set({ name: e.target.value.trim() ? e.target.value : null })} className="admin-input" />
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

          <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => set(defaultCardFor(slug))}>
            <RotateCcw size={14} aria-hidden="true" /> Back to the default{sample ? " (the sample video)" : ""}
          </Button>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Preview">
          <div className={PANEL}>
            <p className="kicker">On the site</p>
            {/* The real card, with what's on screen; its links stay put here. */}
            <div onClickCapture={stay}>
              <ProjectCard project={project} card={card} />
            </div>
          </div>
          <div className={PANEL}>
            <p className="kicker">The ring art alone</p>
            <ProjectCover project={project} card={card} artOnly />
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          {dirty && !saving ? (
            <Button variant="ghost" className="ml-auto" onClick={() => setCards(saved)}>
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
