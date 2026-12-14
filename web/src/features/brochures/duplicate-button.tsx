"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { duplicateBrochure } from "./actions";

/** "Duplicar para enero": copia modelos, orden y diseño en un borrador del mes siguiente. */
export function DuplicateButton({ id, nextMonth }: { id: string; nextMonth: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="btn ghost"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await duplicateBrochure(id);
            if (result.ok) router.push(`/brochures/${result.id}`);
            else setError(result.message);
          })
        }
      >
        {pending ? "Duplicando…" : `Duplicar para ${nextMonth.toLowerCase()}`}
      </button>
      {error && (
        <span className="small error-text" role="status">
          {error}
        </span>
      )}
    </>
  );
}
