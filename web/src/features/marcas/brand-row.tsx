"use client";

import { useRef, useState, useTransition } from "react";
import type { BrandView } from "@/features/fichas/data";
import { useUploadGuard } from "@/lib/leave-guard";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { deleteBrand, registerBrandLogo, removeBrandLogo } from "./actions";

type Status = { kind: "idle" } | { kind: "uploading"; percent: number } | { kind: "processing" } | { kind: "error" | "done"; message: string };

/** Una marca: su logo (subir, cambiar, quitar) y borrarla si no tiene fichas. */
export function BrandRow({ brand }: { brand: BrandView }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy = pending || status.kind === "uploading" || status.kind === "processing";

  useUploadGuard(status.kind === "uploading" || status.kind === "processing");

  async function onFile(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return setStatus({ kind: "error", message: problem });
    try {
      setStatus({ kind: "uploading", percent: 0 });
      const url = await uploadImage({ file, folder: `marcas/${brand.id}/logo`, payload: { brandId: brand.id, kind: "logo" }, onProgress: (percent) => setStatus({ kind: "uploading", percent }) });
      setStatus({ kind: "processing" });
      const result = await registerBrandLogo({ brandId: brand.id, url });
      setStatus({ kind: result.ok ? "done" : "error", message: result.message });
    } catch (error) {
      console.error(error);
      setStatus({ kind: "error", message: "No pudimos subir el logo. Revisa tu conexión y vuelve a intentarlo." });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  const run = (action: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const result = await action();
      setStatus({ kind: result.ok ? "done" : "error", message: result.message });
      setConfirmDelete(false);
    });

  return (
    <li className="brand-row">
      <div className="brand-logo">
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo ya optimizado en el almacenamiento
          <img src={brand.logo.screenUrl} alt={`Logo de ${brand.name}`} />
        ) : (
          <span className="small muted">Sin logo</span>
        )}
      </div>
      <div className="list-main">
        <strong>{brand.name}</strong>
        <span className="small muted">
          {brand.fichas === 0 ? "Sin fichas" : `${brand.fichas} ${brand.fichas === 1 ? "ficha" : "fichas"}`}
          {brand.logo?.width && brand.logo.height ? ` · logo de ${brand.logo.width} × ${brand.logo.height} px` : ""}
        </span>
        <span role="status" aria-live="polite" className="small">
          {status.kind === "uploading" && `Subiendo logo… ${status.percent} %`}
          {status.kind === "processing" && "Preparando el logo…"}
          {status.kind === "done" && <span className="ok-text">{status.message}</span>}
          {status.kind === "error" && <span className="error-text">{status.message}</span>}
        </span>
      </div>
      <div className="row">
        <input ref={input} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label={`Logo de ${brand.name}`} />
        <button type="button" className="btn ghost" disabled={busy} onClick={() => input.current?.click()}>
          {brand.logo ? "Cambiar logo" : "Subir logo"}
        </button>
        {brand.logo && (
          <button type="button" className="btn ghost" disabled={busy} onClick={() => run(() => removeBrandLogo(brand.id))}>
            Quitar logo
          </button>
        )}
        {brand.fichas === 0 &&
          (confirmDelete ? (
            <>
              <button type="button" className="btn danger" disabled={busy} onClick={() => run(() => deleteBrand(brand.id))}>
                Sí, borrar {brand.name}
              </button>
              <button type="button" className="btn ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setConfirmDelete(true)}>
              Borrar marca
            </button>
          ))}
      </div>
    </li>
  );
}
