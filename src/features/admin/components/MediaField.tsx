"use client";

import { useId, useRef, useState } from "react";
import { ImageIcon, VideoIcon } from "@/features/admin/components/icons";
import {
  quietDangerButton,
  secondaryButton,
} from "@/features/admin/components/styles";
import type { MediaState } from "@/features/admin/hooks/useMedia";
import { formatSize, MEDIA_RULES } from "@/features/admin/services/media";
import { cn } from "@/lib/utils";

const TEXTS = {
  video: {
    choose: "Elegir video",
    drop: "Arrastrá un video acá o elegilo.",
    published: "Video publicado",
    file: "Archivo de video",
  },
  image: {
    choose: "Elegir imagen",
    drop: "Arrastrá una imagen acá o elegila.",
    published: "Imagen publicada",
    file: "Archivo de imagen",
  },
};

type MediaFieldProps = {
  label: string;
  hint: string;
  media: MediaState;
  disabled: boolean;
};

export function MediaField({ label, hint, media, disabled }: MediaFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { kind, selection, url, progress, error } = media;
  const rules = MEDIA_RULES[kind];
  const texts = TEXTS[kind];
  const src = selection?.src ?? url;
  const heavy = selection !== null && selection.file.size > rules.heavyBytes;

  return (
    <div
      role="group"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-ayuda`}
      className="flex flex-col gap-1.5"
    >
      <p id={`${id}-titulo`} className="text-sm font-medium text-zinc-50">
        {label}
      </p>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (file && !disabled) media.select(file);
        }}
        className={cn(
          "flex items-center gap-4 rounded-2xl border border-dashed p-4 transition-colors",
          dragging ? "bg-blue-500/10" : "bg-zinc-950",
          dragging ? "border-blue-400" : error ? "border-red-400" : "border-white/[.2]",
        )}
      >
        {!src ? (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white/[.06] text-zinc-300">
            {kind === "video" ? <VideoIcon /> : <ImageIcon />}
          </span>
        ) : kind === "video" ? (
          <video
            key={src}
            src={src}
            autoPlay
            muted
            loop
            playsInline
            className="aspect-[9/16] w-24 shrink-0 rounded-xl bg-black object-cover"
          />
        ) : (
          <img
            src={src}
            alt="Vista previa"
            className="h-24 w-28 shrink-0 rounded-xl bg-black object-contain"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          {selection ? (
            <p className="flex w-full gap-1.5 text-sm text-zinc-100">
              <span className="truncate">{selection.file.name}</span>
              <span className="shrink-0 text-zinc-300">
                {formatSize(selection.file.size)}
              </span>
            </p>
          ) : (
            <p className={cn("text-sm text-zinc-200", !src && "hidden sm:block")}>
              {src ? texts.published : texts.drop}
            </p>
          )}

          {progress !== null ? (
            <div className="w-full">
              <div
                role="progressbar"
                aria-label="Subiendo archivo"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 overflow-hidden rounded-full bg-white/[.12]"
              >
                <div
                  className="h-full rounded-full bg-blue-400 transition-[width]"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-zinc-300">Subiendo… {progress}%</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className={secondaryButton}
              >
                {src ? "Cambiar" : texts.choose}
              </button>
              {src ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={media.clear}
                  className={quietDangerButton}
                >
                  Quitar
                </button>
              ) : null}
            </div>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={rules.accept}
          disabled={disabled}
          aria-label={texts.file}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Permite volver a elegir el mismo archivo.
            event.target.value = "";
            if (file) media.select(file);
          }}
        />
      </div>
      <p
        id={`${id}-ayuda`}
        aria-live="polite"
        className={cn(
          "text-xs leading-5",
          error ? "text-red-300" : heavy ? "text-amber-200" : "text-zinc-300",
        )}
      >
        {error ??
          (heavy
            ? "Es pesado: a tus visitantes les puede tardar en cargar."
            : `${hint} ${rules.formats}.`)}
      </p>
    </div>
  );
}
