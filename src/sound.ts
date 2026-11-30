/** Petits sons générés à la volée : aucun fichier audio à charger. */
type Ctx = AudioContext & { _unlocked?: boolean };

let ctx: Ctx | null = null;
let on = true;

export function setSound(v: boolean): void {
  on = v;
}

function ac(): Ctx | null {
  if (!on) return null;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new Ctor() as Ctx;
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq: number, start: number, dur: number, gain = 0.12, type: OscillatorType = 'sine'): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  right: (streak = 0) => blip(520 * Math.pow(2, Math.min(streak, 8) / 12), 0, 0.18, 0.1, 'triangle'),
  almost: () => blip(430, 0, 0.16, 0.09, 'triangle'),
  wrong: () => {
    blip(190, 0, 0.22, 0.1, 'sawtooth');
    blip(140, 0.07, 0.22, 0.08, 'sawtooth');
  },
  timeout: () => blip(150, 0, 0.35, 0.09, 'square'),
  tick: () => blip(880, 0, 0.05, 0.05, 'square'),
  joker: () => {
    blip(700, 0, 0.1, 0.07);
    blip(980, 0.06, 0.12, 0.07);
  },
  badge: () => [0, 0.1, 0.2, 0.34].forEach((d, i) => blip([660, 880, 1046, 1318][i], d, 0.3, 0.08, 'triangle')),
  end: () => [0, 0.11, 0.22].forEach((d, i) => blip([523, 659, 784][i], d, 0.4, 0.09, 'triangle')),
};
