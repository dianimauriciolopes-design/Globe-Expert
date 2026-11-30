import { COUNTRIES } from './countries';
import { DIFFICULTY, DUEL_LENGTH, GAME_LENGTH, LIVES, LOOKALIKES, RARE, REGIONS, REGION_NAME, TRAIN_LENGTH } from './config';
import { FACTS } from './facts';
import { matchAnswer } from './match';
import type { AnswerFormat, Country, GameConfig, GameKind, GameState, Question, QuestionMode } from './types';

// ---------- hasard (remplaçable par une graine pour le défi du jour) ----------
let rng: () => number = Math.random;
export const setRng = (fn: () => number): void => void (rng = fn);
export const resetRng = (): void => void (rng = Math.random);

export const shuffle = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = <T>(a: T[]): T => a[Math.floor(rng() * a.length)];

const MIX_MODES: QuestionMode[] = ['fp', 'pk', 'kp', 'fk'];

export const poolFor = (cfg: GameConfig): Country[] =>
  COUNTRIES.filter((c) => cfg.reg === 'all' || c.region === cfg.reg);

/** Paquet de pays mélangé. On tire avec pop(), donc la fin du tableau sort en premier. */
export function buildDeck(cfg: GameConfig): Country[] {
  const pool = shuffle(poolFor(cfg).slice());
  // en Extrême, les pays rares sont placés en fin de tableau donc posés en premier
  if (cfg.diff === 'x') return pool.filter((c) => !RARE.has(c.code)).concat(pool.filter((c) => RARE.has(c.code)));
  return pool;
}

/**
 * Paquet d'entraînement : tirage pondéré par la faiblesse du joueur, sans remise.
 * Les pays les plus ratés finissent en fin de tableau, donc sortent en premier.
 */
export function buildTrainingDeck(cfg: GameConfig, weight: (c: Country) => number, n: number): Country[] {
  const pool = poolFor(cfg).slice();
  const chosen: Country[] = [];
  while (pool.length && chosen.length < n) {
    const weights = pool.map((c) => Math.max(0.01, weight(c)));
    let r = rng() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < pool.length - 1 && (r -= weights[i]) > 0) i++;
    chosen.push(pool.splice(i, 1)[0]);
  }
  // le plus faible en dernier dans le tableau = posé en premier
  return chosen.sort((a, b) => weight(a) - weight(b));
}

export interface NewGameOpts {
  deck?: Country[];
  goal?: number;
  seedRng?: () => number;
}

export function newGame(kind: GameKind, cfg: GameConfig, opts: NewGameOpts = {}): GameState {
  if (opts.seedRng) setRng(opts.seedRng);
  else resetRng();
  const deck = opts.deck ?? buildDeck(cfg);
  const goal =
    opts.goal ??
    (kind === 'train' ? TRAIN_LENGTH : kind === 'duel' ? DUEL_LENGTH : cfg.len === 'surv' ? Infinity : cfg.len === 'all' ? deck.length : GAME_LENGTH);
  return {
    kind, cfg: { ...cfg }, deck, goal,
    score: 0, streak: 0, best: 0, lives: LIVES, right: 0, asked: 0,
    miss: [], times: [], results: [],
    jokers: { half: kind !== 'train', time: kind !== 'train' },
    q: null,
  };
}

/** Fausses réponses du QCM, de plus en plus piégeuses selon la difficulté. */
export function distractors(g: GameState, c: Country, type: 'p' | 'k' | 'r', mode: QuestionMode, n: number): string[] {
  if (type === 'r') return REGIONS.filter((r) => r !== c.region).map((r) => REGION_NAME[r]).slice(0, n - 1);
  const field: 'name' | 'capital' = type === 'p' ? 'name' : 'capital';
  const all = COUNTRIES.filter((o) => o.code !== c.code && o[field] !== c[field]);
  let cand: Country[] = [];
  if (g.cfg.diff === 'x' && (mode === 'fp' || mode === 'fk')) {
    const group = LOOKALIKES.find((gr) => gr.includes(c.code));
    if (group) cand = shuffle(all.filter((o) => group.includes(o.code)));
  }
  if (g.cfg.diff !== 'n') cand = cand.concat(shuffle(all.filter((o) => o.region === c.region && !cand.includes(o))));
  cand = cand.concat(shuffle(all.filter((o) => !cand.includes(o))));
  return cand.slice(0, n - 1).map((o) => o[field]);
}

export function isOver(g: GameState): boolean {
  if (g.kind !== 'duel' && g.cfg.len === 'surv') return g.lives <= 0;
  return g.asked >= g.goal;
}

/** Deux pays nettement différents sur la mesure choisie, pour éviter les pièges injustes. */
function duelPair(g: GameState): { a: Country; b: Country; metric: 'pop' | 'area' } {
  const pool = poolFor(g.cfg).filter((c) => FACTS[c.code]);
  const metric: 'pop' | 'area' = rng() < 0.5 ? 'pop' : 'area';
  for (let i = 0; i < 60; i++) {
    const a = pick(pool);
    const b = pick(pool);
    if (a.code === b.code) continue;
    const [x, y] = [FACTS[a.code][metric], FACTS[b.code][metric]];
    const ratio = Math.max(x, y) / Math.min(x, y);
    if (ratio >= 1.15 && ratio <= 60) return { a, b, metric };
  }
  const a = pool[0];
  const b = pool[pool.length - 1];
  return { a, b, metric };
}

export function nextQuestion(g: GameState): Question {
  if (!g.deck.length) g.deck = buildDeck(g.cfg); // survie : on repart sur un paquet neuf
  const base = DIFFICULTY[g.cfg.diff].t * 1000;

  if (g.kind === 'duel') {
    const { a, b, metric } = duelPair(g);
    const bigger = FACTS[a.code][metric] >= FACTS[b.code][metric] ? a : b;
    const q: Question = {
      country: bigger === a ? a : b, other: bigger === a ? b : a, metric,
      mode: 'duel', fmt: 'qcm', type: 'p', right: bigger.name,
      choices: shuffle([a.name, b.name]),
      t0: performance.now(), duration: 10000, done: false, hinted: false,
    };
    g.q = q;
    g.asked++;
    return q;
  }

  const country = g.deck.pop()!;
  let mode: QuestionMode = g.cfg.mode === 'mix' ? pick(MIX_MODES) : g.cfg.mode;
  let fmt: AnswerFormat = g.cfg.fmt === 'mix' ? pick<AnswerFormat>(['txt', 'qcm']) : g.cfg.fmt;
  if (mode === 'fr') fmt = 'qcm'; // le continent se choisit toujours dans une liste
  const type: 'p' | 'k' | 'r' = mode === 'fr' ? 'r' : mode === 'fp' || mode === 'kp' ? 'p' : 'k';
  const right = type === 'r' ? REGION_NAME[country.region] : type === 'p' ? country.name : country.capital;
  const q: Question = {
    country, mode, fmt, type, right,
    choices: fmt === 'qcm' ? shuffle([right, ...distractors(g, country, type, mode, type === 'r' ? 6 : DIFFICULTY[g.cfg.diff].opts)]) : [],
    t0: performance.now(),
    duration: g.kind === 'train' ? Infinity : base * (fmt === 'txt' ? 1.4 : 1),
    done: false,
    hinted: false,
  };
  g.q = q;
  g.asked++;
  return q;
}

// ---------- jokers ----------

export type JokerHalf = { kind: 'opts'; keep: string[] } | { kind: 'hint'; text: string };

/** 50/50 en QCM, indice (initiale + gabarit) en saisie. Coûte 40 % des points de la question. */
export function jokerHalf(g: GameState): JokerHalf | null {
  const q = g.q;
  if (!q || q.done || !g.jokers.half || q.mode === 'duel') return null;
  g.jokers.half = false;
  q.hinted = true;
  if (q.fmt === 'qcm') {
    const wrong = shuffle(q.choices.filter((o) => o !== q.right));
    const keep = new Set([q.right, ...wrong.slice(0, Math.max(1, Math.floor(wrong.length / 2)))]);
    return { kind: 'opts', keep: q.choices.filter((o) => keep.has(o)) };
  }
  const text = [...q.right].map((ch, i) => (i === 0 || ch === ' ' || ch === '-' ? ch : '•')).join('');
  return { kind: 'hint', text };
}

/** Rallonge le chrono de 60 %. Coûte aussi 40 % des points. */
export function jokerTime(g: GameState): number | null {
  const q = g.q;
  if (!q || q.done || !g.jokers.time || !Number.isFinite(q.duration)) return null;
  g.jokers.time = false;
  q.hinted = true;
  const elapsed = performance.now() - q.t0;
  q.duration += DIFFICULTY[g.cfg.diff].t * 1000 * 0.6;
  return q.duration - elapsed; // temps restant après le bonus
}

// ---------- validation ----------

export interface AnswerResult {
  quality: 0 | 1 | 2;
  gained: number;
  elapsed: number;
  timeout: boolean;
}

/** Valide la réponse (null = temps écoulé) et met à jour le score. */
export function submitAnswer(g: GameState, value: string | null): AnswerResult {
  const q = g.q!;
  q.done = true;
  const elapsed = performance.now() - q.t0;
  const c = q.country;
  const answers =
    q.type === 'r' ? [q.right] : q.type === 'p' ? [c.name, ...c.nameAliases] : [c.capital, ...c.capitalAliases];
  let quality: 0 | 1 | 2 = 0;
  if (value !== null) quality = q.fmt === 'qcm' ? (value === q.right ? 2 : 0) : matchAnswer(value, answers, g.cfg.diff === 'x');

  let gained = 0;
  if (quality) {
    g.streak++;
    g.best = Math.max(g.best, g.streak);
    g.right++;
    g.times.push(elapsed);
    const timeBonus = Number.isFinite(q.duration) ? Math.max(0, 1 - elapsed / q.duration) * 100 : 0;
    const modeMul = q.mode === 'fr' ? 0.6 : q.mode === 'duel' ? 1.2 : 1;
    gained = Math.round(
      (100 + timeBonus) *
        (q.fmt === 'txt' ? 1.5 : 1) *
        modeMul *
        DIFFICULTY[g.cfg.diff].mul *
        Math.min(2, 1 + g.streak * 0.1) *
        (quality === 1 ? 0.7 : 1) *
        (q.hinted ? 0.6 : 1),
    );
    g.score += gained;
  } else {
    g.streak = 0;
    g.lives--;
    g.miss.push({ country: c, got: value, right: q.right });
  }
  g.results.push(quality === 2 ? 2 : quality === 1 ? 1 : value === null ? 3 : 0);
  return { quality, gained, elapsed, timeout: value === null };
}
