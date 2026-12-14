"use client";

import { useState, useTransition } from "react";
import { createBrand } from "./actions";

export function AddBrandForm() {
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await createBrand(name);
          setMessage({ ok: result.ok, text: result.message });
          if (result.ok) setName("");
        });
      }}
    >
      <label htmlFor="nueva-marca" className="sr-only">
        Nombre de la marca
      </label>
      <input id="nueva-marca" placeholder="Nombre de la marca" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit" className="btn" disabled={pending || !name.trim()}>
        {pending ? "Agregando…" : "Agregar marca"}
      </button>
      <span role="status" aria-live="polite" className={`small ${message ? (message.ok ? "ok-text" : "error-text") : ""}`}>
        {message?.text}
      </span>
    </form>
  );
}
