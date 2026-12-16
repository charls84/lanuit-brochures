import { READER_OPENED, trackUrl, type TrackKey } from "@/features/brochure/music";

/** Sonido al hojear: la música que eligió quien armó el brochure y el paso de la página. */

/** Lo que ajusta quien lee. Vale para todos los brochures y se recuerda en su navegador. */
export type SoundSettings = {
  music: boolean;
  /** Sonido al pasar la página. */
  effects: boolean;
  /** De 0 a 100. Aplica a la música y a la página. */
  volume: number;
};

/** Tenue: acompaña sin distraer. */
const DEFAULTS: SoundSettings = { music: true, effects: true, volume: 40 };
/** Cambia de nombre cuando cambian los valores por defecto, para que todos empiecen con los nuevos. */
const KEY = "lanuit-sonido-2";
const PAGE_LEVEL = 3;

export function savedSound(): SoundSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<SoundSettings>;
    return {
      music: saved.music ?? DEFAULTS.music,
      effects: saved.effects ?? DEFAULTS.effects,
      volume: typeof saved.volume === "number" ? Math.min(100, Math.max(0, saved.volume)) : DEFAULTS.volume,
    };
  } catch {
    return DEFAULTS;
  }
}
export function saveSound(settings: SoundSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Navegación privada: no se recuerda, pero funciona igual.
  }
}

/** La hoja al pasar: el roce que sube y baja mientras gira, y el golpe suave al caer. Dura lo mismo que el giro. */
export function playPageTurn(ctx: BaseAudioContext, out: AudioNode, t: number, seconds = 0.75) {
  const length = Math.floor(ctx.sampleRate * (seconds + 0.15));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  // Papel: ruido con pequeñas irregularidades, distinto en cada oído.
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let grain = 1;
    for (let i = 0; i < length; i++) {
      if (i % 90 === 0) grain += (0.55 + Math.random() * 0.9 - grain) * 0.5;
      data[i] = (Math.random() * 2 - 1) * grain;
    }
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const body = ctx.createBiquadFilter();
  body.type = "bandpass";
  body.Q.value = 0.75;
  const tune = 0.92 + Math.random() * 0.16;
  body.frequency.setValueAtTime(1300 * tune, t);
  body.frequency.exponentialRampToValueAtTime(3600 * tune, t + seconds * 0.42);
  body.frequency.exponentialRampToValueAtTime(1100 * tune, t + seconds);
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 6500;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.1, t + 0.05);
  env.gain.exponentialRampToValueAtTime(0.05, t + seconds * 0.2);
  env.gain.exponentialRampToValueAtTime(0.2, t + seconds * 0.45);
  env.gain.exponentialRampToValueAtTime(0.03, t + seconds * 0.85);
  env.gain.exponentialRampToValueAtTime(0.09, t + seconds * 0.93);
  env.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.13);
  noise.connect(body).connect(soft).connect(env).connect(out);
  noise.start(t);

  const landing = ctx.createOscillator();
  const drop = t + seconds * 0.91;
  landing.frequency.setValueAtTime(140, drop);
  landing.frequency.exponentialRampToValueAtTime(70, drop + 0.09);
  const thud = ctx.createGain();
  thud.gain.setValueAtTime(0.0001, drop);
  thud.gain.exponentialRampToValueAtTime(0.1, drop + 0.012);
  thud.gain.exponentialRampToValueAtTime(0.0001, drop + 0.13);
  landing.connect(thud).connect(out);
  landing.start(drop);
  landing.stop(drop + 0.15);
}

type Player = { audio: HTMLAudioElement; level: GainNode; stop?: ReturnType<typeof setTimeout> };

/** El sonido de una lectura: se crea al abrir el lector y se apaga al cerrarlo. */
export class ReaderSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private pageOut: GainNode | null = null;
  private player: Player | null = null;

  constructor(
    /** null: el brochure va sin música. */
    private track: TrackKey | null,
    private settings: SoundSettings,
    /** Avisa si la pista no se pudo cargar. */
    private onFail: (failed: boolean) => void,
  ) {
    document.dispatchEvent(new Event(READER_OPENED));
    document.addEventListener("visibilitychange", this.onVisibility);
    this.wake();
  }

  /** El oído no es lineal: así cada paso del control se nota parecido. */
  private get level() {
    return (this.settings.volume / 100) ** 2;
  }
  private get musicOn() {
    return this.track !== null && this.settings.music;
  }

  /** Los navegadores solo dejan sonar después de un gesto: se llama también con cada clic o tecla dentro del lector. */
  wake = () => {
    if (document.visibilityState !== "visible" || (!this.musicOn && !this.settings.effects)) return;
    if (!this.ctx) {
      if (typeof AudioContext === "undefined") return;
      this.ctx = new AudioContext({ latencyHint: "playback" });
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.ratio.value = 12;
      limiter.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.level;
      this.master.connect(limiter);
      this.pageOut = this.ctx.createGain();
      this.pageOut.gain.value = PAGE_LEVEL;
      this.pageOut.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    if (this.musicOn) this.play();
  };

  private play() {
    const { ctx, master, track } = this;
    if (!ctx || !master || !track) return;
    if (!this.player) {
      const audio = new Audio(trackUrl(track));
      audio.loop = true;
      audio.addEventListener("playing", () => this.onFail(false));
      audio.addEventListener("error", () => {
        // Se olvida el intento: al volver a encender la música se carga de nuevo.
        this.player = null;
        if (this.ctx) this.onFail(true);
      });
      const level = ctx.createGain();
      level.gain.value = 0;
      ctx.createMediaElementSource(audio).connect(level).connect(master);
      this.player = { audio, level };
    }
    const player = this.player;
    clearTimeout(player.stop);
    player.stop = undefined;
    player.level.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
    // Si el navegador aún no deja sonar, el siguiente toque lo intenta otra vez.
    if (player.audio.paused) void player.audio.play().catch(() => {});
  }

  private pauseMusic() {
    const { player, ctx } = this;
    if (!player || player.stop || !ctx) return;
    player.level.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    player.stop = setTimeout(() => {
      player.audio.pause();
      player.stop = undefined;
    }, 1300);
  }

  update(settings: SoundSettings) {
    this.settings = settings;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.04);
    if (!settings.music) this.pauseMusic();
    this.wake();
  }

  pageTurn(seconds?: number) {
    if (!this.settings.effects || !this.ctx || !this.pageOut || this.ctx.state !== "running") return;
    playPageTurn(this.ctx, this.pageOut, this.ctx.currentTime + 0.01, seconds);
  }

  /** Si la persona cambia de pestaña o bloquea el celular, la música no sigue sonando. */
  private onVisibility = () => {
    if (document.visibilityState !== "hidden") return this.wake();
    this.player?.audio.pause();
    void this.ctx?.suspend().catch(() => {});
  };

  close() {
    document.removeEventListener("visibilitychange", this.onVisibility);
    const { ctx, master, player } = this;
    this.ctx = null;
    if (!ctx || !master) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => {
      clearTimeout(player?.stop);
      player?.audio.pause();
      void ctx.close().catch(() => {});
    }, 700);
  }
}
