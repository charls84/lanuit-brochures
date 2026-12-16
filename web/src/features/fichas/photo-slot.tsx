"use client";

import { useRef, useState, useTransition } from "react";
import { removePhoto, registerPhoto } from "./actions";
import type { AssetView } from "./data";
import { PHOTO_LABELS, PHOTO_REQUIRED, type PhotoKind } from "@/lib/images/sizes";
import { useUploadGuard } from "@/lib/leave-guard";
import { ALLOWED_IMAGE_TYPES, checkImageFile, uploadImage } from "@/lib/storage/upload-client";

type Status = { kind: "idle" } | { kind: "uploading"; percent: number } | { kind: "processing" } | { kind: "error" | "done"; message: string };

export function PhotoSlot({
  fichaId,
  kind,
  asset,
  children,
}: {
  fichaId: string;
  kind: PhotoKind;
  asset: AssetView | null;
  /** Medidas y avisos, calculados en el servidor. */
  children?: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [removing, startRemove] = useTransition();
  const busy = status.kind === "uploading" || status.kind === "processing" || removing;
  const inputId = `file-${kind}`;
  useUploadGuard(status.kind === "uploading" || status.kind === "processing");

  async function onFile(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) {
      setStatus({ kind: "error", message: problem });
      return;
    }
    try {
      setStatus({ kind: "uploading", percent: 0 });
      const url = await uploadImage({
        file,
        folder: `fichas/${fichaId}/${kind}`,
        payload: { fichaId, kind },
        onProgress: (percent) => setStatus({ kind: "uploading", percent }),
      });
      setStatus({ kind: "processing" });
      const result = await registerPhoto({ fichaId, kind, url });
      setStatus(result.ok ? { kind: "done", message: result.message } : { kind: "error", message: result.message });
    } catch (error) {
      console.error(error);
      setStatus({ kind: "error", message: "No pudimos subir la foto. Revisa tu conexión y vuelve a intentarlo." });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  function onRemove() {
    startRemove(async () => {
      const result = await removePhoto({ fichaId, kind });
      setStatus(result.ok ? { kind: "done", message: result.message } : { kind: "error", message: result.message });
    });
  }

  return (
    <section className="card slot" aria-labelledby={`${inputId}-title`}>
      <div className="row between">
        <h2 id={`${inputId}-title`}>
          {PHOTO_LABELS[kind]}
          {!PHOTO_REQUIRED[kind] && <span className="muted small"> (opcional)</span>}
        </h2>
        {asset ? <span className="chip ok">Cargada</span> : <span className={`chip ${PHOTO_REQUIRED[kind] ? "warn" : ""}`}>Sin cargar</span>}
      </div>

      <div className={`thumb ${kind}`}>
        {asset ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de una foto ya optimizada en el almacenamiento
          <img src={asset.screenUrl} alt={`${PHOTO_LABELS[kind]} cargada`} />
        ) : (
          <span className="muted small">Todavía no hay imagen.</span>
        )}
      </div>

      {children}

      <div className="row">
        <input ref={input} id={inputId} type="file" accept={ALLOWED_IMAGE_TYPES.join(",")} hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
          {asset ? "Cambiar imagen" : "Subir imagen"}
        </button>
        {asset && !PHOTO_REQUIRED[kind] && (
          <button type="button" className="btn ghost" disabled={busy} onClick={onRemove}>
            {removing ? "Quitando…" : "Quitar"}
          </button>
        )}
      </div>

      <p role="status" aria-live="polite" className="small">
        {status.kind === "uploading" && `Subiendo imagen… ${status.percent} %`}
        {status.kind === "processing" && "Preparando la imagen…"}
        {status.kind === "done" && <span className="ok-text">{status.message}</span>}
        {status.kind === "error" && <span className="error-text">{status.message}</span>}
      </p>
    </section>
  );
}
