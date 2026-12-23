"use client";

import { useState } from "react";
import {
  CloseIcon,
  ExternalIcon,
  ImageIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  VideoIcon,
} from "@/features/admin/components/icons";
import {
  iconButton,
  inputClass,
  primaryButton,
  secondaryButton,
} from "@/features/admin/components/styles";
import type { MediaKind } from "@/features/admin/services/media";
import { cn } from "@/lib/utils";

export type ContentItem = {
  key: string;
  title: string;
  meta: string;
  tags: string[];
  /** Algo que falta y se nota en el sitio. */
  warning?: string;
  media: string;
  viewHref: string;
};

type ContentListProps = {
  items: ContentItem[];
  mediaKind: MediaKind;
  texts: { add: string; search: string; empty: string; emptyDetail: string };
  onAdd: () => void;
  onEdit: (key: string) => void;
  onDelete: (key: string) => void;
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function Thumbnail({ kind, src }: { kind: MediaKind; src: string }) {
  const frame =
    kind === "video" ? "aspect-[9/16] w-11 sm:w-12" : "aspect-[4/3] w-16 sm:w-20";
  if (!src) {
    return (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg bg-white/[.06] text-zinc-400",
          frame,
        )}
      >
        {kind === "video" ? <VideoIcon /> : <ImageIcon />}
      </span>
    );
  }
  return kind === "video" ? (
    <video
      // El fragmento hace que iPhone muestre el primer cuadro sin reproducir.
      src={`${src}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
      className={cn("shrink-0 rounded-lg bg-black object-cover", frame)}
    />
  ) : (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn("shrink-0 rounded-lg bg-black object-cover", frame)}
    />
  );
}

export function ContentList({
  items,
  mediaKind,
  texts,
  onAdd,
  onEdit,
  onDelete,
}: ContentListProps) {
  const [search, setSearch] = useState("");
  const words = normalize(search).split(/\s+/).filter(Boolean);
  const visible = items.filter((item) => {
    const haystack = normalize([item.title, item.meta, ...item.tags].join(" "));
    return words.every((word) => haystack.includes(word));
  });

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-white/[.16] px-6 py-16 text-center">
        <p className="text-base font-medium">{texts.empty}</p>
        <p className="max-w-sm text-sm text-zinc-300">{texts.emptyDetail}</p>
        <button type="button" onClick={onAdd} className={cn(primaryButton, "mt-4")}>
          <PlusIcon />
          {texts.add}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-zinc-300">
            <SearchIcon />
          </span>
          <input
            type="text"
            role="searchbox"
            value={search}
            aria-label={texts.search}
            placeholder={texts.search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setSearch("");
            }}
            className={cn(inputClass, "px-11")}
          />
          {search ? (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => setSearch("")}
              className={cn(iconButton, "absolute right-0 top-0")}
            >
              <CloseIcon />
            </button>
          ) : null}
        </div>
        <button type="button" onClick={onAdd} className={primaryButton}>
          <PlusIcon />
          {texts.add}
        </button>
      </div>

      <p role="status" className={words.length > 0 ? "text-sm text-zinc-300" : "sr-only"}>
        {words.length === 0
          ? ""
          : visible.length === 0
            ? `Nada coincide con «${search.trim()}».`
            : `${visible.length} de ${items.length}`}
      </p>

      {visible.length === 0 ? (
        <button
          type="button"
          onClick={() => setSearch("")}
          className={cn(secondaryButton, "self-start")}
        >
          Ver todo
        </button>
      ) : (
        <ul className="divide-y divide-white/[.08] overflow-hidden rounded-3xl border border-white/[.12]">
          {visible.map((item) => (
            <li
              key={item.key}
              className="relative flex items-center gap-3 p-3 transition-colors focus-within:bg-white/[.04] hover:bg-white/[.04] sm:gap-4 sm:px-4"
            >
              <Thumbnail kind={mediaKind} src={item.media} />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  aria-label={`Editar ${item.title}`}
                  onClick={() => onEdit(item.key)}
                  // El área clicable cubre toda la fila; los botones van encima.
                  className="line-clamp-2 w-full cursor-pointer text-left text-sm font-semibold text-zinc-50 outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-blue-400 sm:text-base"
                >
                  {item.title}
                </button>
                <p className="mt-0.5 truncate text-xs text-zinc-300 sm:text-sm">
                  {item.warning ? (
                    <span className="font-medium text-amber-200">{item.warning} · </span>
                  ) : null}
                  {[item.meta, ...item.tags].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="relative flex shrink-0">
                <a
                  href={item.viewHref}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Ver ${item.title} en el sitio`}
                  title="Ver en el sitio"
                  className={cn(iconButton, "max-sm:hidden")}
                >
                  <ExternalIcon />
                </a>
                <button
                  type="button"
                  aria-label={`Eliminar ${item.title}`}
                  title="Eliminar"
                  onClick={() => onDelete(item.key)}
                  className={cn(iconButton, "hover:text-red-300")}
                >
                  <TrashIcon />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
