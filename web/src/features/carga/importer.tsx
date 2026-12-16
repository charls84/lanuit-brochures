"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useLeaveGuard } from "@/lib/leave-guard";
import { registerPhoto } from "@/features/fichas/actions";
import { registerBrandLogo } from "@/features/marcas/actions";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";
import { checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { ensureBrands, finishImport, importFicha, type BrandState } from "./actions";

type Kind = "ambiente" | "dibujo" | "producto";
type Entry = {
  id: string;
  category: (typeof CATEGORIES)[number];
  name: string;
  variant: string | null;
  brand: string | null;
  designer: string | null;
  body: string;
  images: Record<Kind, string | null>;
  source: string;
  flags: string[];
};
type Manifest = { version: number; fichas: Entry[]; marcas?: { name: string; logo: string }[] };
type Row = { id: string; label: string; state: "pendiente" | "cargando" | "creada" | "completada" | "existia" | "omitida" | "error"; detail?: string; href?: string };

const STATE_LABEL: Record<Row["state"], string> = {
  pendiente: "Pendiente",
  cargando: "Cargando…",
  creada: "Creada",
  completada: "Fotos completadas",
  existia: "Ya estaba",
  omitida: "Omitida",
  error: "Error",
};

/** Nombre del archivo sin carpetas: "imagenes/apliques-04-ambiente.png" → "apliques-04-ambiente.png". Los nombres del paquete son únicos. */
const baseName = (rel: string) => rel.split("/").pop() ?? rel;

/** Busca un archivo del paquete por su nombre entre los elegidos. */
function fileFinder(files: Map<string, File>) {
  return (rel: string | null | undefined) => (rel ? (files.get(baseName(rel)) ?? null) : null);
}

/** Todos los archivos de imagen que pide el manifiesto. */
function referenced(m: Manifest): string[] {
  return [...m.fichas.flatMap((f) => Object.values(f.images).filter((x): x is string => Boolean(x))), ...(m.marcas ?? []).map((x) => x.logo)];
}

export function Importer() {
  const input = useRef<HTMLInputElement>(null);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [files, setFiles] = useState<Map<string, File>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  useLeaveGuard(running ? { kind: "ocupado", title: "La carga todavía no termina", text: "Si sales ahora, se detiene. Lo que ya se cargó queda guardado." } : null);
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<string | null>(null);

  // Se pueden elegir la carpeta completa o los archivos en varias tandas: se van sumando.
  async function onFolder(list: FileList | null) {
    setError(null);
    setDone(false);
    const merged = new Map(files);
    for (const f of Array.from(list ?? [])) merged.set(f.name, f);
    setFiles(merged);
    if (input.current) input.current.value = "";
    const file = merged.get("manifiesto.json");
    if (!file) return setError("En esa carpeta no están los datos de las fichas (manifiesto.json).");
    try {
      const data = JSON.parse(await file.text()) as Manifest;
      if (!Array.isArray(data.fichas)) throw new Error("sin fichas");
      setManifest(data);
      setRows(data.fichas.map((f) => ({ id: f.id, label: `${f.name}${f.variant ? ` ${f.variant}` : ""} · ${CATEGORY_LABELS[f.category] ?? f.category}`, state: "pendiente" })));
    } catch {
      setError("No pudimos leer los datos de las fichas (manifiesto.json).");
    }
  }

  const update = (id: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  async function upload(file: File, folder: string, payload: Record<string, string>) {
    const problem = checkImageFile(file);
    if (problem) throw new Error(problem);
    return uploadImage({ file, folder, payload, onProgress: () => {} });
  }

  async function run() {
    if (!manifest) return;
    setRunning(true);
    setDone(false);
    const find = fileFinder(files);

    setPhase("Preparando las marcas…");
    const names = [...manifest.fichas.map((f) => f.brand).filter((b): b is string => Boolean(b)), ...(manifest.marcas ?? []).map((m) => m.name)];
    const brandResult = await ensureBrands(names);
    if (!brandResult.ok) {
      setError(brandResult.message);
      setRunning(false);
      return;
    }
    const byName = new Map<string, BrandState>(brandResult.brands.map((b) => [b.name.toLowerCase(), b]));

    setPhase("Subiendo los logos de las marcas que no tienen…");
    for (const m of manifest.marcas ?? []) {
      const brand = byName.get(m.name.toLowerCase());
      const file = find(m.logo);
      if (!brand || brand.hasLogo || !file) continue;
      try {
        const url = await upload(file, `marcas/${brand.id}/logo`, { brandId: brand.id, kind: "logo" });
        await registerBrandLogo({ brandId: brand.id, url });
      } catch (e) {
        console.error(e);
      }
    }

    setPhase("Cargando las fichas…");
    const queue = [...manifest.fichas];
    const worker = async () => {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        const e = entry;
        const brand = e.brand ? byName.get(e.brand.toLowerCase()) : undefined;
        if (!brand) {
          update(e.id, { state: "omitida", detail: "Falta la marca." });
          continue;
        }
        update(e.id, { state: "cargando" });
        try {
          const result = await importFicha({ name: e.name, variant: e.variant, brandId: brand.id, designer: e.designer, category: e.category, body: e.body });
          if (!result.ok) {
            update(e.id, { state: "error", detail: result.message });
            continue;
          }
          let uploaded = 0;
          const failed: string[] = [];
          for (const kind of result.missing) {
            const file = find(e.images[kind]);
            if (!file) continue;
            try {
              const url = await upload(file, `fichas/${result.id}/${kind}`, { fichaId: result.id, kind });
              const saved = await registerPhoto({ fichaId: result.id, kind, url });
              if (saved.ok) uploaded++;
              else failed.push(kind);
            } catch (err) {
              console.error(err);
              failed.push(kind);
            }
          }
          const state: Row["state"] = result.created ? "creada" : uploaded > 0 ? "completada" : "existia";
          const parts = [uploaded ? `${uploaded} ${uploaded === 1 ? "foto" : "fotos"}` : "", failed.length ? `no se pudo subir: ${failed.join(", ")}` : "", e.flags.length ? `revisar: ${e.flags.join("; ")}` : ""].filter(Boolean);
          update(e.id, { state: failed.length ? "error" : state, detail: parts.join(" · "), href: `/fichas/${result.id}` });
        } catch (err) {
          console.error(err);
          update(e.id, { state: "error", detail: "Se cortó la conexión. Vuelve a cargar: lo que ya entró no se duplica." });
        }
      }
    };
    // Tres fichas a la vez: más rápido sin saturar el procesamiento de fotos.
    await Promise.all([worker(), worker(), worker()]);
    await finishImport();
    setPhase(null);
    setRunning(false);
    setDone(true);
  }

  const count = (state: Row["state"]) => rows.filter((r) => r.state === state).length;
  const finished = rows.filter((r) => !["pendiente", "cargando"].includes(r.state)).length;
  const flagged = manifest?.fichas.filter((f) => f.flags.length).length ?? 0;
  const noBrand = manifest?.fichas.filter((f) => !f.brand) ?? [];
  const wanted = manifest ? referenced(manifest) : [];
  const imagesWanted = wanted.length;
  const imagesFound = wanted.filter((w) => files.has(baseName(w))).length;

  return (
    <div className="importer">
      <section className="card form">
        <h2>1. Elige la carpeta</h2>
        <p className="help">La que tiene los datos de las fichas (manifiesto.json), las fotos y los logos.</p>
        <div className="row">
          <input
            ref={input}
            type="file"
            hidden
            multiple
            onChange={(e) => onFolder(e.target.files)}
            aria-label="Carpeta con las fichas"
            {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
          />
          <button type="button" className="btn ghost" disabled={running} onClick={() => input.current?.click()}>
            {manifest ? "Agregar archivos" : "Elegir carpeta"}
          </button>
          {manifest && (
            <span className="small">
              {manifest.fichas.length} fichas · {imagesFound} de {imagesWanted} imágenes encontradas
            </span>
          )}
        </div>
        {error && (
          <p className="error-text small" role="alert">
            {error}
          </p>
        )}
      </section>

      {manifest && (
        <section className="card form">
          <h2>2. Revisa y carga</h2>
          <ul className="import-summary">
            {CATEGORIES.map((c) => (
              <li key={c}>
                {CATEGORY_LABELS[c]}: <strong>{manifest.fichas.filter((f) => f.category === c).length}</strong>
              </li>
            ))}
          </ul>
          <p className="help">
            Las fichas que ya existen (mismo nombre, variante y tipo) no se duplican ni se cambian: solo se les suben las fotos que les falten.
            {flagged > 0 && ` ${flagged} fichas traen avisos para revisar después en su ficha.`}
          </p>
          {imagesFound < imagesWanted && (
            <p className="notice-box small">
              Faltan {imagesWanted - imagesFound} de {imagesWanted} imágenes. Agrégalas con Agregar archivos, o carga igual: esas fichas quedan sin esas fotos.
            </p>
          )}
          {noBrand.length > 0 && (
            <p className="notice-box small">
              {noBrand.length === 1 ? "Una ficha no tiene marca" : `${noBrand.length} fichas no tienen marca`} y se omitirá{noBrand.length === 1 ? "" : "n"}: {noBrand.map((f) => f.name).join(", ")}.
            </p>
          )}
          <div className="row">
            <button type="button" className="btn" disabled={running} onClick={run}>
              {running ? "Cargando…" : done ? "Volver a cargar" : "Cargar fichas"}
            </button>
            {(running || done) && (
              <span className="small" role="status" aria-live="polite">
                {phase ?? (done ? "Listo." : "")} {finished} de {rows.length}
              </span>
            )}
          </div>
          {(running || done) && <progress className="import-progress" max={rows.length} value={finished} aria-label="Avance de la carga" />}
          {done && (
            <p className="small">
              Creadas: <strong>{count("creada")}</strong> · Fotos completadas: <strong>{count("completada")}</strong> · Ya estaban: <strong>{count("existia")}</strong> · Omitidas:{" "}
              <strong>{count("omitida")}</strong> · Con error: <strong>{count("error")}</strong>. <Link href="/fichas">Ir a fichas</Link>
            </p>
          )}
        </section>
      )}

      {rows.length > 0 && (
        <ul className="list card import-rows">
          {rows.map((r) => (
            <li key={r.id} className={`import-row ${r.state}`}>
              <span>{r.href ? <Link href={r.href}>{r.label}</Link> : r.label}</span>
              <span className={`chip ${r.state === "error" || r.state === "omitida" ? "warn" : r.state === "creada" || r.state === "completada" ? "ok" : ""}`}>{STATE_LABEL[r.state]}</span>
              {r.detail && <span className="small muted import-detail">{r.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
