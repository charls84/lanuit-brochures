"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_TRACK, READER_OPENED, TRACKS, TRACK_KEYS, trackUrl, type TrackKey } from "@/features/brochure/music";

/** Volumen para escuchar las opciones aquí: más alto que al hojear, para compararlas bien. */
const LISTEN_VOLUME = 0.5;

/** Música del brochure: si lleva, cuál, y un botón para oír cada una antes de elegir. */
export function MusicCard({ value, onChange }: { value: TrackKey | null; onChange: (music: TrackKey | null) => void }) {
  // Al apagar y volver a encender se conserva la que estaba elegida.
  const [last, setLast] = useState<TrackKey>(value ?? DEFAULT_TRACK);
  const [playing, setPlaying] = useState<TrackKey | null>(null);
  const [failed, setFailed] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  function stop() {
    audio.current?.pause();
    audio.current = null;
    setPlaying(null);
  }
  function listen(key: TrackKey) {
    const same = playing === key;
    stop();
    setFailed(false);
    if (same) return;
    const a = new Audio(trackUrl(key));
    a.volume = LISTEN_VOLUME;
    const finish = (error: boolean) => {
      if (audio.current !== a) return;
      audio.current = null;
      setPlaying(null);
      setFailed(error);
    };
    a.addEventListener("ended", () => finish(false));
    a.addEventListener("error", () => finish(true));
    audio.current = a;
    setPlaying(key);
    void a.play().catch(() => finish(true));
  }

  useEffect(() => {
    // Al cambiar de paso, de pestaña o abrir Hojear, no debe seguir sonando.
    const onHide = () => document.visibilityState === "hidden" && stop();
    document.addEventListener("visibilitychange", onHide);
    document.addEventListener(READER_OPENED, stop);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener(READER_OPENED, stop);
      stop();
    };
  }, []);

  return (
    <section className="card form" aria-labelledby="b-musica">
      <div className="music-head">
        <div>
          <h2 id="b-musica">Música</h2>
          <p className="help" id="b-musica-ayuda">
            Suena suave al hojear. El cliente puede cambiar el volumen o apagarla. El PDF no lleva música.
          </p>
        </div>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-labelledby="b-musica"
          aria-describedby="b-musica-ayuda"
          checked={value !== null}
          onChange={(e) => {
            if (!e.target.checked) stop();
            onChange(e.target.checked ? last : null);
          }}
        />
      </div>
      {value !== null && (
        <fieldset className="field music-list">
          <legend>Elige la pista</legend>
          {TRACK_KEYS.map((key) => (
            <div key={key} className={`music-row${value === key ? " on" : ""}`}>
              <label>
                <input
                  type="radio"
                  name="musica"
                  checked={value === key}
                  onChange={() => {
                    setLast(key);
                    onChange(key);
                  }}
                />
                <span>
                  <strong>{TRACKS[key].name}</strong>
                  <span className="small muted">{TRACKS[key].about}</span>
                </span>
              </label>
              <button type="button" className="btn ghost small-btn" onClick={() => listen(key)} aria-label={`${playing === key ? "Detener" : "Escuchar"} ${TRACKS[key].name}`}>
                {playing === key ? "Detener" : "Escuchar"}
              </button>
            </div>
          ))}
          {failed && (
            <p className="help warn" role="status">
              No se pudo reproducir la pista. Revisa tu conexión e inténtalo de nuevo.
            </p>
          )}
        </fieldset>
      )}
    </section>
  );
}
