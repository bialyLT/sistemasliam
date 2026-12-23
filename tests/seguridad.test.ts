import { describe, expect, it } from "vitest";
import {
  clearAttemptsInMemory,
  LOCK_MINUTES,
  reserveAttemptInMemory,
} from "@/features/admin/services/lockout";
import { getClientIp, rateLimitKey } from "@/lib/client-ip";
import { isSafeUrl, parseNovedad, parseProject } from "@/lib/content-validation";
import { serializeJsonLd } from "@/lib/json-ld";

const project = {
  slug: "a", title: "A", description: "", video: "", year: 2026,
  tags: ["x"], href: "/", seoTitle: "", highlights: [],
};
const novedad = {
  id: "a", title: "A", excerpt: "", category: "Diario", source: "",
  date: "2026-01-01", href: "https://lnkd.in/x", imageUrl: "",
};

describe("límite de intentos", () => {
  it("permite cinco, bloquea y libera al vencer", () => {
    const bucket = { key: "t", max: 5 };
    const start = 1_000_000;
    const results = Array.from({ length: 7 }, () => reserveAttemptInMemory(bucket, start));
    expect(results).toEqual([true, true, true, true, true, false, false]);
    const after = start + LOCK_MINUTES * 60_000 + 1;
    expect(reserveAttemptInMemory(bucket, after)).toBe(true);
    clearAttemptsInMemory(["t"]);
  });
});

describe("IP", () => {
  it("prefiere la cabecera de Vercel", () => {
    const headers = new Headers({ "x-forwarded-for": "1.1.1.1", "x-vercel-forwarded-for": "2.2.2.2" });
    expect(getClientIp(headers)).toBe("2.2.2.2");
    expect(getClientIp(new Headers())).toBe("local");
  });

  it("agrupa IPv6 por red", () => {
    expect(rateLimitKey("1.2.3.4")).toBe("1.2.3.4");
    expect(rateLimitKey("::ffff:1.2.3.4")).toBe("1.2.3.4");
    expect(rateLimitKey("2001:db8:0:1::5")).toBe(rateLimitKey("2001:0DB8:0000:0001:a:b:c:d"));
    expect(rateLimitKey("2001:db8:0:1::5")).not.toBe(rateLimitKey("2001:db8:0:2::5"));
  });
});

describe("contenido", () => {
  it.each(["", "/", "/videos/a.mp4", "https://a.com/x?y=1#z", "http://a.com"])("acepta %j", (value) => {
    expect(isSafeUrl(value)).toBe(true);
  });

  it.each(["javascript:alert(1)", " javascript:alert(1)", "java\nscript:x", "//a.com", "/\\a.com", "data:text/html,x", "www.a.com", "https://"])("rechaza %j", (value) => {
    expect(isSafeUrl(value)).toBe(false);
  });

  it("valida proyectos y novedades", () => {
    expect(parseProject(project).value).toMatchObject({ slug: "a", seoTitle: undefined });
    expect(parseNovedad(novedad).value).toMatchObject({ id: "a", imageUrl: undefined });
    expect(parseProject({ ...project, href: "javascript:x" }).error).toMatch(/Link/);
    expect(parseProject({ ...project, year: Number.NaN }).error).toMatch(/Año/);
    expect(parseProject({ ...project, tags: "x" }).error).toMatch(/Etiquetas/);
    expect(parseProject({ ...project, title: { a: 1 } }).error).toMatch(/Título/);
    expect(parseNovedad(null).error).toBeDefined();
    expect(parseNovedad({ ...novedad, excerpt: "x".repeat(20_001) }).error).toMatch(/Resumen/);
  });

  it("no deja cerrar la etiqueta del JSON-LD", () => {
    const value = { a: "</script><script>alert(1)</script>" };
    expect(serializeJsonLd(value)).not.toContain("<");
    expect(JSON.parse(serializeJsonLd(value))).toEqual(value);
  });
});
