"use client";

import { useEffect, useState } from "react";
import {
  checkMediaFile,
  uploadMedia,
  type MediaKind,
} from "@/features/admin/services/media";

type Selection = { file: File; src: string };

export type MediaState = {
  kind: MediaKind;
  url: string;
  selection: Selection | null;
  progress: number | null;
  error: string | null;
  changed: boolean;
  select: (file: File) => void;
  clear: () => void;
  /** Sube el archivo elegido, si hay uno, y devuelve la dirección final. */
  commit: () => Promise<string | null>;
};

export function useMedia(kind: MediaKind, initialUrl: string): MediaState {
  const [url, setUrl] = useState(initialUrl);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const src = selection?.src;
  useEffect(() => {
    if (!src) return;
    return () => URL.revokeObjectURL(src);
  }, [src]);

  function select(file: File) {
    const problem = checkMediaFile(kind, file);
    setError(problem);
    if (!problem) setSelection({ file, src: URL.createObjectURL(file) });
  }

  function clear() {
    setError(null);
    if (selection) setSelection(null);
    else setUrl("");
  }

  async function commit(): Promise<string | null> {
    if (!selection) return url;
    setError(null);
    setProgress(0);
    const result = await uploadMedia(kind, selection.file, setProgress);
    setProgress(null);
    if ("error" in result) {
      setError(result.error);
      return null;
    }
    // Queda como valor actual: si después falla el guardado, no se sube otra vez.
    setUrl(result.url);
    setSelection(null);
    return result.url;
  }

  return {
    kind,
    url,
    selection,
    progress,
    error,
    changed: selection !== null || url !== initialUrl,
    select,
    clear,
    commit,
  };
}
