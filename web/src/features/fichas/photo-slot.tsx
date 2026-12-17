"use client";

/* eslint-disable @next/next/no-img-element -- miniaturas de fotos ya optimizadas en el almacenamiento */
import type { ReactNode } from "react";
import { PHOTO_LABELS, PHOTO_REQUIRED, type PhotoFormat, type PhotoKind } from "@/lib/images/sizes";
import { ALLOWED_IMAGE_TYPES } from "@/lib/storage/upload-client";
import type { AssetView } from "./data";
import { usePhotoUpload, type UploadStatus } from "./use-photo-upload";

export function UploadMessage({ status }: { status: UploadStatus }) {
  return (
    <p role="status" aria-live="polite" className="small upload-message">
      {status.kind === "uploading" && `Subiendo imagen… ${status.percent} %`}
      {status.kind === "processing" && "Preparando la imagen…"}
      {status.kind === "done" && <span className="ok-text">{status.message}</span>}
      {status.kind === "error" && <span className="error-text">{status.message}</span>}
    </p>
  );
}

/** Botones para subir, cambiar o quitar una imagen, con su avance. */
export function PhotoButtons({ fichaId, kind, label, removeLabel, primary = false }: { fichaId: string; kind: PhotoKind | PhotoFormat; label: string; /** Sin esto, no se puede quitar. */ removeLabel?: string; primary?: boolean }) {
  const { input, status, upload, remove, removing, busy } = usePhotoUpload({ fichaId, kind });
  return (
    <>
      <div className="row">
        <input ref={input} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden aria-label={label} onChange={(e) => upload(e.target.files?.[0])} />
        <button type="button" className={primary ? "btn" : "btn ghost"} disabled={busy} onClick={() => input.current?.click()}>
          {label}
        </button>
        {removeLabel && (
          <button type="button" className="btn ghost" disabled={busy} onClick={remove}>
            {removing ? "Quitando…" : removeLabel}
          </button>
        )}
      </div>
      <UploadMessage status={status} />
    </>
  );
}

/** Una de las imágenes opcionales de la ficha: el dibujo de dimensiones o la foto de producto. */
export function PhotoSlot({ fichaId, kind, asset, children }: { fichaId: string; kind: PhotoKind; asset: AssetView | null; children?: ReactNode }) {
  return (
    <section className="card slot" aria-labelledby={`slot-${kind}`}>
      <div className="row between">
        <h2 id={`slot-${kind}`}>
          {PHOTO_LABELS[kind]}
          {!PHOTO_REQUIRED[kind] && <span className="muted small"> (opcional)</span>}
        </h2>
        {asset ? <span className="chip ok">Cargada</span> : <span className={`chip ${PHOTO_REQUIRED[kind] ? "warn" : ""}`}>Sin cargar</span>}
      </div>
      <div className={`thumb ${kind}`}>{asset ? <img src={asset.screenUrl} alt={`${PHOTO_LABELS[kind]} cargada`} /> : <span className="muted small">Todavía no hay imagen.</span>}</div>
      {children}
      <PhotoButtons fichaId={fichaId} kind={kind} label={asset ? "Cambiar imagen" : "Subir imagen"} removeLabel={asset && !PHOTO_REQUIRED[kind] ? "Quitar" : undefined} primary={!asset} />
    </section>
  );
}
