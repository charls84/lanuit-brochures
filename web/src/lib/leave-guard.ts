"use client";

import { useEffect, useState } from "react";

/**
 * Lo que hay que resolver antes de salir de una pantalla. Cada formulario registra el suyo con `useLeaveGuard`;
 * la pregunta la muestra `LeaveDialog`, que está una sola vez en toda la aplicación.
 */
export type LeaveGuard =
  | {
      kind: "cambios";
      title: string;
      text: string;
      /** Guarda. Devuelve null si salió bien, o el mensaje de lo que falló. */
      save: () => Promise<string | null>;
      /** Deja todo como estaba la última vez que se guardó. */
      discard: () => void | Promise<unknown>;
    }
  /** Algo en curso que se cortaría al salir, como una foto que se está subiendo. */
  | { kind: "ocupado"; title: string; text: string };

const guards = new Map<symbol, LeaveGuard>();
const listeners = new Set<() => void>();

export const currentGuards = (): LeaveGuard[] => [...guards.values()];
/** Avisa cuando empieza o deja de haber algo pendiente. */
export function onGuardsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Pide confirmar antes de salir mientras `guard` no sea null. */
export function useLeaveGuard(guard: LeaveGuard | null) {
  const [id] = useState(() => Symbol());
  useEffect(() => {
    const before = guards.size;
    if (guard) guards.set(id, guard);
    else guards.delete(id);
    if (guards.size !== before) listeners.forEach((l) => l());
  });
  useEffect(
    () => () => {
      if (guards.delete(id)) listeners.forEach((l) => l());
    },
    [id],
  );
}

/** Para subidas de imágenes: salir a medias las corta. */
export function useUploadGuard(uploading: boolean) {
  useLeaveGuard(uploading ? { kind: "ocupado", title: "Todavía se está subiendo una imagen", text: "Si sales ahora, la imagen no queda guardada." } : null);
}
