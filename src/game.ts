import { COUNTRIES } from './countries';
import { DIFFICULTY, LOOKALIKES, RARE } from './config';
import { matchAnswer } from './match';
import type { AnswerFormat, Country, GameConfig, GameState, Question, QuestionMode } from './types';

export const shuffle = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** Paquet de pays mélangé. On tire avec pop(), donc la fin du tableau sort en premier. */
export function buildDeck(cfg: GameConfig): Country[] {
  const pool = shuffle(COUNTRIES.filter((c) => cfg.reg === 'all' || c.region === cfg.reg));
  if (cfg.diff === 'x') return pool.filter((c) => !RARE.has(c.code)).concat(pool.filter((c) => RARE.has(c.code)));
  return pool;
}

export function newGame(cfg: GameConfig): GameState {
  return { cfg: { ...cfg }, deck: buildDeck(cfg), score: 0, streak: 0, best: 0, lives: 3, right: 0, asked: 0, miss: [], times: [], q: null };
}

/** Fausses réponses du QCM, de plus en plus piégeuses selon la difficulté. */
export function distractors(g: GameState, c: Country, type: 'p' | 'k', mode: QuestionMode, n: number): string[] {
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
  if (g.cfg.len === 'surv') return g.lives <= 0;
  return g.asked >= 20 || (g.deck.length === 0 && g.asked > 0);
}

export function nextQuestion(g: GameState): Question {
  if (!g.deck.length) g.deck = buildDeck(g.cfg); // survie : on recommence un paquet
  const country = g.deck.pop()!;
  const mode: QuestionMode = g.cfg.mode === 'mix' ? pick<QuestionMode>(['fp', 'pk', 'kp', 'fk']) : g.cfg.mode;
  const fmt: AnswerFormat = g.cfg.fmt === 'mix' ? pick<AnswerFormat>(['txt', 'qcm']) : g.cfg.fmt;
  const type = mode === 'fp' || mode === 'kp' ? 'p' : 'k';
  const q: Question = {
    country,
    mode,
    fmt,
    type,
    right: type === 'p' ? country.name : country.capital,
    t0: performance.now(),
    duration: DIFFICULTY[g.cfg.diff].t * 1000 * (fmt === 'txt' ? 1.4 : 1),
    done: false,
  };
  g.q = q;
  g.asked++;
  return q;
}

export interface AnswerResult {
  quality: 0 | 1 | 2;
  gained: number;
}

/** Valide la réponse (null = temps écoulé) et met à jour le score. */
export function submitAnswer(g: GameState, value: string | null): AnswerResult {
  const q = g.q!;
  q.done = true;
  const elapsed = performance.now() - q.t0;
  const c = q.country;
  const answers = q.type === 'p' ? [c.name, ...c.nameAliases] : [c.capital, ...c.capitalAliases];
  let quality: 0 | 1 | 2 = 0;
  if (value !== null) quality = q.fmt === 'qcm' ? (value === q.right ? 2 : 0) : matchAnswer(value, answers, g.cfg.diff === 'x');

  let gained = 0;
  if (quality) {
    g.streak++;
    g.best = Math.max(g.best, g.streak);
    g.right++;
    g.times.push(elapsed);
    const timeBonus = Math.max(0, 1 - elapsed / q.duration) * 100;
    gained = Math.round(
      (100 + timeBonus) *
        (q.fmt === 'txt' ? 1.5 : 1) *
        DIFFICULTY[g.cfg.diff].mul *
        Math.min(2, 1 + g.streak * 0.1) *
        (quality === 1 ? 0.7 : 1),
    );
    g.score += gained;
  } else {
    g.streak = 0;
    g.lives--;
    g.miss.push({ country: c, got: value });
  }
  return { quality, gained };
}
