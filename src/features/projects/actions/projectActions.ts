"use server";

import { revalidatePath } from "next/cache";
import { parseProject } from "@/lib/content-validation";
import { getPoolOrNull } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { isAdminSession } from "@/features/admin/services/guard";
import type { Project } from "@/features/projects/types";

export type ProjectMutationResult = {
  error?: string;
};

const INSERT = `
INSERT INTO projects (slug, title, description, video, year, tags, href, seo_title, highlights)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
`;

// Un alta nunca pisa lo que ya existe.
const CREATE = `${INSERT}ON CONFLICT (slug) DO NOTHING`;

const UPSERT = `${INSERT}ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  video = EXCLUDED.video,
  year = EXCLUDED.year,
  tags = EXCLUDED.tags,
  href = EXCLUDED.href,
  seo_title = EXCLUDED.seo_title,
  highlights = EXCLUDED.highlights
`;

export async function saveProject(
  input: Project,
  options: { create?: boolean } = {},
): Promise<ProjectMutationResult> {
  if (!(await isAdminSession())) {
    return { error: "Sesión expirada. Volvé a ingresar." };
  }
  const pool = await getPoolOrNull();
  if (!pool) {
    return {
      error:
        "Base de datos no disponible. Configurá DATABASE_URL en .env.local.",
    };
  }

  const parsed = parseProject(input);
  if (parsed.error !== undefined) return { error: parsed.error };
  const project = parsed.value;

  const slug = slugify(project.slug) || slugify(project.title);
  if (!slug) {
    return { error: "El proyecto necesita un título o un slug." };
  }

  try {
    const result = await pool.query(options.create ? CREATE : UPSERT, [
      slug,
      project.title,
      project.description,
      project.video,
      project.year,
      project.tags,
      project.href,
      project.seoTitle ?? null,
      project.highlights,
    ]);
    if (result.rowCount === 0) {
      return { error: "Ya hay un proyecto con ese título. Usá otro título." };
    }
    revalidatePath("/");
    revalidatePath("/projects");
    return {};
  } catch (error) {
    console.error("[projects] saveProject failed:", error);
    return { error: "No se pudo guardar el proyecto." };
  }
}

export async function deleteProject(
  slug: string,
): Promise<ProjectMutationResult> {
  if (!(await isAdminSession())) {
    return { error: "Sesión expirada. Volvé a ingresar." };
  }
  const pool = await getPoolOrNull();
  if (!pool) {
    return {
      error:
        "Base de datos no disponible. Configurá DATABASE_URL en .env.local.",
    };
  }

  try {
    await pool.query("DELETE FROM projects WHERE slug = $1", [slug]);
    revalidatePath("/");
    revalidatePath("/projects");
    return {};
  } catch (error) {
    console.error("[projects] deleteProject failed:", error);
    return { error: "No se pudo eliminar el proyecto." };
  }
}