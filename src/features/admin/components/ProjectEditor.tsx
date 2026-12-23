"use client";

import { useState } from "react";
import { EditorDrawer } from "@/features/admin/components/dialogs";
import { ListField, TagField, TextField } from "@/features/admin/components/fields";
import { MediaField } from "@/features/admin/components/MediaField";
import { useMedia } from "@/features/admin/hooks/useMedia";
import {
  completeLink,
  CONNECTION_ERROR,
  focusFirstError,
  inputToLink,
  linkError,
  linkToInput,
} from "@/features/admin/services/forms";
import { removeStoredMedia } from "@/features/admin/services/media";
import { saveProject } from "@/features/projects/actions/projectActions";
import type { Project } from "@/features/projects/types";
import { slugify } from "@/lib/utils";

type ProjectEditorProps = {
  project: Project | null;
  projects: Project[];
  onClose: () => void;
  onSaved: (slug: string) => void;
};

function toForm(project: Project | null) {
  return {
    title: project?.title ?? "",
    description: project?.description ?? "",
    year: String(project?.year ?? new Date().getFullYear()),
    href: linkToInput(project?.href ?? ""),
    tags: project?.tags ?? [],
    highlights: project?.highlights ?? [],
    seoTitle: project?.seoTitle ?? "",
  };
}

type Form = ReturnType<typeof toForm>;
type Errors = Partial<Record<keyof Form, string>>;

export function ProjectEditor({ project, projects, onClose, onSaved }: ProjectEditorProps) {
  const [initial] = useState(() => toForm(project));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const video = useMedia("video", project?.video ?? "");
  const slug = project?.slug ?? slugify(form.title);
  const dirty = video.changed || JSON.stringify(form) !== JSON.stringify(initial);
  const knownTags = [...new Set(projects.flatMap((item) => item.tags))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  function validate(): Errors {
    const found: Errors = {};
    if (!form.title.trim()) found.title = "Escribí un título.";
    else if (!slug) found.title = "El título necesita al menos una letra o un número.";
    else if (!project && projects.some((item) => item.slug === slug)) {
      found.title = "Ya hay un proyecto con ese título. Usá otro o editá el que existe.";
    }
    if (!form.description.trim()) found.description = "Contá en una o dos frases de qué se trata.";
    if (!/^(19|20)\d{2}$/.test(form.year.trim())) found.year = "Escribí el año con cuatro números.";
    found.href = linkError(form.href);
    return found;
  }

  async function submit() {
    const found = validate();
    setErrors(found);
    setError(null);
    const invalid = (Object.keys(initial) as (keyof Form)[]).filter((key) => found[key]);
    if (invalid.length > 0) {
      focusFirstError("proyecto", invalid);
      return;
    }

    setSaving(true);
    try {
      const videoUrl = await video.commit();
      if (videoUrl === null) {
        setError("No se pudo subir el video, así que todavía no se guardó nada.");
        return;
      }
      const result = await saveProject(
        {
          slug,
          title: form.title.trim(),
          description: form.description.trim(),
          video: videoUrl,
          year: Number(form.year),
          tags: form.tags,
          href: inputToLink(form.href),
          seoTitle: form.seoTitle.trim() || undefined,
          highlights: form.highlights.map((item) => item.trim()).filter(Boolean),
        },
        { create: !project },
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      if (project && project.video !== videoUrl) {
        await removeStoredMedia("video", project.video);
      }
      onSaved(slug);
    } catch {
      setError(CONNECTION_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditorDrawer
      title={project ? "Editar proyecto" : "Nuevo proyecto"}
      subtitle={project?.title}
      submitLabel={project ? "Guardar cambios" : "Publicar proyecto"}
      dirty={dirty}
      saving={saving}
      error={error}
      initialFocusId={project ? undefined : "proyecto-title"}
      onClose={onClose}
      onSubmit={submit}
    >
      <TextField
        id="proyecto-title"
        label="Título"
        value={form.title}
        error={errors.title}
        onChange={(value) => update("title", value)}
      />
      <TextField
        id="proyecto-description"
        label="Descripción"
        rows={4}
        value={form.description}
        error={errors.description}
        hint="Se lee en la tarjeta del proyecto y en Google."
        onChange={(value) => update("description", value)}
      />
      <MediaField
        label="Video"
        hint="Mejor vertical, como una historia. Sin video, la tarjeta del inicio queda vacía."
        media={video}
        disabled={saving}
      />
      <TextField
        id="proyecto-href"
        label="Link del proyecto"
        optional
        inputMode="url"
        placeholder="https://"
        value={form.href}
        error={errors.href}
        hint="Si lo dejás vacío, el botón lleva a la página de detalle."
        onChange={(value) => update("href", value)}
        onBlur={() => update("href", completeLink(form.href))}
      />
      <div className="max-w-32">
        <TextField
          id="proyecto-year"
          label="Año"
          inputMode="numeric"
          value={form.year}
          error={errors.year}
          onChange={(value) => update("year", value)}
        />
      </div>
      <TagField
        id="proyecto-tags"
        label="Etiquetas"
        value={form.tags}
        suggestions={knownTags}
        onChange={(value) => update("tags", value)}
      />
      <ListField
        label="Puntos destacados"
        hint="Lo más importante del proyecto, uno por renglón."
        itemLabel="Punto"
        value={form.highlights}
        onChange={(value) => update("highlights", value)}
      />
      <TextField
        id="proyecto-seoTitle"
        label="Título para Google"
        optional
        value={form.seoTitle}
        hint="Si lo dejás vacío, se usa el título del proyecto."
        onChange={(value) => update("seoTitle", value)}
      />
    </EditorDrawer>
  );
}
