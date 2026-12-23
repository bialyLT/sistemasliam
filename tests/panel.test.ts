import { describe, expect, it } from "vitest";
import {
  completeLink,
  inputToLink,
  linkError,
  linkToInput,
} from "@/features/admin/services/forms";
import { slugify } from "@/lib/utils";

describe("slugify", () => {
  it("conserva las letras con acento", () => {
    expect(slugify("Computación y Diseño Ñandú")).toBe("computacion-y-diseno-nandu");
  });

  it("no cambia los que ya existen", () => {
    expect(slugify("computacin-2024")).toBe("computacin-2024");
  });

  it("queda vacío sin letras ni números", () => {
    expect(slugify("¡¿…?!")).toBe("");
  });
});

describe("links del panel", () => {
  it("completa https:// cuando falta", () => {
    expect(completeLink(" www.sitio.com.ar/nota?a=1 ")).toBe("https://www.sitio.com.ar/nota?a=1");
    expect(completeLink("https://sitio.com")).toBe("https://sitio.com");
    expect(completeLink("/projects/uno")).toBe("/projects/uno");
    expect(completeLink("")).toBe("");
  });

  it("no disfraza un link peligroso", () => {
    expect(completeLink("javascript:alert(1)")).toBe("javascript:alert(1)");
    expect(linkError("javascript:alert(1)")).toBeDefined();
    expect(linkError("hola")).toBeDefined();
    expect(linkError("")).toBeUndefined();
    expect(linkError("sitio.com")).toBeUndefined();
  });

  it("muestra vacío cuando no hay link y lo guarda como antes", () => {
    expect(linkToInput("/")).toBe("");
    expect(inputToLink("")).toBe("/");
    expect(inputToLink("/projects")).toBe("/projects");
  });
});
