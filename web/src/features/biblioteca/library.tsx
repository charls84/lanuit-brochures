"use client";

/* eslint-disable @next/next/no-img-element -- fotos ya optimizadas en el almacenamiento */
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { BrochureFrame, PageView } from "@/features/brochure/brochure-pages";
import { COMBOS } from "@/features/brochure/fonts";
import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { buildPages } from "@/features/brochure/pages";
import type { BrochureData, BrochureSettings } from "@/features/brochure/types";
import { MIN_SIZE, formatSize, orientationOf, photoFits } from "@/lib/images/sizes";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { registerLibraryPhoto, removeLibraryPhoto, renameLibraryPhoto } from "./actions";
import type { LibraryPhoto } from "./data";

type Filter = "todas" | "pagina" | "vertical" | "horizontal";
const FILTERS: Record<Filter, string> = { todas: "Todas", pagina: "Sirven para página completa", vertical: "Verticales", horizontal: "Horizontales" };

/** Nombre sugerido a partir del archivo: "showroom-bogota_2026.jpg" → "Showroom bogota 2026". */
function titleFromFile(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "";
}

function sizeOf(p: LibraryPhoto) {
  return p.width && p.height ? { width: p.width, height: p.height } : null;
}

export function Library({ photos, settings }: { photos: LibraryPhoto[]; settings: BrochureSettings }) {
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState<Filter>("todas");
  const [query, setQuery] = useState("");
  const [upload, setUpload] = useState<{ done: number; total: number; errors: string[] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<LibraryPhoto | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<TemplateKey>("galeria");
  const [messages, setMessages] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [pending, start] = useTransition();

  async function onFiles(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const errors: string[] = [];
    setUpload({ done: 0, total: files.length, errors });
    for (const [i, file] of files.entries()) {
      const problem = checkImageFile(file);
      if (problem) {
        errors.push(`${file.name}: ${problem}`);
      } else {
        try {
          const url = await uploadImage({ file, folder: "biblioteca/foto", payload: { target: "biblioteca", kind: "portada" }, onProgress: () => {} });
          const result = await registerLibraryPhoto({ url, title: titleFromFile(file.name) });
          if (!result.ok) errors.push(`${file.name}: ${result.message}`);
        } catch (e) {
          console.error(e);
          errors.push(`${file.name}: no se pudo subir. Revisa tu conexión.`);
        }
      }
      setUpload({ done: i + 1, total: files.length, errors: [...errors] });
    }
    if (input.current) input.current.value = "";
  }

  function rename(p: LibraryPhoto, title: string) {
    if ((p.title ?? "") === title.trim()) return;
    start(async () => {
      const r = await renameLibraryPhoto(p.id, title);
      setMessages((m) => ({ ...m, [p.id]: { ok: r.ok, text: r.message } }));
    });
  }

  function remove(p: LibraryPhoto) {
    start(async () => {
      const r = await removeLibraryPhoto(p.id);
      setMessages((m) => ({ ...m, [p.id]: { ok: r.ok, text: r.message } }));
    });
  }

  function openPreview(p: LibraryPhoto) {
    setPreview(p);
    requestAnimationFrame(() => dialog.current?.showModal());
  }

  const fold = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const shown = photos.filter((p) => {
    const size = sizeOf(p);
    if (query && !fold(p.title ?? "").includes(fold(query))) return false;
    if (filter === "pagina") return size ? photoFits(size).pagina : false;
    if (filter === "vertical") return size ? orientationOf(size) === "vertical" : false;
    if (filter === "horizontal") return size ? orientationOf(size) === "horizontal" : false;
    return true;
  });
  const count = (f: Filter) =>
    f === "todas" ? photos.length : photos.filter((p) => { const s = sizeOf(p); return s && (f === "pagina" ? photoFits(s).pagina : orientationOf(s) === f); }).length;

  // Portada de muestra con la foto elegida, en la plantilla elegida.
  const combo = COMBOS[TEMPLATES[previewTemplate].combo];
  const previewData: BrochureData | null = preview
    ? {
        id: "muestra", slug: "muestra", kind: "mensual", category: "apliques", clientName: null, period: new Date().toISOString().slice(0, 8) + "01",
        stockCutoff: null, template: previewTemplate, accent: "dorado", titleFont: combo.title, textFont: combo.text, showKicker: false, showDesigner: false, quote: null,
        settings, models: [], intro: null, index: null,
        cover: { image: { printUrl: preview.screenUrl, screenUrl: preview.screenUrl, width: preview.width, height: preview.height }, framing: { x: 50, y: 50, zoom: 1 } },
      }
    : null;
  const previewPages = previewData ? buildPages(previewData) : [];

  return (
    <div className="library">
      <section
        className={`card dropzone${dragging ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files); }}
        aria-labelledby="lib-subir"
      >
        <h2 id="lib-subir">Subir fotos</h2>
        <p className="muted small">
          Arrastra aquí una o varias fotos, o elígelas. Para portada y contraportada a página completa: al menos {formatSize(MIN_SIZE.portada)}, vertical. JPG, PNG o WebP, hasta 30 MB.
        </p>
        <div className="row">
          <input ref={input} type="file" multiple hidden accept={ALLOWED_IMAGE_TYPES.join(",")} onChange={(e) => onFiles(e.target.files)} aria-label="Fotos para la biblioteca" />
          <button type="button" className="btn" disabled={!!upload && upload.done < upload.total} onClick={() => input.current?.click()}>
            Elegir fotos
          </button>
          {upload && (
            <span className="small" role="status" aria-live="polite">
              {upload.done < upload.total ? `Subiendo ${upload.done + 1} de ${upload.total}…` : `Listo: ${upload.total - upload.errors.length} de ${upload.total} subidas.`}
            </span>
          )}
        </div>
        {upload && upload.errors.length > 0 && (
          <ul className="error-text small">
            {upload.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </section>

      <div className="filters">
        <nav className="filter" aria-label="Filtrar fotos">
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {FILTERS[f]} <span className="muted">{count(f)}</span>
            </button>
          ))}
        </nav>
        <label className="sr-only" htmlFor="lib-buscar">
          Buscar por nombre
        </label>
        <input id="lib-buscar" type="search" className="lib-search" placeholder="Buscar por nombre" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {photos.length === 0 ? (
        <p className="card muted">Todavía no hay fotos en la biblioteca. Sube las que quieras usar en portadas, contraportadas, introducciones e índices.</p>
      ) : shown.length === 0 ? (
        <p className="card muted">Ninguna foto coincide con el filtro.</p>
      ) : (
        <ul className="lib-grid">
          {shown.map((p) => {
            const size = sizeOf(p);
            const fits = size ? photoFits(size) : null;
            const msg = messages[p.id];
            return (
              <li key={p.id} className="card lib-card">
                <button type="button" className="lib-thumb" onClick={() => openPreview(p)} aria-label={`Ver ${p.title ?? "foto"} como portada`}>
                  <img src={p.screenUrl} alt="" loading="lazy" />
                </button>
                <input
                  className="lib-title"
                  defaultValue={p.title ?? ""}
                  placeholder="Sin nombre"
                  aria-label="Nombre de la foto"
                  onBlur={(e) => rename(p, e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                />
                {size && (
                  <span className="small muted">
                    {formatSize(size)} · {orientationOf(size)}
                  </span>
                )}
                {fits && (
                  <span className="chips">
                    {fits.pagina ? <span className="chip ok">Portada y contraportada</span> : <span className="chip warn">Pequeña para página completa</span>}
                    {!fits.pagina && fits.portadaParcial && <span className="chip ok">Portada Revista y Color</span>}
                    {fits.interior ? <span className="chip ok">Introducción e índice</span> : <span className="chip warn">Pequeña para introducción</span>}
                  </span>
                )}
                {p.usedIn.length > 0 && (
                  <span className="small muted">
                    Se usa en:{" "}
                    {p.usedIn.map((b, i) => (
                      <span key={b.id}>
                        {i > 0 && ", "}
                        <Link href={`/brochures/${b.id}`}>{b.title}</Link>
                      </span>
                    ))}
                  </span>
                )}
                <div className="row">
                  <button type="button" className="btn ghost small-btn" onClick={() => openPreview(p)}>
                    Ver como portada
                  </button>
                  <button type="button" className="btn ghost small-btn" disabled={pending} onClick={() => remove(p)}>
                    Quitar
                  </button>
                </div>
                {msg && (
                  <span className={`small ${msg.ok ? "ok-text" : "error-text"}`} role="status">
                    {msg.text}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <dialog ref={dialog} className="page-dialog" aria-label="Foto como portada" onClose={() => setPreview(null)} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        {preview && previewData && (
          <div className="lib-preview">
            <div className="filter" role="group" aria-label="Plantilla">
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => (
                <button key={t} type="button" aria-pressed={previewTemplate === t} onClick={() => setPreviewTemplate(t)}>
                  {TEMPLATES[t].name}
                </button>
              ))}
            </div>
            <div className="lib-preview-pages">
              <BrochureFrame b={previewData}>
                <PageView page={previewPages[0]} b={previewData} mode="screen" />
                <PageView page={previewPages[previewPages.length - 1]} b={previewData} mode="screen" />
              </BrochureFrame>
            </div>
            <p className="small lib-preview-note">Portada y contraportada con esta foto. El encuadre se ajusta en cada brochure.</p>
          </div>
        )}
        <button type="button" className="btn" onClick={() => dialog.current?.close()} autoFocus>
          Cerrar
        </button>
      </dialog>
    </div>
  );
}
