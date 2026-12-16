import { TEMPLATES, type TemplateKey } from "@/features/brochure/look";
import { modelFraming } from "@/features/brochure/pages";
import type { BrochureModel } from "@/features/brochure/types";
import { ambientBox, isLargeEnough, visibleShare, type AmbientPlace, type Size } from "@/lib/images/sizes";
import { PagePreview } from "./page-preview";

type Place = TemplateKey | "destacado";
const PLACES: { key: Place; name: string; frame: AmbientPlace }[] = [
  ...(Object.keys(TEMPLATES) as TemplateKey[]).map((key) => ({ key, name: TEMPLATES[key].name, frame: key === "revista" ? ("revista" as const) : ("galeria" as const) })),
  { key: "destacado", name: "Destacado", frame: "destacado" },
];
/** Si se ve menos de la mitad de la foto, conviene revisar que la lámpara no quede cortada. */
const LITTLE = 0.5;

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0]);

/** Cómo queda la foto de ambiente en cada plantilla, con el recorte real, y para cuáles alcanza su tamaño. */
export function PhotoFit({ model, size, category, selected, onSelect }: { model: BrochureModel; size: Size; category: string; selected: TemplateKey; onSelect: (t: TemplateKey) => void }) {
  const places = PLACES.map((p) => {
    const box = ambientBox(p.frame, size);
    const zoom = (p.key === "destacado" ? model.framing : modelFraming(model, p.key)).zoom;
    return { ...p, sharp: isLargeEnough(size, box, zoom), share: visibleShare(size, box, zoom) };
  });
  const sharp = places.filter((p) => p.sharp).map((p) => p.name);
  const blurry = places.filter((p) => !p.sharp).map((p) => p.name);

  return (
    <section className="card" aria-labelledby="foto-plantillas">
      <h2 id="foto-plantillas">Así queda en cada plantilla</h2>
      <p className={blurry.length ? "small" : "small ok-text"} role="status">
        {blurry.length === 0
          ? "El tamaño alcanza para todas."
          : sharp.length === 0
            ? "La foto es pequeña: se puede ver borrosa en todas."
            : `El tamaño alcanza para ${list(sharp)}. Se puede ver borrosa en ${list(blurry)}.`}
      </p>
      <ul className="photo-fit">
        {places.map((p) => {
          const preview = <PagePreview model={model} category={category} showExtras={false} template={p.key === "destacado" ? "galeria" : p.key} combo={p.key === "destacado" ? "clasica" : TEMPLATES[p.key].combo} featured={p.key === "destacado"} />;
          const text = (
            <>
              <strong>{p.name}</strong>
              <span className={p.sharp ? "muted" : "warn-text"}>{p.sharp ? "Nítida" : "Borrosa"}</span>
              <span className={p.share < LITTLE ? "warn-text" : "muted"}>Se ve el {Math.round(p.share * 100)} %</span>
            </>
          );
          return (
            <li key={p.key}>
              {p.key === "destacado" ? (
                <div className="fit-item">
                  <span className="template-mini" aria-hidden>
                    {preview}
                  </span>
                  {text}
                </div>
              ) : (
                <button type="button" className="fit-item" aria-pressed={selected === p.key} onClick={() => onSelect(p.key as TemplateKey)}>
                  <span className="template-mini" aria-hidden>
                    {preview}
                  </span>
                  {text}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="help">
        {places.some((p) => p.share < LITTLE) && "Donde se ve menos de la mitad de la foto, revisa que la lámpara no quede cortada. "}
        Elige una plantilla para verla al lado y ajustar el encuadre. Destacado es la foto a página completa.
      </p>
    </section>
  );
}
