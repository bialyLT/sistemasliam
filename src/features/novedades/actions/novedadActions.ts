"use server";

import { revalidatePath } from "next/cache";
import { parseNovedad } from "@/lib/content-validation";
import { getPoolOrNull } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { isAdminSession } from "@/features/admin/services/guard";
import type { Novedad } from "@/features/novedades/types";

export type NovedadMutationResult = {
  error?: string;
};

const INSERT = `
INSERT INTO novedades (id, title, excerpt, category, source, date, href, image_url)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
`;

// Un alta nunca pisa lo que ya existe.
const CREATE = `${INSERT}ON CONFLICT (id) DO NOTHING`;

const UPSERT = `${INSERT}ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  excerpt = EXCLUDED.excerpt,
  category = EXCLUDED.category,
  source = EXCLUDED.source,
  date = EXCLUDED.date,
  href = EXCLUDED.href,
  image_url = EXCLUDED.image_url
`;

export async function saveNovedad(
  input: Novedad,
  options: { create?: boolean } = {},
): Promise<NovedadMutationResult> {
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

  const parsed = parseNovedad(input);
  if (parsed.error !== undefined) return { error: parsed.error };
  const novedad = parsed.value;

  const id = slugify(novedad.id) || slugify(novedad.title);
  if (!id) {
    return { error: "La novedad necesita un título o un id." };
  }

  try {
    const result = await pool.query(options.create ? CREATE : UPSERT, [
      id,
      novedad.title,
      novedad.excerpt,
      novedad.category,
      novedad.source ?? null,
      novedad.date,
      novedad.href,
      novedad.imageUrl ?? null,
    ]);
    if (result.rowCount === 0) {
      return { error: "Ya hay una novedad con ese título. Usá otro título." };
    }
    await pool.query(
      `INSERT INTO novedad_categorias (name) VALUES ($1)
       ON CONFLICT (name) DO NOTHING`,
      [novedad.category],
    );
    revalidatePath("/");
    return {};
  } catch (error) {
    console.error("[novedades] saveNovedad failed:", error);
    return { error: "No se pudo guardar la novedad." };
  }
}

export async function deleteNovedad(
  id: string,
): Promise<NovedadMutationResult> {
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
    await pool.query("DELETE FROM novedades WHERE id = $1", [id]);
    revalidatePath("/");
    return {};
  } catch (error) {
    console.error("[novedades] deleteNovedad failed:", error);
    return { error: "No se pudo eliminar la novedad." };
  }
}