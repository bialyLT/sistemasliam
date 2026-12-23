import { Pool } from "pg";

let pool: Pool | null | undefined;

function getPool(): Pool | null {
  if (pool === undefined) {
    let connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      pool = null;
    } else {
      const wantsSsl =
        process.env.DATABASE_SSL === "true" ||
        /[?&]sslmode=(require|prefer|verify-ca|verify-full)/i.test(
          connectionString,
        );

      const queryIndex = connectionString.indexOf("?");
      if (queryIndex !== -1) {
        const base = connectionString.slice(0, queryIndex);
        const params = connectionString
          .slice(queryIndex + 1)
          .split("&")
          .filter((param) => param && !/^sslmode=/i.test(param));
        connectionString =
          params.length > 0 ? `${base}?${params.join("&")}` : base;
      }

      const insecure = process.env.DATABASE_SSL_INSECURE === "true";
      const ssl = wantsSsl ? { rejectUnauthorized: !insecure } : undefined;
      pool = new Pool({ connectionString, ssl });
    }
  }
  return pool;
}

// Columnas que el código necesita. Si ya están, no se ejecuta ningún DDL.
const REQUIRED_COLUMNS = [
  "projects.slug",
  "projects.seo_title",
  "novedades.id",
  "novedades.image_url",
  "novedad_categorias.name",
  "login_attempts.key",
  "login_attempts.updated_at",
];

// Se envía como una sola consulta (una transacción). El candado evita que dos
// instancias creen las tablas al mismo tiempo.
const SCHEMA = `
SELECT pg_advisory_xact_lock(720261223);

CREATE TABLE IF NOT EXISTS projects (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  video TEXT NOT NULL,
  year INTEGER NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  href TEXT NOT NULL DEFAULT '/',
  seo_title TEXT,
  highlights TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS novedades (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  category TEXT NOT NULL,
  source TEXT,
  date TEXT NOT NULL,
  href TEXT NOT NULL DEFAULT '/',
  image_url TEXT
);

CREATE TABLE IF NOT EXISTS novedad_categorias (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE novedades ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS seo_title TEXT;
ALTER TABLE login_attempts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

INSERT INTO novedad_categorias (name)
SELECT DISTINCT category FROM novedades WHERE category IS NOT NULL
ON CONFLICT (name) DO NOTHING;
`;

export async function getPoolOrNull(): Promise<Pool | null> {
  return getPool();
}

async function hasCurrentSchema(client: Pool): Promise<boolean> {
  const result = await client.query<{ found: number }>(
    `SELECT count(*)::int AS found
     FROM unnest($1::text[]) AS required(name)
     JOIN pg_attribute a
       ON a.attrelid = to_regclass(split_part(required.name, '.', 1))
      AND a.attname = split_part(required.name, '.', 2)
      AND NOT a.attisdropped`,
    [REQUIRED_COLUMNS],
  );
  return result.rows[0].found === REQUIRED_COLUMNS.length;
}

async function prepareSchema(client: Pool): Promise<string | null> {
  try {
    if (!(await hasCurrentSchema(client))) await client.query(SCHEMA);
    return null;
  } catch (error) {
    const code =
      error instanceof Error
        ? (error as { code?: unknown }).code
        : undefined;
    const codeSuffix =
      typeof code === "string" || typeof code === "number"
        ? ` (code=${code})`
        : "";
    const detail =
      error instanceof Error
        ? `${error.name}: ${error.message}${codeSuffix}`
        : String(error);
    console.error("[db] ensureSchema failed:", detail, error);
    return detail;
  }
}

let schemaReady: Promise<string | null> | null = null;

/**
 * Prepara las tablas una sola vez por proceso y no en cada visita. Devuelve
 * null si están listas o el detalle del error; si falla, se reintenta después.
 */
export function ensureSchema(): Promise<string | null> {
  const client = getPool();
  if (!client) return Promise.resolve("pool=null (DATABASE_URL ausente)");
  schemaReady ??= prepareSchema(client).then((detail) => {
    if (detail) schemaReady = null;
    return detail;
  });
  return schemaReady;
}
