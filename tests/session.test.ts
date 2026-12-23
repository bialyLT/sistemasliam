import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDeviceToken,
  createSessionToken,
  isAuthConfigured,
  readDeviceId,
  sessionCookie,
  verifySessionToken,
} from "@/features/admin/services/session";

beforeEach(() => {
  vi.useRealTimers();
  vi.stubEnv("ADMIN_AUTH_SECRET", "secreto-de-prueba");
  vi.stubEnv("ADMIN_PASSWORD", "clave-de-prueba");
});

describe("sesión", () => {
  it("acepta un token propio y rechaza uno alterado", () => {
    const token = createSessionToken();
    expect(verifySessionToken(token)).toBe(true);
    const [payload, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ exp: Date.now() * 2 })).toString("base64url");
    expect(verifySessionToken(`${forged}.${signature}`)).toBe(false);
    expect(verifySessionToken(`${payload}.`)).toBe(false);
    expect(verifySessionToken(`${token}.x`)).toBe(false);
    expect(verifySessionToken(undefined)).toBe(false);
  });

  it("vence", () => {
    vi.useFakeTimers();
    const token = createSessionToken();
    vi.advanceTimersByTime(sessionCookie.maxAge * 1000 + 1);
    expect(verifySessionToken(token)).toBe(false);
  });

  it("deja de valer al cambiar la contraseña o el secreto", () => {
    const token = createSessionToken();
    vi.stubEnv("ADMIN_PASSWORD", "otra");
    expect(verifySessionToken(token)).toBe(false);
    vi.stubEnv("ADMIN_PASSWORD", "clave-de-prueba");
    vi.stubEnv("ADMIN_AUTH_SECRET", "otro");
    expect(verifySessionToken(token)).toBe(false);
  });

  it("sin configuración no hay acceso", () => {
    const token = createSessionToken();
    vi.stubEnv("ADMIN_AUTH_SECRET", "");
    expect(isAuthConfigured()).toBe(false);
    expect(verifySessionToken(token)).toBe(false);
    expect(() => createSessionToken()).toThrow();
  });
});

describe("navegador conocido", () => {
  it("no sirve como sesión, ni la sesión como navegador", () => {
    const device = createDeviceToken();
    expect(readDeviceId(device)).toBe(device.split(".")[0]);
    expect(verifySessionToken(device)).toBe(false);
    expect(readDeviceId(createSessionToken())).toBeNull();
    expect(readDeviceId(`otro.${device.split(".")[1]}`)).toBeNull();
  });
});
