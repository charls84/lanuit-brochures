"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { currentGuards, onGuardsChange, type LeaveGuard } from "@/lib/leave-guard";

type Ask = { guard: LeaveGuard; leave: () => void; stay: () => void };

/**
 * Pregunta antes de salir si hay algo sin guardar o una imagen subiendo. Cubre los enlaces, el botón Atrás del
 * navegador (o del celular) y Salir de la cuenta. Al cerrar o recargar la pestaña solo el navegador puede preguntar,
 * con su propio mensaje.
 */
export function LeaveDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Ya se decidió salir: no se vuelve a preguntar hasta llegar a otra pantalla. */
  const leaving = useRef(false);
  /**
   * El botón Atrás no se puede frenar. Por eso, con cambios pendientes, se agrega al historial una segunda entrada de
   * la misma pantalla: Atrás vuelve a la primera sin salir, y ahí se pregunta.
   */
  const armed = useRef<string | null>(null);
  const here = () => window.location.pathname + window.location.search;

  useEffect(() => {
    leaving.current = false;
    armed.current = null;
  }, [pathname]);

  const request = useCallback((leave: () => void, stay: () => void = () => {}) => {
    const pending = currentGuards();
    const guard = pending.find((g) => g.kind === "ocupado") ?? pending.at(-1);
    if (!guard || leaving.current) return leave();
    setError(null);
    setAsk({ guard, leave, stay });
  }, []);

  useEffect(() => {
    const arm = () => {
      if (armed.current !== null || leaving.current || currentGuards().length === 0) return;
      window.history.pushState(window.history.state, "", window.location.href);
      armed.current = here();
    };
    const onPop = () => {
      if (armed.current === null || armed.current !== here()) return;
      armed.current = null;
      if (leaving.current) return;
      const back = () => {
        const from = here();
        window.history.back();
        // Si la pantalla se abrió en una pestaña nueva no hay a dónde volver: se va a la lista.
        setTimeout(() => {
          if (here() === from) router.push(window.location.pathname.replace(/\/[^/]*$/, "") || "/");
        }, 500);
      };
      request(back, arm);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (!/^https?:$/.test(url.protocol)) return;
      const internal = url.origin === window.location.origin && !url.pathname.startsWith("/api/");
      if (internal && url.pathname === window.location.pathname && url.search === window.location.search) return; // anclas de la misma pantalla
      if (leaving.current || (currentGuards().length === 0 && armed.current === null)) return;
      e.preventDefault();
      e.stopPropagation();
      request(() => {
        if (!internal) return window.location.assign(url.href);
        const to = url.pathname + url.search + url.hash;
        // Reemplaza la entrada agregada, para que Atrás no tenga que pulsarse dos veces después.
        if (armed.current !== null) router.replace(to);
        else router.push(to);
      });
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (e.defaultPrevented || !form.getAttribute("action") || leaving.current || currentGuards().length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      request(() => form.submit());
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!leaving.current && currentGuards().length > 0) e.preventDefault();
    };

    const off = onGuardsChange(arm);
    arm();
    window.addEventListener("popstate", onPop);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      off();
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [router, request]);

  useEffect(() => {
    if (ask && !dialog.current?.open) dialog.current?.showModal();
    if (!ask && dialog.current?.open) dialog.current.close();
  }, [ask]);

  function stay() {
    const a = ask;
    setAsk(null);
    a?.stay();
  }
  function go() {
    const a = ask;
    setAsk(null);
    leaving.current = true;
    // Si al final no se cambia de pantalla (una descarga, por ejemplo), se vuelve a cuidar lo que se edite.
    setTimeout(() => (leaving.current = false), 4000);
    a?.leave();
  }
  async function save() {
    setSaving(true);
    setError(null);
    for (const g of currentGuards()) {
      const problem = g.kind === "cambios" ? await g.save().catch(() => "No pudimos guardar. Revisa tu conexión y vuelve a intentarlo.") : null;
      if (problem) {
        setError(problem);
        return setSaving(false);
      }
    }
    setSaving(false);
    go();
  }
  async function discard() {
    setSaving(true);
    for (const g of currentGuards()) if (g.kind === "cambios") await Promise.resolve(g.discard()).catch(() => {});
    setSaving(false);
    go();
  }

  const busy = ask?.guard.kind === "ocupado";
  return (
    <dialog
      ref={dialog}
      className="leave-dialog"
      aria-labelledby="leave-title"
      aria-describedby="leave-text"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) stay();
      }}
    >
      {ask && (
        <>
          <h2 id="leave-title">{ask.guard.title}</h2>
          <p id="leave-text">{ask.guard.text}</p>
          {error && (
            <p className="error-text small" role="alert">
              {error}
            </p>
          )}
          <div className="leave-actions">
            {busy ? (
              <>
                <button type="button" className="btn" onClick={stay} autoFocus>
                  Esperar a que termine
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    // Puede haber también cambios sin guardar: se preguntan enseguida.
                    const changes = currentGuards().findLast((g) => g.kind === "cambios");
                    if (changes) setAsk({ ...ask, guard: changes });
                    else go();
                  }}
                >
                  Salir sin la imagen
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn" disabled={saving} onClick={save} autoFocus>
                  {saving ? "Un momento…" : "Guardar y salir"}
                </button>
                <button type="button" className="btn ghost" disabled={saving} onClick={discard}>
                  Salir sin guardar
                </button>
                <button type="button" className="text-btn" disabled={saving} onClick={stay}>
                  Seguir editando
                </button>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
