import {
  deleteImageObject,
  deleteVideoObject,
  getImageUploadUrl,
  getVideoUploadUrl,
} from "@/features/admin/actions/upload";

export type MediaKind = "image" | "video";

type MediaRules = {
  accept: string;
  extensions: string[];
  formats: string;
  heavyBytes: number;
};

export const MEDIA_RULES: Record<MediaKind, MediaRules> = {
  // Con estos tipos exactos, iPhone convierte solo las fotos HEIC a JPG.
  image: {
    accept: "image/jpeg,image/png,image/webp,image/gif",
    extensions: [".jpg", ".jpeg", ".png", ".webp", ".gif"],
    formats: "JPG, PNG, WebP o GIF",
    heavyBytes: 3 * 1024 * 1024,
  },
  video: {
    accept: "video/mp4,video/webm,video/quicktime,.m4v",
    extensions: [".mp4", ".webm", ".mov", ".m4v"],
    formats: "MP4, WebM o MOV",
    heavyBytes: 25 * 1024 * 1024,
  },
};

export function checkMediaFile(kind: MediaKind, file: File): string | null {
  const { extensions, formats } = MEDIA_RULES[kind];
  const name = file.name.toLowerCase();
  return extensions.some((extension) => name.endsWith(extension))
    ? null
    : `Ese archivo no sirve. Tiene que ser ${formats}.`;
}

export function formatSize(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  if (megabytes < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${megabytes.toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
}

function putFile(
  uploadUrl: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("content-type", file.type);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
}

export async function uploadMedia(
  kind: MediaKind,
  file: File,
  onProgress: (percent: number) => void,
): Promise<{ url: string } | { error: string }> {
  const sign = kind === "video" ? getVideoUploadUrl : getImageUploadUrl;
  const signed = await sign(file.name, file.type);
  if (signed.error || !signed.uploadUrl || !signed.publicUrl) {
    return { error: signed.error ?? "No se pudo iniciar la subida." };
  }
  try {
    const status = await putFile(signed.uploadUrl, file, onProgress);
    return status >= 200 && status < 300
      ? { url: signed.publicUrl }
      : { error: `La subida falló (código ${status}). Probá de nuevo.` };
  } catch {
    return { error: "Se cortó la subida. Revisá tu conexión y probá de nuevo." };
  }
}

/** Borra del almacenamiento un archivo que ya no se usa. */
export async function removeStoredMedia(
  kind: MediaKind,
  url: string | undefined,
): Promise<void> {
  if (!url) return;
  try {
    await (kind === "video" ? deleteVideoObject(url) : deleteImageObject(url));
  } catch {
    // El contenido ya se guardó: un archivo huérfano no afecta al sitio.
  }
}
