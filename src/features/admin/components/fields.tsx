"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { CloseIcon, PlusIcon } from "@/features/admin/components/icons";
import {
  chipButton,
  iconButton,
  inputClass,
  secondaryButton,
} from "@/features/admin/components/styles";
import { cn } from "@/lib/utils";

type FieldProps = {
  id: string;
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
};

function Optional() {
  return <span className="ml-1.5 font-normal text-zinc-300">(opcional)</span>;
}

/** Etiqueta, ayuda y error. El control debe apuntar a `${id}-ayuda`. */
function Field({ id, label, optional, hint, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="self-start text-sm font-medium text-zinc-50">
        {label}
        {optional ? <Optional /> : null}
      </label>
      {children}
      {hint || error ? (
        <p
          id={`${id}-ayuda`}
          className={cn("text-xs leading-5", error ? "text-red-300" : "text-zinc-300")}
        >
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = Omit<FieldProps, "children"> & {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  type?: "text" | "date" | "number";
  inputMode?: "url" | "numeric";
  placeholder?: string;
  rows?: number;
};

export function TextField({
  value,
  onChange,
  onBlur,
  type = "text",
  inputMode,
  placeholder,
  rows,
  ...field
}: TextFieldProps) {
  const shared = {
    id: field.id,
    value,
    onBlur,
    placeholder,
    "aria-invalid": field.error ? true : undefined,
    "aria-required": field.optional ? undefined : true,
    "aria-describedby": field.hint || field.error ? `${field.id}-ayuda` : undefined,
  };
  return (
    <Field {...field}>
      {rows ? (
        <textarea
          {...shared}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
          className={cn(inputClass, "field-sizing-content max-h-80 min-h-24 leading-6")}
        />
      ) : (
        <input
          {...shared}
          type={type}
          inputMode={inputMode}
          onChange={(event) => onChange(event.target.value)}
          className={inputClass}
        />
      )}
    </Field>
  );
}

type TagFieldProps = {
  id: string;
  label: string;
  value: string[];
  suggestions: string[];
  onChange: (value: string[]) => void;
};

const sameText = (a: string, b: string) =>
  a.localeCompare(b, "es", { sensitivity: "base" }) === 0;

export function TagField({ id, label, value, suggestions, onChange }: TagFieldProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const query = draft.trim().toLowerCase();
  const available = suggestions
    .filter((tag) => !value.some((item) => sameText(item, tag)))
    .filter((tag) => tag.toLowerCase().includes(query))
    .slice(0, 8);

  function add(raw: string) {
    const next = [...value];
    for (const part of raw.split(",")) {
      const tag = part.trim().replace(/^#+/, "").trim();
      if (tag && !next.some((item) => sameText(item, tag))) next.push(tag);
    }
    onChange(next);
    setDraft("");
  }

  return (
    <Field id={id} label={label} optional hint="Escribí una y apretá Enter.">
      <div
        className="flex cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-white/[.16] bg-zinc-950 p-1.5 transition-colors focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/30 hover:border-white/[.28]"
        onClick={(event) => {
          if (event.target === event.currentTarget) inputRef.current?.focus();
        }}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center rounded-full bg-white/[.1] pl-3 text-sm text-zinc-50"
          >
            {tag}
            <button
              type="button"
              aria-label={`Quitar etiqueta ${tag}`}
              onClick={() => onChange(value.filter((item) => item !== tag))}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-zinc-300 outline-none hover:text-zinc-50 focus-visible:ring-2 focus-visible:ring-blue-400 [&_svg]:size-4"
            >
              <CloseIcon />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={draft}
          autoComplete="off"
          enterKeyHint="enter"
          aria-describedby={`${id}-ayuda`}
          onChange={(event) => {
            const text = event.target.value;
            if (text.includes(",")) add(text);
            else setDraft(text);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              add(draft);
            } else if (event.key === "Backspace" && !draft && value.length > 0) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => {
            if (draft.trim()) add(draft);
          }}
          className="min-h-8 min-w-28 flex-1 bg-transparent px-2 text-base text-zinc-50 outline-none sm:text-sm"
        />
      </div>
      {available.length > 0 ? (
        <div role="group" aria-label="Etiquetas ya usadas" className="flex flex-wrap gap-1.5">
          {available.map((tag) => (
            <button
              key={tag}
              type="button"
              // Sin esto el campo pierde el foco y agrega el texto a medias.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => add(tag)}
              className={chipButton}
            >
              + {tag}
            </button>
          ))}
        </div>
      ) : null}
    </Field>
  );
}

type ListFieldProps = {
  label: string;
  hint: string;
  itemLabel: string;
  value: string[];
  onChange: (value: string[]) => void;
};

/** Un renglón por ítem, así cada frase puede llevar comas. */
export function ListField({ label, hint, itemLabel, value, onChange }: ListFieldProps) {
  const id = useId();
  const rootRef = useRef<HTMLFieldSetElement>(null);

  function insertAfter(index: number) {
    onChange([...value.slice(0, index + 1), "", ...value.slice(index + 1)]);
    requestAnimationFrame(() =>
      rootRef.current?.querySelectorAll("input")[index + 1]?.focus(),
    );
  }

  return (
    <fieldset
      ref={rootRef}
      aria-describedby={`${id}-ayuda`}
      className="flex min-w-0 flex-col gap-2"
    >
      <legend className="text-sm font-medium text-zinc-50">
        {label}
        <Optional />
      </legend>
      <p id={`${id}-ayuda`} className="text-xs leading-5 text-zinc-300">
        {hint}
      </p>
      {value.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {value.map((item, index) => (
            <li key={index} className="flex items-center gap-1">
              <input
                value={item}
                aria-label={`${itemLabel} ${index + 1}`}
                onChange={(event) =>
                  onChange(value.map((old, i) => (i === index ? event.target.value : old)))
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    insertAfter(index);
                  }
                }}
                className={inputClass}
              />
              <button
                type="button"
                aria-label={`Quitar ${itemLabel.toLowerCase()} ${index + 1}`}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                className={iconButton}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <button
        type="button"
        onClick={() => insertAfter(value.length - 1)}
        className={cn(secondaryButton, "self-start")}
      >
        <PlusIcon />
        Agregar {itemLabel.toLowerCase()}
      </button>
    </fieldset>
  );
}
