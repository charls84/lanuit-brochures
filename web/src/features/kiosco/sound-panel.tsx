import { TRACKS, type TrackKey } from "@/features/brochure/music";
import type { SoundSettings } from "./sound";

/** Panel de sonido del lector: música (si el brochure lleva), volumen y paso de la página. La pista la elige quien arma el brochure. */
export function SoundPanel({ settings, track, failed, onChange }: { settings: SoundSettings; track: TrackKey | null; failed: boolean; onChange: (change: Partial<SoundSettings>) => void }) {
  return (
    <div className="sound-panel" role="group" aria-label="Opciones de sonido">
      {track && (
        <label className="sound-switch">
          <span>
            Música de fondo
            <small>{TRACKS[track].name}</small>
          </span>
          <input type="checkbox" role="switch" checked={settings.music} onChange={(e) => onChange({ music: e.target.checked })} />
        </label>
      )}
      {track && failed && settings.music && (
        <p className="sound-error" role="status">
          No se pudo cargar la música. Revisa tu conexión y vuelve a encenderla.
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
