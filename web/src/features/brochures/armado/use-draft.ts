"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUnsavedGuard } from "@/lib/use-unsaved-guard";
import { saveBrochure } from "../actions";
import type { BuilderState } from "../model";

/** Se compara como lo guarda el servidor (sin espacios sobrantes). */
const keyOf = (s: BuilderState) => JSON.stringify({ ...s, quoteText: s.quoteText.trim(), quoteAuthor: s.quoteAuthor.trim() });

const WAIT_MS = 700;

export type SaveStatus = { phase: "guardado" | "guardando" | "error"; message?: string; conflict?: boolean };

/**
 * El borrador que se está armando, con guardado automático: guarda poco después del último cambio
 * y al salir de la pantalla por cualquier camino (un enlace, el botón Atrás, cambiar de pestaña).
 */
export function useDraft({ id, initial, updatedAt, enabled }: { id: string; initial: BuilderState; updatedAt: string; enabled: boolean }) {
  const [state, setState] = useState(initial);
  const [savedKey, setSavedKey] = useState(() => keyOf(initial));
  const [base, setBase] = useState(updatedAt);
  const [seen, setSeen] = useState(updatedAt);
  const [takeNext, setTakeNext] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; conflict?: boolean } | null>(null);
  const key = keyOf(state);
  const dirty = key !== savedKey;

  // El servidor mandó datos más nuevos (hacer cambios, descartar, corregir el mes): se toman si no hay nada sin guardar.
  if (updatedAt !== seen) {
    setSeen(updatedAt);
    if (takeNext || (!dirty && updatedAt > base)) {
      setState(initial);
      setSavedKey(keyOf(initial));
      setBase(updatedAt);
      setTakeNext(false);
      setError(null);
    }
  }

  const live = useRef({ state, key, enabled });
  const savedRef = useRef(savedKey);
  const baseRef = useRef(base);
  const running = useRef<Promise<boolean> | null>(null);
  const leaving = useRef(false);
  useEffect(() => {
    live.current = { state, key, enabled };
    savedRef.current = savedKey;
    baseRef.current = base;
  });

  /** Guarda lo pendiente. Nunca hay dos guardados a la vez: si algo cambia mientras guarda, guarda otra vez al terminar. */
  const flush = useCallback((): Promise<boolean> => {
    if (running.current) return running.current;
    const work = async () => {
      while (live.current.enabled && live.current.key !== savedRef.current) {
        setSaving(true);
        const snap = live.current;
        const result = await saveBrochure(id, snap.state, baseRef.current, { refresh: leaving.current }).catch(() => ({ ok: false as const, message: "No pudimos guardar. Revisa tu conexión.", conflict: false }));
        if (!result.ok) {
          setError({ message: result.message, conflict: result.conflict });
          return false;
        }
        baseRef.current = result.updatedAt;
        savedRef.current = snap.key;
        setBase(result.updatedAt);
        setSavedKey(snap.key);
        setError(null);
      }
      return true;
    };
    running.current = work().finally(() => {
      running.current = null;
      setSaving(false);
    });
    return running.current;
  }, [id]);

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

  // Cerrar o recargar la pestaña justo antes de que termine de guardar.
  const pending = enabled && (dirty || saving) && !error?.conflict;
  useEffect(() => {
    if (!pending) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [pending]);
  useUnsavedGuard(enabled && dirty && error !== null && !error.conflict, "No pudimos guardar tus últimos cambios. ¿Salir sin guardarlos?");

  const status: SaveStatus = error && (dirty || error.conflict) ? { phase: "error", ...error } : { phase: enabled && (dirty || saving) ? "guardando" : "guardado" };
  return { state, setState, flush, status, /** La próxima versión que mande el servidor reemplaza lo que hay en pantalla. */ replaceOnNextLoad: setTakeNext };
}
