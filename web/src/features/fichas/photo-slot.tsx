"use client";

import { uploadPresigned } from "@vercel/blob/client";
import { useRef, useState, useTransition } from "react";
import { removePhoto, registerPhoto } from "./actions";
import type { AssetView } from "./data";
import { PHOTO_LABELS, PHOTO_REQUIRED, type PhotoKind } from "@/lib/images/sizes";

const MAX_BYTES = 30 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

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

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setStatus({ kind: "error", message: "Ese archivo no es una imagen JPG, PNG o WebP." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setStatus({ kind: "error", message: "La imagen pesa más de 30 MB. Expórtala más liviana y vuelve a subirla." });
      return;
    }
    try {
      setStatus({ kind: "uploading", percent: 0 });
      const pathname = `fichas/${fichaId}/${kind}-${Date.now()}-original.${EXT[file.type]}`;
      const blob = await uploadPresigned(pathname, file, {
        access: "public",
        contentType: file.type,
        handleUploadUrl: "/api/subidas",
        clientPayload: JSON.stringify({ fichaId, kind }),
        onUploadProgress: ({ percentage }) => setStatus({ kind: "uploading", percent: Math.round(percentage) }),
      });
      setStatus({ kind: "processing" });
      const result = await registerPhoto({ fichaId, kind, url: blob.url });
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
        <input ref={input} id={inputId} type="file" accept={ALLOWED_TYPES.join(",")} hidden onChange={(e) => onFile(e.target.files?.[0])} />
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
        {status.kind === "processing" && "Preparando las versiones para el PDF y el link…"}
        {status.kind === "done" && <span className="ok-text">{status.message}</span>}
        {status.kind === "error" && <span className="error-text">{status.message}</span>}
      </p>
    </section>
  );
}
