import { COUNTRIES } from './countries';
import { REGIONS } from './config';
import { masteryLevel } from './storage';
import type { GameConfig, GameKind, UserProfile } from './types';

/** Ce qu'on sait de la partie qui vient de finir, pour tester les badges. */
export interface GameSummary {
  kind: GameKind;
  cfg: GameConfig;
  score: number;
  right: number;
  asked: number;
  best: number;
  jokersUsed: number;
  finished: boolean; // la partie est allée jusqu'au bout
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  desc: string;
  /** Progression affichée dans le profil : [actuel, objectif]. */
  progress?: (u: UserProfile) => [number, number];
  test: (u: UserProfile, g: GameSummary | null) => boolean;
}

export const mastered = (u: UserProfile): number =>
  COUNTRIES.reduce((n, c) => n + (masteryLevel(u.mastery[c.code]) === 3 ? 1 : 0), 0);

const perfect = (g: GameSummary | null): g is GameSummary =>
  !!g && g.finished && g.asked >= 20 && g.right === g.asked;

export const BADGES: Badge[] = [
  { id: 'first', icon: '🧭', name: 'Premier cap', desc: 'Terminer une partie.', test: (u) => u.games >= 1 },
  { id: 'perfect', icon: '🎯', name: 'Sans faute', desc: 'Un 20/20 sur une série complète.', test: (_, g) => perfect(g) },
  {
    id: 'purist', icon: '💎', name: 'Diamant', desc: 'Un sans-faute en Extrême, sans joker.',
    test: (_, g) => perfect(g) && g.cfg.diff === 'x' && g.jokersUsed === 0,
  },
  {
    id: 'streak10', icon: '🔟', name: 'Série de 10', desc: '10 bonnes réponses d’affilée.',
    progress: (u) => [Math.min(u.bestStreak, 10), 10], test: (u) => u.bestStreak >= 10,
  },
  {
    id: 'streak25', icon: '⚡', name: 'Série de 25', desc: '25 bonnes réponses d’affilée.',
    progress: (u) => [Math.min(u.bestStreak, 25), 25], test: (u) => u.bestStreak >= 25,
  },
  {
    id: 'lightning', icon: '🚀', name: 'Réflexes', desc: '50 bonnes réponses en moins de 3 secondes.',
    progress: (u) => [Math.min(u.stats.fastRight, 50), 50], test: (u) => u.stats.fastRight >= 50,
  },
  {
    id: 'extreme', icon: '🔥', name: 'Zone extrême', desc: '15 bonnes réponses dans une partie en Extrême.',
    test: (_, g) => !!g && g.cfg.diff === 'x' && g.right >= 15,
  },
  {
    id: 'world', icon: '🌍', name: 'Tour du monde', desc: 'Finir une partie « Tour du monde » (194 pays).',
    test: (_, g) => !!g && g.cfg.len === 'all' && g.finished,
  },
  {
    id: 'cosmo', icon: '🧳', name: 'Cosmopolite', desc: 'Réussir une partie dans chacun des 6 continents.',
    progress: (u) => [u.regionsWon.length, REGIONS.length], test: (u) => u.regionsWon.length >= REGIONS.length,
  },
  {
    id: 'duelist', icon: '⚖️', name: 'Expert-comptable', desc: '16 bonnes réponses dans un duel.',
    test: (_, g) => !!g && g.kind === 'duel' && g.right >= 16,
  },
  {
    id: 'typist', icon: '⌨️', name: 'Dactylo', desc: '100 bonnes réponses en saisie libre.',
    progress: (u) => [Math.min(u.stats.txtRight, 100), 100], test: (u) => u.stats.txtRight >= 100,
  },
  {
    id: 'capitals', icon: '🏛️', name: 'Maître des capitales', desc: '150 capitales trouvées.',
    progress: (u) => [Math.min(u.stats.capRight, 150), 150], test: (u) => u.stats.capRight >= 150,
  },
  {
    id: 'daily3', icon: '📅', name: 'Habitué', desc: '3 défis du jour d’affilée.',
    progress: (u) => [Math.min(u.daily.best, 3), 3], test: (u) => u.daily.best >= 3,
  },
  {
    id: 'daily7', icon: '🗓️', name: 'Semaine pleine', desc: '7 défis du jour d’affilée.',
    progress: (u) => [Math.min(u.daily.best, 7), 7], test: (u) => u.daily.best >= 7,
  },
  {
    id: 'daily30', icon: '🏔️', name: 'Inébranlable', desc: '30 défis du jour d’affilée.',
    progress: (u) => [Math.min(u.daily.best, 30), 30], test: (u) => u.daily.best >= 30,
  },
  {
    id: 'mastery50', icon: '📗', name: 'Bon élève', desc: '50 pays maîtrisés dans l’atlas.',
    progress: (u) => [Math.min(mastered(u), 50), 50], test: (u) => mastered(u) >= 50,
  },
  {
    id: 'mastery194', icon: '👑', name: 'Globe Expert', desc: 'Les 194 pays maîtrisés.',
    progress: (u) => [mastered(u), 194], test: (u) => mastered(u) >= 194,
  },
  {
    id: 'scholar', icon: '🧠', name: 'Érudit', desc: '25 000 points cumulés.',
    progress: (u) => [Math.min(u.points, 25000), 25000], test: (u) => u.points >= 25000,
  },
  {
    id: 'veteran', icon: '🎖️', name: 'Vétéran', desc: '50 parties terminées.',
    progress: (u) => [Math.min(u.games, 50), 50], test: (u) => u.games >= 50,
  },
];

export const BADGE_BY_ID = new Map(BADGES.map((b) => [b.id, b]));

/** Débloque ce qui peut l'être et renvoie les nouveaux badges. */
export function checkBadges(u: UserProfile, g: GameSummary | null): Badge[] {
  const today = new Date().toISOString().slice(0, 10);
  const fresh: Badge[] = [];
  for (const b of BADGES) {
    if (u.badges[b.id]) continue;
    let ok = false;
    try {
      ok = b.test(u, g);
    } catch {
      ok = false;
    }
    if (ok) {
      u.badges[b.id] = today;
      fresh.push(b);
    }
  }
  return fresh;
}
