"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBackup } from "@/lib/use-backup";
import { saveBrochure } from "../actions";
import type { BuilderState } from "../model";

/** Se compara como lo guarda el servidor (sin espacios sobrantes). */
const keyOf = (s: BuilderState) => JSON.stringify({ ...s, quoteText: s.quoteText.trim(), quoteAuthor: s.quoteAuthor.trim() });

const WAIT_MS = 700;

export type SaveStatus = { phase: "guardado" | "guardando" | "error"; message?: string; conflict?: boolean };

/**
 * El borrador que se está armando. Hay dos niveles:
 * - Respaldo automático: cada cambio se guarda solo en el servidor poco después de hacerlo (y mientras no llega, en el
 *   navegador). Así no se pierde nada si se cierra la pestaña o se cae la conexión.
 * - Guardar: lo que la persona confirma. `changed` dice si hay cambios después de la última vez que guardó, y
 *   `revert` vuelve a ese punto cuando elige salir sin guardar.
 */
export function useDraft({ id, initial, updatedAt, enabled }: { id: string; initial: BuilderState; updatedAt: string; enabled: boolean }) {
  const [state, setState] = useState(initial);
  const [savedKey, setSavedKey] = useState(() => keyOf(initial));
  const [checkpoint, setCheckpoint] = useState(initial);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [base, setBase] = useState(updatedAt);
  const [seen, setSeen] = useState(updatedAt);
  const [takeNext, setTakeNext] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; conflict?: boolean } | null>(null);
  const key = keyOf(state);
  const dirty = key !== savedKey;
  const changed = enabled && key !== keyOf(checkpoint);

  // El servidor mandó datos más nuevos (hacer cambios, descartar, corregir el mes): se toman si no hay nada sin guardar.
  if (updatedAt !== seen) {
    setSeen(updatedAt);
    if (takeNext || (!dirty && updatedAt > base)) {
      setState(initial);
      setSavedKey(keyOf(initial));
      // Con cambios por confirmar se conserva el punto al que se puede volver.
      if (takeNext || !changed) setCheckpoint(initial);
      setBase(updatedAt);
      setTakeNext(false);
      setError(null);
    }
  }

  const backup = useBackup({ key: `brochure:${id}`, value: state, dirty: enabled && dirty, base });

  const live = useRef({ state, key, enabled });
  const savedRef = useRef(savedKey);
  const baseRef = useRef(base);
  const running = useRef<Promise<string | null> | null>(null);
  const leaving = useRef(false);
  useEffect(() => {
    live.current = { state, key, enabled };
    savedRef.current = savedKey;
    baseRef.current = base;
  });

  /**
   * Guarda lo pendiente; devuelve null si todo quedó guardado, o el mensaje del problema. Nunca hay dos guardados a
   * la vez: si algo cambia mientras guarda, guarda otra vez al terminar.
   */
  const flush = useCallback((): Promise<string | null> => {
    if (running.current) return running.current;
    const work = async () => {
      while (live.current.enabled && live.current.key !== savedRef.current) {
        setSaving(true);
        const snap = live.current;
        const result = await saveBrochure(id, snap.state, baseRef.current, { refresh: leaving.current }).catch(() => ({ ok: false as const, message: "No pudimos guardar. Revisa tu conexión.", conflict: false }));
        if (!result.ok) {
          setError({ message: result.message, conflict: result.conflict });
          return result.message;
        }
        baseRef.current = result.updatedAt;
        savedRef.current = snap.key;
        setBase(result.updatedAt);
        setSavedKey(snap.key);
        setError(null);
      }
      return null;
    };
    running.current = work().finally(() => {
      running.current = null;
      setSaving(false);
    });
    return running.current;
  }, [id]);

  /** Guardar, como lo pide la persona: este pasa a ser el punto al que se vuelve si sale sin guardar. */
  const save = useCallback(async (): Promise<string | null> => {
    const problem = await flush();
    if (problem) return problem;
    setCheckpoint(live.current.state);
    setSavedAt(new Date());
    return null;
  }, [flush]);

  /** Deshace todo lo cambiado desde la última vez que se guardó. */
  const revert = useCallback(async () => {
    live.current = { ...live.current, state: checkpoint, key: keyOf(checkpoint) };
    setState(checkpoint);
    await flush();
  }, [checkpoint, flush]);

  useEffect(() => {
    if (!enabled || !dirty || error?.conflict) return;
    const timer = setTimeout(() => void flush(), WAIT_MS);
    return () => clearTimeout(timer);
  }, [key, enabled, dirty, error?.conflict, flush]);

  useEffect(() => {
    leaving.current = false;
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      leaving.current = true;
      void flush();
    };
  }, [flush]);

  const status: SaveStatus = error && (dirty || error.conflict) ? { phase: "error", ...error } : { phase: enabled && (dirty || saving) ? "guardando" : "guardado" };
  return { state, setState, flush, save, revert, changed, savedAt, status, backup, /** La próxima versión que mande el servidor reemplaza lo que hay en pantalla. */ replaceOnNextLoad: setTakeNext };
}
