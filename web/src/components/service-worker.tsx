"use client";

import { useEffect } from "react";

/** Registra public/sw.js para la aplicación instalada. No en el link del cliente ni en la vista de impresión. */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || /^\/(b|print)\//.test(location.pathname)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Sin service worker la aplicación funciona igual; solo no muestra el aviso sin conexión.
    });
  }, []);
  return null;
}
