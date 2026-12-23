"use server";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  clearAttempts,
  clearAttemptsInMemory,
  purgeOldAttempts,
  reserveAttempt,
  reserveAttemptInMemory,
  type LoginBucket,
} from "@/features/admin/services/lockout";
import {
  createDeviceToken,
  createSessionToken,
  deviceCookie,
  isAuthConfigured,
  readDeviceId,
  sessionCookie,
} from "@/features/admin/services/session";
import { getClientIp, rateLimitKey } from "@/lib/client-ip";
import { ensureSchema, getPoolOrNull } from "@/lib/db";

const MAX_ATTEMPTS = 5;
// Suma los intentos de todas las IP desconocidas: frena ataques distribuidos.
// Los navegadores que ya ingresaron alguna vez no dependen de este contador.
const MAX_GLOBAL_ATTEMPTS = 30;

const compareKey = randomBytes(32);

export type LoginState = { error?: string } | null;

function isValidPassword(input: string, expected: string): boolean {
  const digest = (value: string) =>
    createHmac("sha256", compareKey).update(value).digest();
  return timingSafeEqual(digest(input), digest(expected));
}

type Reservation = "allowed" | "locked" | "unavailable";

async function reserveAll(buckets: LoginBucket[]): Promise<Reservation> {
  const pool = await getPoolOrNull();

  if (!pool) {
    // En Vercel cada pedido puede ir a otra instancia: contar en memoria no
    // protege nada, así que en producción no se permite ingresar sin base.
    if (process.env.NODE_ENV === "production") {
      console.error("[auth] Ingreso rechazado: falta DATABASE_URL.");
      return "unavailable";
    }
    return buckets.every((bucket) => reserveAttemptInMemory(bucket))
      ? "allowed"
      : "locked";
  }

  try {
    const schemaError = await ensureSchema();
    if (schemaError) throw new Error(schemaError);
    await purgeOldAttempts(pool);
    // En orden: una IP ya bloqueada no sigue sumando al contador general.
    for (const bucket of buckets) {
      if (!(await reserveAttempt(pool, bucket))) return "locked";
    }
    return "allowed";
  } catch (error) {
    console.error("[auth] Ingreso rechazado: no se pudo contar el intento.", error);
    return "unavailable";
  }
}

async function clearAll(buckets: LoginBucket[]): Promise<void> {
  const keys = buckets.map((bucket) => bucket.key);
  const pool = await getPoolOrNull();
  if (!pool) {
    clearAttemptsInMemory(keys);
    return;
  }
  try {
    await clearAttempts(pool, keys);
  } catch (error) {
    // El ingreso ya es válido; el contador vence solo.
    console.error("[auth] No se pudieron limpiar los intentos.", error);
  }
}

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !isAuthConfigured()) {
    console.error("[auth] Falta ADMIN_PASSWORD o ADMIN_AUTH_SECRET.");
    return { error: "El acceso no está configurado." };
  }

  const store = await cookies();
  const deviceToken = store.get(deviceCookie.name)?.value;
  const deviceId = readDeviceId(deviceToken);
  const buckets: LoginBucket[] = deviceId
    ? [{ key: `device:${deviceId}`, max: MAX_ATTEMPTS }]
    : [
        {
          key: `ip:${rateLimitKey(getClientIp(await headers()))}`,
          max: MAX_ATTEMPTS,
        },
        { key: "global", max: MAX_GLOBAL_ATTEMPTS },
      ];

  const reservation = await reserveAll(buckets);
  if (reservation === "locked") {
    return { error: "Demasiados intentos fallidos. Esperá unos minutos." };
  }
  if (reservation === "unavailable") {
    return { error: "No se pudo verificar el acceso. Probá de nuevo en un rato." };
  }

  const input = formData.get("password");
  if (typeof input !== "string" || !isValidPassword(input, expected)) {
    return { error: "Contraseña incorrecta." };
  }

  await clearAll(buckets);

  const secure = process.env.NODE_ENV === "production";
  store.set(sessionCookie.name, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: sessionCookie.maxAge,
  });
  store.set(
    deviceCookie.name,
    deviceId && deviceToken ? deviceToken : createDeviceToken(),
    {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/admin",
      maxAge: deviceCookie.maxAge,
    },
  );
  redirect("/admin");
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(sessionCookie.name);
  redirect("/admin/login");
}
