import type { Pool } from "pg";

export const LOCK_MINUTES = 15;

export type LoginBucket = { key: string; max: number };

type MemoryRecord = { count: number; lockedUntil: number; updatedAt: number };
const memory = new Map<string, MemoryRecord>();

/**
 * Reserva un intento ANTES de comprobar la contraseña, en una sola sentencia.
 *
 * Postgres serializa las escrituras sobre la misma fila, así que los pedidos
 * simultáneos no pueden leer todos el mismo contador y saltear el límite.
 * Mientras dura el bloqueo no se modifica nada: insistir no lo prolonga.
 */
const RESERVE = `
INSERT INTO login_attempts AS a (key, count, locked_until, updated_at)
VALUES ($1, 1, NULL, now())
ON CONFLICT (key) DO UPDATE SET
  count = CASE
    WHEN a.locked_until > now() THEN $2::int + 1
    WHEN a.locked_until IS NOT NULL
      OR a.updated_at < now() - make_interval(mins => $3::int) THEN 1
    ELSE a.count + 1
  END,
  locked_until = CASE
    WHEN a.locked_until > now() THEN a.locked_until
    WHEN a.locked_until IS NOT NULL
      OR a.updated_at < now() - make_interval(mins => $3::int) THEN NULL
    WHEN a.count + 1 >= $2::int THEN now() + make_interval(mins => $3::int)
    ELSE NULL
  END,
  updated_at = CASE WHEN a.locked_until > now() THEN a.updated_at ELSE now() END
RETURNING count
`;

/** true si el intento está permitido; false si la clave está bloqueada. */
export async function reserveAttempt(
  pool: Pool,
  { key, max }: LoginBucket,
): Promise<boolean> {
  const result = await pool.query<{ count: number }>(RESERVE, [
    key,
    max,
    LOCK_MINUTES,
  ]);
  return result.rows[0].count <= max;
}

export async function clearAttempts(pool: Pool, keys: string[]): Promise<void> {
  await pool.query("DELETE FROM login_attempts WHERE key = ANY($1::text[])", [
    keys,
  ]);
}

export async function purgeOldAttempts(pool: Pool): Promise<void> {
  await pool.query(
    "DELETE FROM login_attempts WHERE GREATEST(updated_at, COALESCE(locked_until, updated_at)) < now() - interval '1 day'",
  );
}

/** Misma regla en memoria. Solo para desarrollo sin base de datos. */
export function reserveAttemptInMemory(
  { key, max }: LoginBucket,
  now = Date.now(),
): boolean {
  const windowMs = LOCK_MINUTES * 60 * 1000;
  const previous = memory.get(key);
  if (previous && previous.lockedUntil > now) return false;

  const expired =
    !previous ||
    previous.lockedUntil > 0 ||
    previous.updatedAt < now - windowMs;
  const count = expired ? 1 : previous.count + 1;
  memory.set(key, {
    count,
    lockedUntil: count >= max ? now + windowMs : 0,
    updatedAt: now,
  });
  return count <= max;
}

export function clearAttemptsInMemory(keys: string[]): void {
  for (const key of keys) memory.delete(key);
}
