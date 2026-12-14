import type { AssetView } from "./data";
import { MIN_SIZE, formatSize, isLargeEnough, minimumFor, orientationOf, type PhotoKind } from "@/lib/images/sizes";

/** Medidas de la imagen cargada, medida mínima y aviso si es pequeña. Solo informa: no bloquea. */
export function PhotoInfo({ kind, asset, zoom = 1 }: { kind: PhotoKind; asset: AssetView | null; zoom?: number }) {
  const size = asset?.width && asset.height ? { width: asset.width, height: asset.height } : null;
  const min = minimumFor(kind, size ?? undefined);

  if (!size) {
    return (
      <div className="info small muted">
        {kind === "ambiente" ? (
          <>
            <p>Mínimo para la plantilla Galería: {formatSize(MIN_SIZE.ambienteVertical)} si es vertical, o {formatSize(MIN_SIZE.ambienteHorizontal)} si es horizontal.</p>
            <p>El diseño de la página se elige solo según la forma de la foto: vertical va a la derecha, horizontal va arriba.</p>
          </>
        ) : (
          <p>Mínimo: {formatSize(min)}.</p>
        )}
      </div>
    );
  }

  const ok = isLargeEnough(size, min, kind === "ambiente" ? zoom : 1);
  const fullPage = kind === "ambiente" ? isLargeEnough(size, MIN_SIZE.paginaCompleta, zoom) : true;

  return (
    <div className="info small">
      <p>
        Mide {formatSize(size)}
        {kind === "ambiente" && <> · foto {orientationOf(size)}, va {orientationOf(size) === "horizontal" ? "arriba del texto" : "a la derecha del texto"}</>}.
      </p>
      {ok ? (
        <p className="ok-text">Alcanza para la plantilla Galería (mínimo {formatSize(min)}).</p>
      ) : (
        <div className="notice-box" role="status">
          <strong>La imagen es pequeña.</strong> Se verá borrosa en el brochure. Sube una de al menos {formatSize(min)}.
        </div>
      )}
      {kind === "ambiente" && !fullPage && (
        <p className="muted">Para usarla a página completa (modelo destacado) necesita {formatSize(MIN_SIZE.paginaCompleta)}.</p>
      )}
    </div>
  );
}
