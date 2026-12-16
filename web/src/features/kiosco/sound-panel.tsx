import { TRACKS, type SoundSettings } from "./sound";

/** Panel de sonido del lector: música, pista, volumen y paso de la página. */
export function SoundPanel({ settings, failed, onChange }: { settings: SoundSettings; failed: boolean; onChange: (change: Partial<SoundSettings>) => void }) {
  return (
    <div className="sound-panel" role="group" aria-label="Opciones de sonido">
      <label className="sound-switch">
        <span>Música de fondo</span>
        <input type="checkbox" role="switch" checked={settings.music} onChange={(e) => onChange({ music: e.target.checked })} />
      </label>
      <fieldset className="sound-tracks">
        <legend className="sr-only">Pista</legend>
        {TRACKS.map((t) => (
          <label key={t.key} className={settings.music && settings.track === t.key ? "on" : undefined}>
            {/* Elegir una pista también enciende la música. */}
            <input type="radio" name="pista" checked={settings.music && settings.track === t.key} onChange={() => onChange({ track: t.key, music: true })} />
            <span>
              <strong>{t.name}</strong>
              <small>{t.about}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {failed && settings.music && (
        <p className="sound-error" role="status">
          No se pudo cargar la música. Revisa tu conexión y elige la pista otra vez.
        </p>
      )}
      <label className="sound-volume">
        <span>Volumen</span>
        <output>{settings.volume} %</output>
        <input type="range" min={0} max={100} step={5} value={settings.volume} aria-valuetext={`${settings.volume} %`} style={{ "--fill": `${settings.volume}%` } as React.CSSProperties} onChange={(e) => onChange({ volume: Number(e.target.value) })} />
      </label>
      <label className="sound-switch">
        <span>Sonido al pasar la página</span>
        <input type="checkbox" role="switch" checked={settings.effects} onChange={(e) => onChange({ effects: e.target.checked })} />
      </label>
    </div>
  );
}
