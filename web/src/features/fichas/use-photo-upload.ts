"use client";

import { useRef, useState, useTransition } from "react";
import type { PhotoFormat, PhotoKind } from "@/lib/images/sizes";
import { useUploadGuard } from "@/lib/leave-guard";
import { checkImageFile, uploadImage } from "@/lib/storage/upload-client";
import { registerPhoto, removePhoto } from "./actions";

export type UploadStatus = { kind: "idle" } | { kind: "uploading"; percent: number } | { kind: "processing" } | { kind: "error" | "done"; message: string };

/** Subir, cambiar o quitar una imagen de la ficha. Se guarda apenas se sube. */
export function usePhotoUpload({ fichaId, kind }: { fichaId: string; kind: PhotoKind | PhotoFormat }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<UploadStatus>({ kind: "idle" });
  const [removing, startRemove] = useTransition();
  const uploading = status.kind === "uploading" || status.kind === "processing";
  useUploadGuard(uploading);

  async function upload(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return setStatus({ kind: "error", message: problem });
    try {
      setStatus({ kind: "uploading", percent: 0 });
      const url = await uploadImage({ file, folder: `fichas/${fichaId}/${kind}`, payload: { fichaId, kind }, onProgress: (percent) => setStatus({ kind: "uploading", percent }) });
      setStatus({ kind: "processing" });
      const result = await registerPhoto({ fichaId, kind, url });
      setStatus({ kind: result.ok ? "done" : "error", message: result.message });
    } catch (error) {
      console.error(error);
      setStatus({ kind: "error", message: "No pudimos subir la foto. Revisa tu conexión y vuelve a intentarlo." });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  function remove() {
    startRemove(async () => {
      const result = await removePhoto({ fichaId, kind });
      setStatus({ kind: result.ok ? "done" : "error", message: result.message });
    });
  }

  return { input, status, upload, remove, removing, busy: uploading || removing };
}
