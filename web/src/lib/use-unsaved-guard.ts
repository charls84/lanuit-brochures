"use client";

import { useEffect } from "react";

/**
 * Avisa antes de perder cambios sin guardar: al cerrar o recargar la pestaña y al pulsar
 * cualquier enlace que lleve a otra pantalla de la aplicación.
 */
export function useUnsavedGuard(unsaved: boolean, message = "Tienes cambios sin guardar. ¿Salir sin guardarlos?") {
  useEffect(() => {
    if (!unsaved) return;

    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();

    // Los enlaces internos no disparan "beforeunload": se interceptan antes de que naveguen.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      const samePage = url.origin === window.location.origin && url.pathname === window.location.pathname && url.search === window.location.search;
      if (samePage) return; // anclas dentro de la misma pantalla
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [unsaved, message]);
}
