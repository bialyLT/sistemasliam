/**
 * Estilos compartidos del panel. Los botones miden 44 px y el texto de los
 * campos 16 px en el celular, para que iPhone no haga zoom al escribir.
 */
const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const inputClass =
  "min-h-11 w-full rounded-xl border border-white/[.16] bg-zinc-950 px-3.5 py-2.5 text-base text-zinc-50 outline-none transition-colors placeholder:text-zinc-400 hover:border-white/[.28] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 aria-invalid:border-red-400 disabled:opacity-60 sm:text-sm";

const button = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border px-5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const primaryButton = `${button} border-transparent bg-foreground text-background hover:bg-zinc-100`;
export const secondaryButton = `${button} border-white/[.16] text-zinc-100 hover:border-blue-400/50 hover:bg-white/[.06]`;
export const quietDangerButton = `${button} border-transparent text-red-300 hover:bg-red-500/15`;
export const dangerButton = `${button} border-transparent bg-red-700 text-white hover:bg-red-600`;
export const iconButton = `inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/[.08] hover:text-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
export const chipButton = `inline-flex min-h-9 cursor-pointer items-center rounded-full border border-white/[.16] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-blue-400/50 hover:bg-white/[.06] aria-pressed:border-blue-400 aria-pressed:bg-blue-500/20 aria-pressed:text-zinc-50 ${focus}`;
