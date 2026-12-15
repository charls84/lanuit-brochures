"use client";

export type FacetOption = { value: string; label: string };

/** Para buscar sin importar tildes ni mayúsculas. */
export const fold = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Filtro desplegable con la cantidad de cada opción. Las cantidades tienen en cuenta los otros filtros,
 * y las opciones que quedarían en cero no aparecen.
 */
export function FacetSelect({ label, all, value, options, count, onChange }: { label: string; /** Opción sin filtrar: "Todas las marcas". */ all: string; value: string; options: FacetOption[]; count: (value: string) => number; onChange: (value: string) => void }) {
  const shown = options.map((o) => ({ ...o, n: count(o.value) })).filter((o) => o.n > 0 || o.value === value);
  return (
    <select className={`facet${value ? " on" : ""}`} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {shown.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label} ({o.n})
        </option>
      ))}
    </select>
  );
}

/** Opciones únicas y en orden alfabético a partir de una lista. */
export function uniqueOptions<T>(list: T[], pick: (item: T) => string): FacetOption[] {
  return [...new Set(list.map(pick))].sort((a, b) => a.localeCompare(b, "es")).map((v) => ({ value: v, label: v }));
}
