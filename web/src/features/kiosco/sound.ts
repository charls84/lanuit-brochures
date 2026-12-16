/**
 * Sonido al hojear: música de fondo y el paso de la página.
 *
 * Todo se genera en el navegador (Web Audio): es una pieza original, sin archivos que descargar ni derechos que pagar.
 * La música es lenta y cálida: un colchón de cuerdas suaves, un bajo discreto y un piano de fieltro que improvisa
 * dentro de los acordes, así que nunca se repite igual.
 */

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Ocho acordes en re bemol mayor. `notes` es el colchón; `melody`, las notas que puede tocar el piano. */
const CHORDS: { bass: number; notes: number[]; melody: number[] }[] = [
  { bass: 37, notes: [53, 56, 60, 63], melody: [65, 68, 72, 75, 77, 80] }, // Db maj9
  { bass: 34, notes: [53, 56, 60, 61], melody: [65, 68, 70, 72, 77, 80] }, // Bbm9
  { bass: 42, notes: [53, 58, 61, 68], melody: [65, 68, 70, 73, 77, 80] }, // Gb maj9
  { bass: 44, notes: [54, 58, 61, 63], melody: [66, 68, 70, 75, 78, 80] }, // Ab9sus
  { bass: 41, notes: [56, 60, 63, 68], melody: [65, 68, 72, 75, 77, 80] }, // Fm7
  { bass: 34, notes: [53, 56, 61, 63], melody: [65, 68, 70, 73, 75, 77] }, // Bbm7(11)
  { bass: 39, notes: [54, 58, 61, 65], melody: [66, 70, 73, 75, 77, 82] }, // Ebm9
  { bass: 44, notes: [54, 56, 61, 63], melody: [68, 70, 73, 75, 78, 80] }, // Ab7sus
];
const CHORD_SECONDS = 7.2;
const MUSIC_LEVEL = 0.8;
const PAGE_LEVEL = 1.2;

/** Sala amplia: ruido que se apaga, más oscuro al final. */
function roomImpulse(ctx: BaseAudioContext, seconds = 3.4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = Math.random() * 2 - 1;
      low += (white - low) * (0.5 - 0.42 * t);
      data[i] = low * (1 - t) ** 2.6 * Math.min(1, i / (ctx.sampleRate * 0.012));
    }
  }
  return buffer;
}

/** Arma los instrumentos una vez; `bar(i, t)` escribe el acorde número i en el instante t. */
export function createMusic(ctx: BaseAudioContext, out: AudioNode) {
  const dry = ctx.createGain();
  dry.gain.value = 0.62;
  dry.connect(out);
  const room = ctx.createConvolver();
  room.buffer = roomImpulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  room.connect(wet).connect(out);
  const send = (node: AudioNode) => {
    node.connect(dry);
    node.connect(room);
  };

  // Piano de fieltro: pocos armónicos y el ataque redondo.
  const felt = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.36, 0.13, 0.07, 0.025, 0.012]));
  let last = 72;

  function piano(note: number, t: number, velocity: number) {
    const f = midi(note);
    const length = 3.2 + (84 - note) * 0.06;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.2 * velocity, t + 0.014);
    env.gain.exponentialRampToValueAtTime(0.06 * velocity, t + 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.setValueAtTime(900 + 2100 * velocity, t);
    tone.frequency.exponentialRampToValueAtTime(620, t + 1.4);
    const pan = ctx.createStereoPanner();
    pan.pan.value = (note - 73) / 40;
    tone.connect(env).connect(pan);
    send(pan);
    for (const cents of [-1.6, 1.6]) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(felt);
      osc.frequency.value = f;
      osc.detune.value = cents;
      osc.connect(tone);
      osc.start(t);
      osc.stop(t + length + 0.05);
    }
  }

  function pad(notes: number[], t: number) {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + 2.6);
    env.gain.setValueAtTime(1, t + CHORD_SECONDS - 0.6);
    env.gain.linearRampToValueAtTime(0, t + CHORD_SECONDS + 3);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 0.4;
    tone.frequency.setValueAtTime(420, t);
    tone.frequency.linearRampToValueAtTime(820, t + CHORD_SECONDS * 0.5);
    tone.frequency.linearRampToValueAtTime(460, t + CHORD_SECONDS + 3);
    tone.connect(env);
    send(env);
    for (const note of notes) {
      for (const cents of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = midi(note);
        osc.detune.value = cents;
        const level = ctx.createGain();
        level.gain.value = 0.026;
        osc.connect(level).connect(tone);
        osc.start(t);
        osc.stop(t + CHORD_SECONDS + 3.1);
      }
    }
  }

  function bass(note: number, t: number) {
    const osc = ctx.createOscillator();
    osc.frequency.value = midi(note);
    // Un poco de la octava de arriba: en parlantes de celular o portátil el bajo solo no se oiría.
    const up = ctx.createOscillator();
    up.frequency.value = midi(note + 12);
    const upLevel = ctx.createGain();
    upLevel.gain.value = 0.3;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.1, t + 0.5);
    env.gain.linearRampToValueAtTime(0.06, t + CHORD_SECONDS * 0.7);
    env.gain.linearRampToValueAtTime(0, t + CHORD_SECONDS + 0.8);
    osc.connect(env);
    up.connect(upLevel).connect(env);
    env.connect(dry);
    for (const o of [osc, up]) {
      o.start(t);
      o.stop(t + CHORD_SECONDS + 0.9);
    }
  }

  return {
    bar(index: number, t: number) {
      const chord = CHORDS[index % CHORDS.length];
      pad(chord.notes, t);
      bass(chord.bass, t);
      // El piano entra después del primer acorde y deja silencios: unas cuatro o cinco notas por acorde.
      if (index === 0) return;
      const beat = CHORD_SECONDS / 8;
      for (const b of [0, 1, 1.5, 2.5, 3, 4, 5, 5.5, 6.5]) {
        if (Math.random() > (b === 0 ? 0.9 : b === 4 ? 0.7 : 0.4)) continue;
        // Se mueve a una nota cercana: suena a melodía y no a notas sueltas.
        const near = chord.melody.filter((n) => n !== last).sort((x, y) => Math.abs(x - last) - Math.abs(y - last));
        last = near[Math.floor(Math.random() ** 1.6 * Math.min(4, near.length))];
        piano(last, t + b * beat + Math.random() * 0.035, 0.42 + Math.random() * 0.34);
      }
    },
  };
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

/** Lo que eligió la persona se recuerda en su navegador. */
const KEYS = { music: "lanuit-musica", effects: "lanuit-pagina" } as const;
export type SoundKind = keyof typeof KEYS;
export function soundPreference(kind: SoundKind): boolean {
  try {
    return localStorage.getItem(KEYS[kind]) !== "0";
  } catch {
    return true;
  }
}
function remember(kind: SoundKind, on: boolean) {
  try {
    localStorage.setItem(KEYS[kind], on ? "1" : "0");
  } catch {
    // Navegación privada: no se recuerda, pero funciona igual.
  }
}

/** El sonido de una lectura: se crea al abrir el lector y se apaga al cerrarlo. */
export class ReaderSound {
  private ctx: AudioContext | null = null;
  private musicOut: GainNode | null = null;
  private pageOut: GainNode | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private music = soundPreference("music");
  private effects = soundPreference("effects");
  private bars = 0;
  private nextBar = 0;
  private player: ReturnType<typeof createMusic> | null = null;

  constructor() {
    document.addEventListener("visibilitychange", this.onVisibility);
    this.wake();
  }

  /** Los navegadores solo dejan sonar después de un gesto: se llama también con cada clic o tecla dentro del lector. */
  wake = () => {
    if (!this.music && !this.effects) return;
    if (!this.ctx) {
      if (typeof AudioContext === "undefined") return;
      this.ctx = new AudioContext({ latencyHint: "playback" });
      // Evita que varias notas juntas saturen.
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 6;
      limiter.connect(this.ctx.destination);
      this.musicOut = this.ctx.createGain();
      this.musicOut.gain.value = 0;
      this.musicOut.connect(limiter);
      this.pageOut = this.ctx.createGain();
      this.pageOut.gain.value = PAGE_LEVEL;
      this.pageOut.connect(limiter);
    }
    if (this.ctx.state === "suspended" && document.visibilityState === "visible") void this.ctx.resume().catch(() => {});
    if (this.music) this.playMusic();
  };

  private playMusic() {
    const { ctx, musicOut } = this;
    if (!ctx || !musicOut || this.timer) return;
    this.player ??= createMusic(ctx, musicOut);
    this.fade(MUSIC_LEVEL, 3.5);
    this.nextBar = Math.max(this.nextBar, ctx.currentTime + 0.1);
    const plan = () => {
      // Con el sonido en pausa el reloj del audio no avanza, así que no se acumulan acordes.
      while (this.nextBar < ctx.currentTime + 2) {
        this.player?.bar(this.bars++, this.nextBar);
        this.nextBar += CHORD_SECONDS;
      }
      this.timer = setTimeout(plan, 600);
    };
    plan();
  }

  private fade(to: number, seconds: number) {
    const { ctx, musicOut } = this;
    if (!ctx || !musicOut) return;
    musicOut.gain.cancelScheduledValues(ctx.currentTime);
    musicOut.gain.setTargetAtTime(to, ctx.currentTime, seconds / 3);
  }

  set(kind: SoundKind, on: boolean) {
    remember(kind, on);
    this[kind] = on;
    if (on) this.wake();
    if (kind === "music" && !on) {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.fade(0, 0.6);
    }
  }

  pageTurn(seconds?: number) {
    if (!this.effects || !this.ctx || !this.pageOut || this.ctx.state !== "running") return;
    playPageTurn(this.ctx, this.pageOut, this.ctx.currentTime + 0.01, seconds);
  }

  /** Si la persona cambia de pestaña o bloquea el celular, la música no sigue sonando. */
  private onVisibility = () => {
    if (!this.ctx) return;
    if (document.visibilityState === "hidden") void this.ctx.suspend().catch(() => {});
    else this.wake();
  };

  close() {
    document.removeEventListener("visibilitychange", this.onVisibility);
    clearTimeout(this.timer);
    this.timer = undefined;
    this.fade(0, 0.5);
    const { ctx } = this;
    this.ctx = null;
    if (ctx) setTimeout(() => void ctx.close().catch(() => {}), 700);
  }
}
