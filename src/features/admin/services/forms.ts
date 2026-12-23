import { isSafeUrl } from "@/lib/content-validation";

export const CONNECTION_ERROR =
  "No se pudo guardar. Revisá tu conexión y probá de nuevo; lo que escribiste sigue acá.";

/** "/" es el valor guardado cuando no hay link: en el formulario va vacío. */
export function linkToInput(href: string): string {
  return href === "/" ? "" : href;
}

export function inputToLink(value: string): string {
  return completeLink(value) || "/";
}

/** Completa "www.sitio.com" con https://, que es lo que suele querer decir. */
export function completeLink(value: string): string {
  const link = value.trim();
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(link)
    ? `https://${link}`
    : link;
}

export function linkError(value: string): string | undefined {
  return isSafeUrl(completeLink(value))
    ? undefined
    : "El link no es válido. Tiene que empezar con https://";
}

/** Lleva el foco al primer campo con error, en el orden del formulario. */
export function focusFirstError(prefix: string, fields: string[]): void {
  if (fields.length === 0) return;
  document.getElementById(`${prefix}-${fields[0]}`)?.focus();
}
