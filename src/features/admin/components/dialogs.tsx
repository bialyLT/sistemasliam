"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CloseIcon } from "@/features/admin/components/icons";
import {
  dangerButton,
  iconButton,
  primaryButton,
  secondaryButton,
} from "@/features/admin/components/styles";
import { cn } from "@/lib/utils";

/**
 * Usa <dialog> nativo: atrapa el foco, inhabilita el fondo y devuelve el foco
 * al botón que lo abrió. `onDismiss` decide si realmente se cierra.
 */
function useModal(onDismiss: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    if (!dialog.open) dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previousOverflow;
      dialog.close();
    };
  }, []);

  return {
    ref,
    onCancel: (event: React.SyntheticEvent<HTMLDialogElement>) => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onDismiss();
    },
    // El navegador puede forzar el cierre: se reabre para no perder los datos.
    onClose: (event: React.SyntheticEvent<HTMLDialogElement>) => {
      const dialog = event.currentTarget;
      if (event.target !== dialog || dialog.open || !dialog.isConnected) return;
      dialog.showModal();
      onDismiss();
    },
  };
}

type EditorDrawerProps = {
  title: string;
  subtitle?: string;
  submitLabel: string;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  initialFocusId?: string;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
};

export function EditorDrawer({
  title,
  subtitle,
  submitLabel,
  dirty,
  saving,
  error,
  initialFocusId,
  onClose,
  onSubmit,
  children,
}: EditorDrawerProps) {
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const asking = confirming && dirty;

  function requestClose() {
    if (saving) return;
    if (dirty) setConfirming(true);
    else onClose();
  }

  const modal = useModal(requestClose);

  useEffect(() => {
    if (initialFocusId) document.getElementById(initialFocusId)?.focus();
  }, [initialFocusId]);

  useEffect(() => {
    if (asking) keepEditingRef.current?.focus();
  }, [asking]);

  // Mientras guarda todo se deshabilita y el foco se pierde: si falla, vuelve.
  useEffect(() => {
    if (error && !saving) submitRef.current?.focus();
  }, [error, saving]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <dialog
      {...modal}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          if (!saving) onSubmit();
        }
      }}
      onPointerDown={(event) => {
        // Solo el fondo es el propio <dialog>; el contenido lo cubre entero.
        if (event.target === event.currentTarget) requestClose();
      }}
      className="admin-drawer m-0 ml-auto h-dvh max-h-none w-full max-w-xl bg-transparent text-foreground backdrop:bg-black/60"
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!saving) onSubmit();
        }}
        className="flex h-full flex-col bg-background sm:border-l sm:border-white/[.12]"
      >
        <header className="flex items-center justify-between gap-3 border-b border-white/[.1] py-3 pl-5 pr-3 sm:pl-6">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {subtitle ? (
              <p className="truncate text-xs text-zinc-300">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            disabled={saving}
            onClick={requestClose}
            className={iconButton}
          >
            <CloseIcon />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-6">
          <fieldset disabled={saving} className="flex min-w-0 flex-col gap-6">
            {children}
          </fieldset>
        </div>

        <footer className="border-t border-white/[.1] bg-zinc-950 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
          {error ? (
            <p role="alert" className="mb-3 text-sm text-red-300">
              {error}
            </p>
          ) : null}
          {asking ? (
            <div
              role="alertdialog"
              aria-label="Cambios sin guardar"
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-zinc-100">Tenés cambios sin guardar.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(dangerButton, "flex-1")}
                >
                  Descartar
                </button>
                <button
                  ref={keepEditingRef}
                  type="button"
                  onClick={() => setConfirming(false)}
                  className={cn(secondaryButton, "flex-1")}
                >
                  Seguir editando
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={requestClose}
                className={cn(secondaryButton, "flex-1 sm:flex-none")}
              >
                Cancelar
              </button>
              <button
                ref={submitRef}
                type="submit"
                disabled={saving}
                className={cn(primaryButton, "flex-1 sm:flex-none")}
              >
                {saving ? "Guardando…" : submitLabel}
              </button>
            </div>
          )}
        </footer>
      </form>
    </dialog>
  );
}

type ConfirmDeleteProps = {
  heading: string;
  name: string;
  detail: string;
  onCancel: () => void;
  onConfirm: () => Promise<string | null>;
};

export function ConfirmDelete({
  heading,
  name,
  detail,
  onCancel,
  onConfirm,
}: ConfirmDeleteProps) {
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modal = useModal(() => {
    if (!pending) onCancel();
  });

  async function confirm() {
    setPending(true);
    setError(null);
    const problem = await onConfirm();
    if (problem) {
      setError(problem);
      setPending(false);
    }
  }

  return (
    <dialog
      {...modal}
      role="alertdialog"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-detalle`}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-3xl border border-white/[.12] bg-zinc-900 p-6 text-foreground backdrop:bg-black/60"
    >
      <h2 id={`${id}-titulo`} className="text-lg font-semibold tracking-tight">
        {heading}
      </h2>
      <p id={`${id}-detalle`} className="mt-2 text-sm leading-6 text-zinc-200">
        <strong className="font-semibold text-zinc-50 [overflow-wrap:anywhere]">{name}</strong>
        <br />
        {detail}
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className={cn(secondaryButton, "flex-1 sm:flex-none")}
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={confirm}
          className={cn(dangerButton, "flex-1 sm:flex-none")}
        >
          {pending ? "Eliminando…" : "Eliminar"}
        </button>
      </div>
    </dialog>
  );
}
