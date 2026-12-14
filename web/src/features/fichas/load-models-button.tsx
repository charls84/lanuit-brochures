"use client";

import { useActionState } from "react";
import { loadSampleModels, type ActionResult } from "./actions";

export function LoadModelsButton() {
  const [result, run, pending] = useActionState<ActionResult | null>(async () => loadSampleModels(), null);
  return (
    <form action={run} className="row">
      <button className="btn" type="submit" disabled={pending}>
        {pending ? "Cargando modelos…" : "Cargar los 5 modelos"}
      </button>
      {result && (
        <span role="status" className={`small ${result.ok ? "ok-text" : "error-text"}`}>
          {result.message}
        </span>
      )}
    </form>
  );
}
