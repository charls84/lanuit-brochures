"use client";

import { useEffect, useRef, useState } from "react";

const PREFIX = "lanuit-respaldo:";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

type Stored<T> = { value: T; base: string; at: number };
export type Found<T> = { value: T; at: number; /** Lo guardado cambió después de este respaldo. */ stale: boolean };

function read<T>(key: string): Stored<T> | null {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as Stored<T> | null;
    return stored && Date.now() - stored.at < MAX_AGE ? stored : null;
  } catch {
    return null;
  }
}
function remove(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Navegación privada: no hay respaldo que borrar.
  }
}

/**
 * Última red de seguridad: lo que todavía no está en el servidor se copia en este navegador. Si la pestaña se cierra,
 * se cae la conexión o se vence la sesión, al volver se puede recuperar.
 * `base` identifica lo guardado de lo que se partió.
 */
export function useBackup<T>({ key, value, dirty, base }: { key: string; value: T; dirty: boolean; base: string }) {
  const [found, setFound] = useState<Found<T> | null>(null);
  const wasDirty = useRef(false);
  const now = useRef({ value, base });
  useEffect(() => {
    now.current = { value, base };
  });

  useEffect(() => {
    // Se lee después de pintar: el servidor no conoce lo que hay en el navegador.
    const timer = setTimeout(() => {
      const stored = read<T>(key);
      if (!stored || wasDirty.current) return;
      if (JSON.stringify(stored.value) === JSON.stringify(now.current.value)) return remove(key);
      setFound({ value: stored.value, at: stored.at, stale: stored.base !== now.current.base });
    }, 0);
    return () => clearTimeout(timer);
  }, [key]);

  useEffect(() => {
    if (dirty) {
      wasDirty.current = true;
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify({ value, base, at: Date.now() } satisfies Stored<T>));
      } catch {
        // Sin espacio o navegación privada: queda el guardado normal.
      }
    } else if (wasDirty.current) {
      wasDirty.current = false;
      remove(key);
    }
  }, [key, value, dirty, base]);

  return {
    found,
    /** Ya se resolvió (se recuperó, se descartó o se guardó todo). */
    clear: () => {
      setFound(null);
      remove(key);
    },
  };
}
