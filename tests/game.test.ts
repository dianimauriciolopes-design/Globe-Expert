import { COUNTRIES } from '../src/countries';
import { DAILY_CONFIG, DEFAULT_CONFIG, DUEL_CONFIG, TRAIN_LENGTH } from '../src/config';
import { buildTrainingDeck, isOver, jokerHalf, jokerTime, newGame, nextQuestion, submitAnswer } from '../src/game';
import { dailySeed, grid, mulberry32, todayKey, dailyNumber } from '../src/daily';
import { BADGES, checkBadges, mastered } from '../src/badges';
import { migrate, masteryLevel, recordAnswer, weakness, importProfile, exportProfile } from '../src/storage';
import { matchAnswer } from '../src/match';
import { FACTS } from '../src/facts';
import type { GameConfig, GameState, Store } from '../src/types';

let fails = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fails++;
    console.log('  FAIL  ' + msg);
  } else console.log('  ok    ' + msg);
};

/** Joue une partie entière en répondant correctement une fois sur `everyN`. */
function play(g: GameState, everyN = 2) {
  let n = 0;
  while (!isOver(g) && n < 400) {
    const q = nextQuestion(g);
    n++;
    const right = n % everyN === 0;
    submitAnswer(g, right ? q.right : q.fmt === 'qcm' ? q.choices.find((c) => c !== q.right) ?? 'x' : 'zzz');
  }
  return n;
}

console.log('\n— série de 20 —');
let g = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm' });
let n = play(g);
ok(n === 20, `20 questions posées (${n})`);
ok(g.results.length === 20, `20 résultats pour la grille (${g.results.length})`);
ok(g.right === 10, `10 bonnes réponses (${g.right})`);
ok(g.score > 0, `score positif (${g.score})`);
ok(new Set(g.results).size <= 3, 'résultats dans le domaine attendu');

console.log('\n— survie —');
g = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm', len: 'surv' });
play(g, 2);
ok(g.lives <= 0, 'la survie s’arrête à 0 vie');
ok(g.asked === 5, `la partie s’arrête à la 3e erreur (${g.asked} questions)`);

console.log('\n— tour du monde —');
g = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm', len: 'all' });
ok(g.goal === 194, `objectif = 194 (${g.goal})`);
n = play(g, 3);
ok(n === 194, `194 questions (${n})`);
const codes = new Set<string>();
g = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm', len: 'all' });
while (!isOver(g)) {
  const q = nextQuestion(g);
  codes.add(q.country.code);
  submitAnswer(g, q.right);
}
ok(codes.size === 194, `chaque pays une seule fois (${codes.size})`);

console.log('\n— régions —');
for (const reg of ['AF', 'AS', 'EU', 'NA', 'SA', 'OC'] as const) {
  const gg = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm', reg });
  const q = nextQuestion(gg);
  ok(q.country.region === reg, `filtre ${reg}`);
}

console.log('\n— mode continent —');
g = newGame('free', { ...DEFAULT_CONFIG, mode: 'fr', fmt: 'txt' });
let q = nextQuestion(g);
ok(q.fmt === 'qcm', 'le mode continent force le QCM');
ok(q.choices.length === 6, `6 continents proposés (${q.choices.length})`);
ok(new Set(q.choices).size === 6, 'pas de doublon dans les continents');

console.log('\n— QCM : options valides —');
for (const diff of ['n', 'h', 'x'] as const) {
  const gg = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm', diff });
  let bad = 0;
  let dupes = 0;
  for (let i = 0; i < 60 && !isOver(gg); i++) {
    const qq = nextQuestion(gg);
    if (!qq.choices.includes(qq.right)) bad++;
    if (new Set(qq.choices).size !== qq.choices.length) dupes++;
    submitAnswer(gg, qq.right);
  }
  ok(bad === 0, `${diff} : la bonne réponse est toujours proposée`);
  ok(dupes === 0, `${diff} : aucune option en double`);
}

console.log('\n— duel —');
g = newGame('duel', DUEL_CONFIG);
let badRatio = 0;
let wrongWinner = 0;
for (let i = 0; i < 20; i++) {
  const qq = nextQuestion(g);
  const a = FACTS[qq.country.code][qq.metric!];
  const b = FACTS[qq.other!.code][qq.metric!];
  if (a < b) wrongWinner++;
  if (Math.max(a, b) / Math.min(a, b) < 1.15) badRatio++;
  if (qq.choices.length !== 2) wrongWinner++;
  submitAnswer(g, qq.right);
}
ok(wrongWinner === 0, 'le pays annoncé gagnant est bien le plus grand');
ok(badRatio === 0, 'aucun duel trop serré');
ok(g.right === 20 && isOver(g), 'duel terminé en 20 manches');

console.log('\n— défi du jour reproductible —');
const seedKey = todayKey();
const sig = () => {
  const gg = newGame('daily', DAILY_CONFIG, { seedRng: mulberry32(dailySeed(seedKey)) });
  const out: string[] = [];
  while (!isOver(gg)) {
    const qq = nextQuestion(gg);
    out.push(`${qq.country.code}/${qq.mode}/${qq.fmt}/${qq.choices.join('|')}`);
    submitAnswer(gg, qq.right);
  }
  return out.join('~');
};
ok(sig() === sig(), 'deux parties avec la même graine sont identiques');
const other = (() => {
  const gg = newGame('daily', DAILY_CONFIG, { seedRng: mulberry32(dailySeed('2026-01-01')) });
  const out: string[] = [];
  while (!isOver(gg)) {
    const qq = nextQuestion(gg);
    out.push(qq.country.code);
    submitAnswer(gg, qq.right);
  }
  return out.join('');
})();
ok(sig().slice(0, 40) !== other.slice(0, 40), 'un autre jour donne une autre partie');
ok(dailyNumber('2026-01-01') === 1 && dailyNumber('2026-01-02') === 2, 'numérotation des défis');

console.log('\n— grille de partage —');
ok(grid([2, 2, 1, 0, 3, 2]).split('\n').length === 2, 'grille sur 2 lignes pour 6 résultats');
ok(grid([2, 1, 0, 3]) === '🟩🟨🟥⬛', 'symboles corrects');

console.log('\n— jokers —');
g = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm' });
q = nextQuestion(g);
const half = jokerHalf(g);
ok(half?.kind === 'opts' && half.keep.includes(q.right), '50/50 garde la bonne réponse');
ok(half?.kind === 'opts' && half.keep.length < q.choices.length, '50/50 retire des options');
ok(jokerHalf(g) === null, 'le 50/50 ne sert qu’une fois');
const before = q.duration;
ok(jokerTime(g) !== null && q.duration > before, '+temps rallonge le chrono');
ok(jokerTime(g) === null, 'le +temps ne sert qu’une fois');
const scoreHinted = (() => {
  const gg = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm' });
  const qq = nextQuestion(gg);
  jokerHalf(gg);
  return submitAnswer(gg, qq.right).gained;
})();
const scorePlain = (() => {
  const gg = newGame('free', { ...DEFAULT_CONFIG, fmt: 'qcm' });
  const qq = nextQuestion(gg);
  return submitAnswer(gg, qq.right).gained;
})();
ok(scoreHinted < scorePlain, `le joker coûte des points (${scoreHinted} < ${scorePlain})`);
g = newGame('train', DEFAULT_CONFIG);
ok(!g.jokers.half && !g.jokers.time, 'pas de joker en entraînement');
q = nextQuestion(g);
ok(q.duration === Infinity, 'pas de chrono en entraînement');
ok(submitAnswer(g, q.right).gained > 0, 'l’entraînement calcule quand même des points');

console.log('\n— entraînement ciblé —');
const u = migrate({ name: 'Test', pin: 'x' });
const weakCodes = ['JP', 'PE', 'MN', 'GH', 'FJ'];
for (const c of COUNTRIES) for (let i = 0; i < 4; i++) recordAnswer(u, c.code, !weakCodes.includes(c.code));
const deck = buildTrainingDeck(DEFAULT_CONFIG, (c) => weakness(u.mastery[c.code]), TRAIN_LENGTH);
ok(deck.length === TRAIN_LENGTH, `${TRAIN_LENGTH} pays tirés (${deck.length})`);
ok(new Set(deck.map((c) => c.code)).size === deck.length, 'aucun doublon dans le paquet');
const firstFive = deck.slice(-5).map((c) => c.code);
ok(firstFive.filter((c) => weakCodes.includes(c)).length >= 4, `les pays ratés sortent en premier (${firstFive.join(',')})`);

console.log('\n— maîtrise —');
const u2 = migrate({ name: 'B', pin: 'x' });
ok(masteryLevel(u2.mastery['FR']) === 0, 'jamais vu = niveau 0');
recordAnswer(u2, 'FR', false);
ok(masteryLevel(u2.mastery['FR']) === 1, 'un raté = fragile');
for (let i = 0; i < 3; i++) recordAnswer(u2, 'FR', true);
ok(masteryLevel(u2.mastery['FR']) === 3, '3 réussites sur 4 = maîtrisé');
ok(u2.mastery['FR'].k === 3, 'la série en cours est suivie');
recordAnswer(u2, 'FR', false);
ok(u2.mastery['FR'].k === 0, 'un raté casse la série');

console.log('\n— badges —');
const u3 = migrate({ name: 'C', pin: 'x' });
u3.games = 1;
u3.bestStreak = 20; // main.ts met à jour le profil avant de tester les badges
let fresh = checkBadges(u3, {
  kind: 'free', cfg: { ...DEFAULT_CONFIG, diff: 'x' }, score: 9000, right: 20, asked: 20, best: 20, jokersUsed: 0, finished: true,
});
const ids = fresh.map((b) => b.id);
ok(ids.includes('first') && ids.includes('perfect') && ids.includes('purist'), `sans-faute extrême (${ids.join(',')})`);
ok(ids.includes('streak10') && ids.includes('extreme'), 'série et extrême débloqués');
ok(checkBadges(u3, null).length === 0, 'un badge ne se débloque pas deux fois');
for (const c of COUNTRIES) for (let i = 0; i < 4; i++) recordAnswer(u3, c.code, true);
ok(mastered(u3) === 194, `194 pays maîtrisés (${mastered(u3)})`);
ok(checkBadges(u3, null).map((b) => b.id).includes('mastery194'), 'badge Globe Expert');
ok(BADGES.length === new Set(BADGES.map((b) => b.id)).size, 'identifiants de badges uniques');

console.log('\n— réponses tolérantes —');
ok(matchAnswer('coree du sud', ['Corée du Sud'], false) === 2, 'accents ignorés');
ok(matchAnswer('Kinshassa', ['Kinshasa'], false) === 1, 'faute légère tolérée');
ok(matchAnswer('Paris', ['Berlin'], false) === 0, 'mauvaise réponse refusée');
ok(matchAnswer('Mali', ['Malte'], false) === 0, 'pays proches non confondus');

console.log('\n— migration d’un profil v1 —');
const old = { name: 'Vieux', pin: 'abc', points: 500, games: 3, bestStreak: 7, records: { 'fp-txt-h-s20-all': 400 } };
const m = migrate(old as never);
ok(m.points === 500 && m.records['fp-txt-h-s20-all'] === 400, 'les anciens champs sont conservés');
ok(!!m.mastery && !!m.badges && m.daily.streak === 0 && m.stats.right === 0, 'les nouveaux champs sont initialisés');
const store: Store = { users: {}, current: null, settings: { theme: 'auto', sound: true } };
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: () => null, setItem: () => {}, removeItem: () => {},
};
const imp = importProfile(store, exportProfile(m));
ok(imp.ok, 'export puis import fonctionne');
ok(importProfile(store, '{"app":"autre"}').ok === false, 'un fichier étranger est refusé');
const imp2 = importProfile(store, exportProfile(migrate({ name: 'Vieux', pin: 'zzz' } as never)));
ok(imp2.ok && Object.keys(store.users).length === 2, 'un homonyme ne remplace pas le profil existant');

console.log('\n— données —');
ok(COUNTRIES.every((c) => FACTS[c.code]), 'chaque pays a population et superficie');
ok(COUNTRIES.every((c) => FACTS[c.code].pop > 0 && FACTS[c.code].area > 0), 'aucune valeur nulle');
ok(new Set(COUNTRIES.map((c) => c.name)).size === 194, 'noms de pays uniques');

console.log(fails ? `\n${fails} test(s) en échec\n` : '\nTous les tests passent\n');
process.exit(fails ? 1 : 0);
