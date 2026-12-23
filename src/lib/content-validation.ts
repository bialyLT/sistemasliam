import type { Novedad } from "@/features/novedades/types";
import type { Project } from "@/features/projects/types";

/**
 * Las Server Actions reciben lo que mande el navegador: los tipos de
 * TypeScript no existen en ese momento, así que se comprueba todo acá.
 */
type Result<T> = { value: T; error?: undefined } | { value?: undefined; error: string };

const MAX_TITLE = 300;
const MAX_TEXT = 20_000;
const MAX_URL = 2_000;
const MAX_LIST = 100;

class InvalidContent extends Error {}

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new InvalidContent("Los datos enviados no son válidos.");
  }
  return input as Record<string, unknown>;
}

function text(value: unknown, label: string, max: number): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new InvalidContent(`${label}: el valor no es válido.`);
  }
  if (value.length > max) {
    throw new InvalidContent(`${label}: no puede superar ${max} caracteres.`);
  }
  return value;
}

function textList(value: unknown, label: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_LIST) {
    throw new InvalidContent(`${label}: la lista no es válida.`);
  }
  return value.map((item) => text(item, label, MAX_TITLE * 4));
}

/** Acepta vacío, una ruta del propio sitio o una dirección http(s). */
export function isSafeUrl(value: string): boolean {
  if (value === "") return true;
  if (/[\u0000-\u0020\\]/.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  if (!/^https?:\/\//i.test(value)) return false;
  return URL.canParse(value);
}

function url(value: unknown, label: string): string {
  const candidate = text(value, label, MAX_URL).trim();
  if (!isSafeUrl(candidate)) {
    throw new InvalidContent(`${label}: tiene que empezar con https:// o con /.`);
  }
  return candidate;
}

function parse<T>(read: () => T): Result<T> {
  try {
    return { value: read() };
  } catch (error) {
    if (error instanceof InvalidContent) return { error: error.message };
    throw error;
  }
}

export function parseProject(input: unknown): Result<Project> {
  return parse(() => {
    const data = asRecord(input);
    const year = data.year;
    if (typeof year !== "number" || !Number.isInteger(year) || year < 1900 || year > 3000) {
      throw new InvalidContent("Año: ingresá un año válido.");
    }
    return {
      slug: text(data.slug, "Slug", MAX_TITLE),
      title: text(data.title, "Título", MAX_TITLE),
      description: text(data.description, "Descripción", MAX_TEXT),
      video: url(data.video, "Video"),
      year,
      tags: textList(data.tags, "Etiquetas"),
      href: url(data.href, "Link"),
      seoTitle: text(data.seoTitle, "Título SEO", MAX_TITLE) || undefined,
      highlights: textList(data.highlights, "Highlights"),
    };
  });
}

export function parseNovedad(input: unknown): Result<Novedad> {
  return parse(() => {
    const data = asRecord(input);
    return {
      id: text(data.id, "Id", MAX_TITLE),
      title: text(data.title, "Título", MAX_TITLE),
      excerpt: text(data.excerpt, "Resumen", MAX_TEXT),
      category: text(data.category, "Categoría", MAX_TITLE) as Novedad["category"],
      source: text(data.source, "Medio", MAX_TITLE) || undefined,
      date: text(data.date, "Fecha", 100),
      href: url(data.href, "Link"),
      imageUrl: url(data.imageUrl, "Imagen") || undefined,
    };
  });
}
