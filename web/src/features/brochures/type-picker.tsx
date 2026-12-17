"use client";

import { joinTypes, typesOf } from "@/features/brochure/pages";
import { CATEGORIES } from "@/lib/db/schema";
import { CATEGORY_LABELS } from "@/lib/db/validation";

/** Uno o varios tipos de luminaria. Siempre queda al menos uno. */
export function TypePicker({ value, onChange }: { value: string; onChange: (category: string) => void }) {
  const types = typesOf(value);
  return (
    <fieldset className="field">
      <legend>Tipos de luminaria</legend>
      <div className="pills">
        {CATEGORIES.map((c) => {
          const on = types.includes(c);
          return (
            <label key={c} className={on ? "on" : undefined}>
              <input type="checkbox" checked={on} disabled={on && types.length === 1} onChange={() => onChange(joinTypes(on ? types.filter((t) => t !== c) : [...types, c]))} />
              {CATEGORY_LABELS[c]}
            </label>
          );
        })}
      </div>
      <span className="help">{types.length > 1 ? "El índice se arma por tipo. El título de la portada se puede cambiar después." : "Puedes elegir varios."}</span>
    </fieldset>
  );
}
