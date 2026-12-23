"use client";

import { useState } from "react";
import { EditorDrawer } from "@/features/admin/components/dialogs";
import { TextField } from "@/features/admin/components/fields";
import { MediaField } from "@/features/admin/components/MediaField";
import { chipButton } from "@/features/admin/components/styles";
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
import { saveNovedad } from "@/features/novedades/actions/novedadActions";
import type { Novedad, NovedadCategory } from "@/features/novedades/types";
import { slugify } from "@/lib/utils";

type NovedadEditorProps = {
  novedad: Novedad | null;
  novedades: Novedad[];
  categorias: string[];
  onClose: () => void;
  onSaved: (id: string) => void;
};

function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toForm(novedad: Novedad | null) {
  return {
    title: novedad?.title ?? "",
    excerpt: novedad?.excerpt ?? "",
    category: String(novedad?.category ?? "Comunicado"),
    date: novedad?.date ?? today(),
    source: novedad?.source ?? "",
    href: linkToInput(novedad?.href ?? ""),
  };
}

type Form = ReturnType<typeof toForm>;
type Errors = Partial<Record<keyof Form, string>>;

export function NovedadEditor({
  novedad,
  novedades,
  categorias,
  onClose,
  onSaved,
}: NovedadEditorProps) {
  const [initial] = useState(() => toForm(novedad));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const image = useMedia("image", novedad?.imageUrl ?? "");
  const id = novedad?.id ?? slugify(form.title);
  const dirty = image.changed || JSON.stringify(form) !== JSON.stringify(initial);
  // Hay fechas viejas escritas como "marzo 2024", que un campo de fecha borraría.
  const usesCalendar = initial.date === "" || /^\d{4}-\d{2}-\d{2}$/.test(initial.date);

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  function validate(): Errors {
    const found: Errors = {};
    if (!form.title.trim()) found.title = "Escribí un título.";
    else if (!id) found.title = "El título necesita al menos una letra o un número.";
    else if (!novedad && novedades.some((item) => item.id === id)) {
      found.title = "Ya hay una novedad con ese título. Usá otro o editá la que existe.";
    }
    if (!form.excerpt.trim()) found.excerpt = "Escribí el texto de la novedad.";
    if (!form.category.trim()) found.category = "Elegí o escribí una categoría.";
    if (!form.date.trim()) found.date = "Elegí la fecha.";
    found.href = linkError(form.href);
    return found;
  }

  async function submit() {
    const found = validate();
    setErrors(found);
    setError(null);
    const invalid = (Object.keys(initial) as (keyof Form)[]).filter((key) => found[key]);
    if (invalid.length > 0) {
      focusFirstError("novedad", invalid);
      return;
    }

    setSaving(true);
    try {
      const imageUrl = await image.commit();
      if (imageUrl === null) {
        setError("No se pudo subir la imagen, así que todavía no se guardó nada.");
        return;
      }
      const result = await saveNovedad(
        {
          id,
          title: form.title.trim(),
          excerpt: form.excerpt.trim(),
          category: form.category.trim() as NovedadCategory,
          date: form.date.trim(),
          source: form.source.trim() || undefined,
          href: inputToLink(form.href),
          imageUrl: imageUrl || undefined,
        },
        { create: !novedad },
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      if (novedad && (novedad.imageUrl ?? "") !== imageUrl) {
        await removeStoredMedia("image", novedad.imageUrl);
      }
      onSaved(id);
    } catch {
      setError(CONNECTION_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditorDrawer
      title={novedad ? "Editar novedad" : "Nueva novedad"}
      subtitle={novedad?.title}
      submitLabel={novedad ? "Guardar cambios" : "Publicar novedad"}
      dirty={dirty}
      saving={saving}
      error={error}
      initialFocusId={novedad ? undefined : "novedad-title"}
      onClose={onClose}
      onSubmit={submit}
    >
      <TextField
        id="novedad-title"
        label="Título"
        value={form.title}
        error={errors.title}
        hint="Se ve al abrir la novedad, no en la tarjeta del inicio."
        onChange={(value) => update("title", value)}
      />
      <TextField
        id="novedad-excerpt"
        label="Texto"
        rows={5}
        value={form.excerpt}
        error={errors.excerpt}
        hint="En el inicio se ven las primeras líneas; el resto, al tocar «más»."
        onChange={(value) => update("excerpt", value)}
      />
      <MediaField
        label="Imagen"
        hint="Es opcional."
        media={image}
        disabled={saving}
      />
      <div className="flex flex-col gap-2">
        <TextField
          id="novedad-category"
          label="Categoría"
          value={form.category}
          error={errors.category}
          hint={categorias.length > 0 ? "Elegí una o escribí otra." : undefined}
          onChange={(value) => update("category", value)}
        />
        {categorias.length > 0 ? (
          <div role="group" aria-label="Categorías ya usadas" className="flex flex-wrap gap-1.5">
            {categorias.map((categoria) => (
              <button
                key={categoria}
                type="button"
                aria-pressed={form.category === categoria}
                onClick={() => update("category", categoria)}
                className={chipButton}
              >
                {categoria}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField
          id="novedad-date"
          label="Fecha"
          type={usesCalendar ? "date" : "text"}
          value={form.date}
          error={errors.date}
          onChange={(value) => update("date", value)}
        />
        <TextField
          id="novedad-source"
          label="Medio"
          optional
          placeholder="Revista, diario, institución…"
          value={form.source}
          onChange={(value) => update("source", value)}
        />
      </div>
      <TextField
        id="novedad-href"
        label="Link a la publicación"
        optional
        inputMode="url"
        placeholder="https://"
        value={form.href}
        error={errors.href}
        hint="Agrega el botón «Leer más» a la tarjeta."
        onChange={(value) => update("href", value)}
        onBlur={() => update("href", completeLink(form.href))}
      />
    </EditorDrawer>
  );
}
