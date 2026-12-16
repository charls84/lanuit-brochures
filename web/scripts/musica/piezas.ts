/**
 * Música chill out para hojear: tres piezas originales de La Nuit, escritas como código.
 *
 * No va en la aplicación: `grabar.mjs` las convierte en las pistas de `public/musica`. Para cambiar una pieza,
 * se edita aquí y se vuelve a grabar.
 */

export type Track = {
  /** Duración de un compás, en segundos. */
  seconds: number;
  bars: number;
  /** Escribe el compás número `index` a partir del instante `t`. */
  bar: (index: number, t: number) => void;
};

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const near = (value: number, amount: number) => value * (1 - amount + Math.random() * amount * 2);

/** Sala: ruido que se apaga, más oscuro al final. */
function roomImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const p = i / length;
      low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * p);
      data[i] = low * (1 - p) ** 2.8 * Math.min(1, i / (ctx.sampleRate * 0.01));
    }
  }
  return buffer;
}

/** Los instrumentos que comparten las tres piezas. */
function createKit(ctx: BaseAudioContext, out: AudioNode, beat: number, { room: roomLevel, echo: echoLevel }: { room: number; echo: number }) {
  const bus = (level: number, to: AudioNode = out) => {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, frequency: number, q = 0.5) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    return f;
  };
  const lfo = (frequency: number, depth: number, target: AudioParam) => {
    const o = ctx.createOscillator();
    o.frequency.value = frequency;
    const g = ctx.createGain();
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
  };

  const room = ctx.createConvolver();
  room.buffer = roomImpulse(ctx, 2.8);
  room.connect(bus(roomLevel));

  // Eco de corchea con puntillo, oscuro y alternando de lado.
  const echoIn = ctx.createGain();
  const [left, right] = [-0.6, 0.6].map((side) => {
    const d = ctx.createDelay(2);
    d.delayTime.value = beat * 0.75;
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    d.connect(pan).connect(bus(echoLevel));
    return d;
  });
  const dark = filter("lowpass", 2200);
  const again = ctx.createGain();
  again.gain.value = 0.42;
  echoIn.connect(left);
  left.connect(right);
  right.connect(dark).connect(again).connect(left);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const grains = noise.getChannelData(0);
  for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1;

  // El teclado se mueve despacio de un lado al otro, como un piano eléctrico.
  const keysPan = ctx.createStereoPanner();
  const keysBus = ctx.createGain();
  keysBus.connect(keysPan);
  keysPan.connect(out);
  keysPan.connect(room);
  keysPan.connect(bus(0.35, echoIn));
  lfo(0.32, 0.35, keysPan.pan);

  // Las cuerdas bajan un poco con cada bombo: da el pulso suave del chill out.
  const padBus = ctx.createGain();
  padBus.connect(out);
  padBus.connect(room);

  const shape = (param: AudioParam, t: number, points: [number, number][]) => {
    param.setValueAtTime(0.0001, t);
    for (const [at, value] of points) param.exponentialRampToValueAtTime(Math.max(0.0001, value), t + at);
  };
  const tone = (type: OscillatorType, frequency: number, t: number, length: number, to: AudioNode, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = frequency;
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(t + length);
    return o;
  };
  const hit = (t: number, length: number, level: number, f: BiquadFilterNode, side: number, attack = 0.002, wet = 0) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const env = ctx.createGain();
    shape(env.gain, t, [[attack, level], [length, 0.0001]]);
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    s.connect(f).connect(env).connect(pan).connect(out);
    if (wet) pan.connect(bus(wet, echoIn));
    s.start(t, Math.random() * 0.5, length + 0.05);
  };

  const strings = new Map<number, AudioBuffer>();
  /** Cuerda pulsada: un ruido corto que se va suavizando en cada vuelta. */
  function pluckedString(note: number): AudioBuffer {
    const ready = strings.get(note);
    if (ready) return ready;
    const period = ctx.sampleRate / hz(note);
    const size = Math.floor(period);
    const length = Math.floor(ctx.sampleRate * 2.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const ring = new Float32Array(size);
    let soft = 0;
    for (let i = 0; i < size; i++) {
      soft += (Math.random() * 2 - 1 - soft) * 0.42;
      ring[i] = soft;
    }
    const loss = 0.5 ** (period / (ctx.sampleRate * (0.5 + (80 - note) * 0.012)));
    for (let i = 0; i < length; i++) {
      const at = i % size;
      data[i] = ring[at] * Math.min(1, (length - i) / 4000);
      ring[at] = (ring[at] * 0.62 + ring[(at + 1) % size] * 0.38) * loss;
    }
    strings.set(note, buffer);
    return buffer;
  }

  return {
    /** Piano eléctrico: campana suave al atacar y cuerpo redondo. */
    keys(note: number, t: number, length: number, level: number) {
      const f = hz(note);
      const env = ctx.createGain();
      shape(env.gain, t, [[0.008, level], [0.35, level * 0.55], [Math.max(0.4, length), level * 0.3], [Math.max(0.4, length) + 0.5, 0.0001]]);
      env.connect(keysBus);
      const total = Math.max(0.4, length) + 0.55;
      const body = tone("sine", f, t, total, env);
      const color = ctx.createGain();
      shape(color.gain, t, [[0.004, f * 1.5], [0.5, f * 0.35], [total, f * 0.1]]);
      color.connect(body.frequency);
      tone("sine", f, t, total, color, 3);
      const bell = ctx.createGain();
      shape(bell.gain, t, [[0.003, level * 0.12], [0.16, 0.0001]]);
      bell.connect(keysBus);
      tone("sine", f * 7, t, 0.2, bell);
    },
    pad(notes: number[], t: number, length: number, level: number, open = 900) {
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level, t + length * 0.35);
      env.gain.setValueAtTime(level, t + length * 0.9);
      env.gain.linearRampToValueAtTime(0, t + length * 1.3);
      const f = filter("lowpass", open * 0.6, 0.6);
      f.frequency.setValueAtTime(open * 0.6, t);
      f.frequency.linearRampToValueAtTime(open, t + length * 0.6);
      f.frequency.linearRampToValueAtTime(open * 0.6, t + length * 1.3);
      f.connect(env).connect(padBus);
      for (const note of notes) for (const cents of [-7, 7]) tone("sawtooth", hz(note), t, length * 1.3 + 0.05, f, cents);
    },
    bass(note: number, t: number, length: number, level: number) {
      const env = ctx.createGain();
      shape(env.gain, t, [[0.02, level], [length, level * 0.6], [length + 0.09, 0.0001]]);
      env.connect(out);
      tone("sine", hz(note), t, length + 0.12, env);
      // Armónicos para que se oiga en parlantes de celular y portátil.
      const upper = ctx.createGain();
      upper.gain.value = 0.45;
      const f = filter("lowpass", 420);
      upper.connect(f).connect(env);
      tone("triangle", hz(note + 12), t, length + 0.12, upper);
    },
    guitar(note: number, t: number, level: number, side: number) {
      const s = ctx.createBufferSource();
      s.buffer = pluckedString(note);
      const g = ctx.createGain();
      g.gain.value = level;
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      s.connect(filter("lowpass", 3000)).connect(g).connect(pan);
      pan.connect(out);
      pan.connect(room);
      pan.connect(bus(0.3, echoIn));
      s.start(t);
    },
    /** Nota cantada y suave para las frases. */
    lead(note: number, t: number, length: number, level: number, kind: "bell" | "air") {
      const f = hz(note);
      const env = ctx.createGain();
      env.connect(bus(0.75));
      env.connect(room);
      env.connect(bus(0.6, echoIn));
      if (kind === "bell") {
        shape(env.gain, t, [[0.006, level], [length + 0.9, 0.0001]]);
        tone("sine", f, t, length + 1, env);
        const high = ctx.createGain();
        shape(high.gain, t, [[0.004, 0.22], [0.35, 0.0001]]);
        high.connect(env);
        tone("sine", f * 4, t, 0.4, high);
        return;
      }
      shape(env.gain, t, [[0.09, level], [length, level * 0.7], [length + 0.35, 0.0001]]);
      const soft = filter("lowpass", 1700);
      soft.connect(env);
      const voice = tone("triangle", f, t, length + 0.4, soft);
      const vibrato = ctx.createGain();
      vibrato.gain.setValueAtTime(0, t);
      vibrato.gain.linearRampToValueAtTime(9, t + length);
      vibrato.connect(voice.detune);
      tone("sine", 4.6, t, length + 0.4, vibrato);
    },
    kick(t: number, level: number) {
      const env = ctx.createGain();
      shape(env.gain, t, [[0.004, level], [0.1, level * 0.5], [0.3, 0.0001]]);
      env.connect(out);
      const o = tone("sine", 110, t, 0.32, env);
      o.frequency.setValueAtTime(115, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.08);
      padBus.gain.setTargetAtTime(0.62, t, 0.02);
      padBus.gain.setTargetAtTime(1, t + 0.12, 0.14);
    },
    shaker(t: number, level: number, side = 0.25) {
      hit(t, 0.07, level, filter("highpass", 6200), side, 0.018);
    },
    /** Chasquido de madera, con eco opcional. */
    rim(t: number, level: number, wet = 0.25) {
      hit(t, 0.09, level, filter("bandpass", 1900, 1.6), -0.12, 0.001, wet);
      const env = ctx.createGain();
      shape(env.gain, t, [[0.002, level * 0.35], [0.05, 0.0001]]);
      env.connect(out);
      env.connect(room);
      tone("sine", 830, t, 0.06, env);
    },
    conga(t: number, level: number, high: boolean) {
      const env = ctx.createGain();
      shape(env.gain, t, [[0.003, level], [high ? 0.14 : 0.24, 0.0001]]);
      const pan = ctx.createStereoPanner();
      pan.pan.value = high ? 0.4 : -0.35;
      env.connect(pan);
      pan.connect(out);
      pan.connect(room);
      const f = high ? 330 : 205;
      const o = tone("sine", f, t, 0.26, env);
      o.frequency.setValueAtTime(f * 1.25, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    },
  };
}

/** Una frase: [pulso, nota, duración en pulsos]. Dura dos compases. */
type Phrase = [number, number, number][];
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** Forma de la pieza: las capas entran poco a poco, hay un respiro sin batería a los dos tercios y al final se van. */
function layers(index: number, bars: number) {
  const rest = Math.round((bars * 0.6) / 4) * 4;
  const quiet = index >= rest && index < rest + 4;
  const left = bars - index;
  return { bass: index >= 2 && left > 2, drums: index >= 4 && left > 4 && !quiet, full: index >= 8 && left > 8 && !quiet, lead: index >= 4 && left > 2 };
}

// ---- Lounge: 92 pulsos, la bemol. Piano eléctrico, bajo con movimiento y ritmo ligero.
function lounge(ctx: BaseAudioContext, out: AudioNode): Track {
  const bars = 48;
  const beat = 60 / 92;
  const kit = createKit(ctx, out, beat, { room: 0.32, echo: 0.3 });
  const chords = [
    { bass: 41, keys: [56, 60, 63, 67] }, // Fm9
    { bass: 37, keys: [56, 60, 63, 65] }, // Db maj9
    { bass: 44, keys: [55, 58, 60, 63] }, // Ab maj9
    { bass: 39, keys: [56, 58, 61, 65] }, // Eb9sus
  ];
  const phrases: Phrase[] = [
    [[0.5, 75, 0.5], [1, 77, 1], [2.5, 72, 1.5]],
    [[1.5, 80, 0.5], [2, 77, 1], [3.5, 75, 0.5], [4.5, 72, 2]],
    [[2, 68, 0.5], [2.5, 70, 0.5], [3, 72, 1.5], [5, 75, 2]],
    [[0, 72, 1], [1.5, 75, 0.5], [2, 77, 2], [5.5, 75, 0.5], [6, 72, 1]],
  ];
  const swing = (b: number) => (b % 0.5 === 0.25 ? b + 0.045 : b);
  return {
    seconds: beat * 4,
    bars,
    bar(index, t) {
      const chord = chords[Math.floor(index / 2) % 4];
      const second = index % 2 === 1;
      const on = layers(index, bars);
      const at = (b: number) => t + swing(b) * beat;
      if (!second) kit.pad(chord.keys, t, beat * 8, 0.022, 900);
      for (const [b, length, level] of second ? [[1.5, 0.8, 0.07], [3.5, 0.35, 0.052]] : [[0, 1.5, 0.08], [2.5, 0.45, 0.06]]) {
        chord.keys.forEach((n, i) => kit.keys(n, at(b) + i * 0.008, length * beat, near(level, 0.12)));
      }
      if (on.bass) {
        kit.bass(chord.bass, at(0), 1.2 * beat, 0.095);
        kit.bass(chord.bass, at(1.75), 0.3 * beat, 0.07);
        kit.bass(chord.bass + 7, at(2.5), 0.6 * beat, 0.075);
        if (second) kit.bass(chord.bass + 12, at(3.5), 0.3 * beat, 0.065);
      }
      if (on.drums) {
        for (const b of second ? [0, 2, 2.75] : [0, 2]) kit.kick(at(b), b === 2.75 ? 0.1 : 0.16);
        for (const b of [1, 3]) kit.rim(at(b), 0.1);
      }
      if (on.full) for (let b = 0; b < 4; b += 0.25) kit.shaker(at(b), near(b % 1 === 0.5 ? 0.08 : b % 0.5 === 0 ? 0.045 : 0.025, 0.2));
      if (on.lead && !second && Math.random() < 0.65) for (const [b, n, length] of pick(phrases)) kit.lead(n, at(b), length * beat, near(0.085, 0.15), "bell");
    },
  };
}

// ---- Atardecer: 100 pulsos, re mayor. Guitarra en arpegio, cuerdas abiertas y percusión de mano.
function atardecer(ctx: BaseAudioContext, out: AudioNode): Track {
  const bars = 52;
  const beat = 60 / 100;
  const kit = createKit(ctx, out, beat, { room: 0.4, echo: 0.34 });
  const chords = [
    { bass: 38, pad: [57, 61, 64, 66], strings: [50, 57, 62, 64, 66, 69] }, // D maj9
    { bass: 35, pad: [57, 62, 64, 66], strings: [47, 54, 59, 62, 64, 69] }, // Bm11
    { bass: 43, pad: [57, 59, 62, 66], strings: [55, 59, 62, 66, 69, 71] }, // G maj9
    { bass: 45, pad: [57, 59, 62, 64], strings: [57, 59, 62, 64, 69, 71] }, // A9sus
  ];
  const patterns = [
    [0, 2, 4, 3, 5, 3, 4, 2],
    [0, 3, 5, 4, 2, 4, 3, 1],
  ];
  const phrases: Phrase[] = [
    [[1, 78, 1], [2, 76, 0.5], [2.5, 74, 2]],
    [[0.5, 81, 1.5], [2.5, 78, 0.5], [3, 76, 2.5]],
    [[2, 74, 0.5], [2.5, 76, 0.5], [3, 78, 1], [4.5, 81, 2]],
  ];
  return {
    seconds: beat * 4,
    bars,
    bar(index, t) {
      const chord = chords[Math.floor(index / 2) % 4];
      const second = index % 2 === 1;
      const on = layers(index, bars);
      const at = (b: number) => t + b * beat;
      if (!second) kit.pad(chord.pad, t, beat * 8, 0.026, 1150);
      patterns[index % 2].forEach((s, i) => {
        // Un par de silencios por compás: respira como una mano de verdad.
        if (i > 0 && Math.random() < 0.14) return;
        kit.guitar(chord.strings[s], at(i / 2) + Math.random() * 0.012, near(i === 0 ? 0.5 : 0.38, 0.18), (s - 2.5) / 8);
      });
      if (on.bass) {
        kit.bass(chord.bass, at(0), 1.4 * beat, 0.085);
        kit.bass(chord.bass, at(2.5), 1.1 * beat, 0.07);
      }
      if (on.drums) {
        for (const b of [0, 1, 2, 3]) kit.kick(at(b), b % 2 === 0 ? 0.12 : 0.085);
        for (const b of second ? [1.5, 2.75, 3.5] : [1.5, 3.5]) kit.conga(at(b), near(0.075, 0.2), b !== 3.5);
      }
      if (on.full) for (let b = 0; b < 4; b += 0.25) kit.shaker(at(b), near(b % 1 === 0.5 ? 0.07 : 0.028, 0.2), -0.25);
      if (on.lead && !second && Math.random() < 0.5) for (const [b, n, length] of pick(phrases)) kit.lead(n, at(b), length * beat, near(0.07, 0.15), "air");
    },
  };
}

// ---- Medianoche: 78 pulsos, la menor. Acordes largos, bajo profundo y mucho eco.
function medianoche(ctx: BaseAudioContext, out: AudioNode): Track {
  const bars = 40;
  const beat = 60 / 78;
  const kit = createKit(ctx, out, beat, { room: 0.5, echo: 0.42 });
  const chords = [
    { bass: 33, keys: [60, 64, 67, 71] }, // Am9
    { bass: 41, keys: [57, 60, 64, 67] }, // F maj9
    { bass: 38, keys: [57, 60, 64, 65] }, // Dm9
    { bass: 40, keys: [55, 59, 62, 69] }, // Em11
  ];
  const phrases: Phrase[] = [
    [[1, 76, 1], [2.5, 79, 1.5], [5, 74, 2]],
    [[0.5, 81, 1], [3, 76, 2]],
    [[2, 72, 0.5], [2.5, 74, 0.5], [3, 76, 2], [6, 69, 1.5]],
  ];
  return {
    seconds: beat * 4,
    bars,
    bar(index, t) {
      const chord = chords[Math.floor(index / 2) % 4];
      const second = index % 2 === 1;
      const on = layers(index, bars);
      const at = (b: number) => t + (b % 1 === 0.5 ? b + 0.07 : b) * beat;
      if (!second) kit.pad(chord.keys.map((n) => n - 12).concat(chord.keys[3]), t, beat * 8, 0.03, 850);
      if (!second) chord.keys.forEach((n, i) => kit.keys(n, at(0) + i * 0.035, 3.2 * beat, near(0.085, 0.12)));
      else chord.keys.slice(1).forEach((n, i) => kit.keys(n, at(1.5) + i * 0.02, 1.2 * beat, near(0.055, 0.12)));
      if (on.bass) {
        kit.bass(chord.bass, at(0), 1.8 * beat, 0.1);
        kit.bass(second ? chord.bass + 7 : chord.bass, at(2.5), 0.9 * beat, 0.075);
      }
      if (on.drums) {
        kit.kick(at(0), 0.16);
        kit.kick(at(second ? 1.5 : 2.5), 0.11);
        kit.rim(at(2), 0.11, 0.5);
      }
      if (on.full) for (let b = 0.5; b < 4; b += 0.5) kit.shaker(at(b), near(b % 1 === 0.5 ? 0.06 : 0.026, 0.25));
      if (on.lead && !second && Math.random() < 0.6) for (const [b, n, length] of pick(phrases)) kit.lead(n, at(b), length * beat, near(0.08, 0.15), "bell");
    },
  };
}

export const TRACKS = { lounge, atardecer, medianoche };
