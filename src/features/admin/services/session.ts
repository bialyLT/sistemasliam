import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sessionCookie = {
  name: "admin_session",
  maxAge: 60 * 60 * 24,
};

/**
 * Marca un navegador que ya ingresó con la contraseña correcta. No da acceso:
 * solo le asigna su propio contador de intentos, para que un tercero no pueda
 * dejar afuera al administrador agotando el límite general.
 */
export const deviceCookie = {
  name: "admin_device",
  maxAge: 60 * 60 * 24 * 180,
};

/**
 * Las claves se derivan por uso. La de sesión incluye la contraseña vigente:
 * al cambiarla, todas las sesiones abiertas dejan de valer.
 */
function deriveKey(purpose: "session" | "device"): Buffer | null {
  const secret = process.env.ADMIN_AUTH_SECRET;
  const password = process.env.ADMIN_PASSWORD;
  if (!secret || !password) return null;
  const context = purpose === "session" ? `session:${password}` : purpose;
  return createHmac("sha256", secret).update(context).digest();
}

export function isAuthConfigured(): boolean {
  return deriveKey("session") !== null;
}

function signValue(purpose: "session" | "device", payload: string): string {
  const key = deriveKey(purpose);
  if (!key) throw new Error("Falta ADMIN_AUTH_SECRET o ADMIN_PASSWORD.");
  const signature = createHmac("sha256", key).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function readSignedValue(
  purpose: "session" | "device",
  token: string | null | undefined,
): string | null {
  const key = deriveKey(purpose);
  if (!token || !key) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const expected = createHmac("sha256", key).update(parts[0]).digest();
  const provided = Buffer.from(parts[1], "base64url");
  if (expected.length !== provided.length) return null;
  return timingSafeEqual(expected, provided) ? parts[0] : null;
}

export function createSessionToken(): string {
  const payload = { exp: Date.now() + sessionCookie.maxAge * 1000 };
  return signValue(
    "session",
    Buffer.from(JSON.stringify(payload)).toString("base64url"),
  );
}

export function verifySessionToken(token: string | null | undefined): boolean {
  const payload = readSignedValue("session", token);
  if (!payload) return false;
  try {
    const data: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    return (
      typeof data === "object" &&
      data !== null &&
      "exp" in data &&
      typeof data.exp === "number" &&
      data.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function createDeviceToken(): string {
  return signValue("device", randomBytes(16).toString("base64url"));
}

/** Id del navegador conocido, o null si la cookie falta o fue alterada. */
export function readDeviceId(token: string | null | undefined): string | null {
  return readSignedValue("device", token);
}
