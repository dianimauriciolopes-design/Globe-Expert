import type { DailyEntry, UserProfile } from './types';

/** Générateur pseudo-aléatoire déterministe (mulberry32) : même graine = même partie. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Date locale au format AAAA-MM-JJ (le défi change à minuit, heure du joueur). */
export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function yesterdayKey(d = new Date()): string {
  return todayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
}

export function prettyDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-CH', { day: '2-digit', month: 'long', year: 'numeric' });
}

/** Numéro du défi : jours écoulés depuis le lancement. */
const EPOCH = Date.UTC(2026, 0, 1);
export function dailyNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000) + 1;
}

export function dailySeed(key: string): number {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const MARK = ['🟥', '🟨', '🟩', '⬛']; // faux · presque · juste · temps écoulé

export function grid(results: (0 | 1 | 2 | 3)[]): string {
  const rows: string[] = [];
  for (let i = 0; i < results.length; i += 5) rows.push(results.slice(i, i + 5).map((r) => MARK[r]).join(''));
  return rows.join('\n');
}

export function shareText(e: DailyEntry, streak: number): string {
  const head = `Globe Expert · Défi n°${dailyNumber(e.d)} — ${e.score.toLocaleString('fr-CH')} pts`;
  const line = `${e.right}/${e.total} bonnes réponses${streak > 1 ? ` · ${streak} jours d'affilée 🔥` : ''}`;
  return `${head}\n${line}\n\n${e.grid}`;
}

/** Met à jour la série de jours et range la partie dans l'historique (30 derniers jours). */
export function pushDaily(u: UserProfile, entry: DailyEntry): void {
  const prev = u.daily.last;
  if (prev === entry.d) return;
  u.daily.streak = prev === yesterdayKey(new Date(entry.d + 'T12:00:00')) ? u.daily.streak + 1 : 1;
  u.daily.best = Math.max(u.daily.best, u.daily.streak);
  u.daily.last = entry.d;
  u.daily.history = [entry, ...u.daily.history].slice(0, 30);
}

export function playedToday(u: UserProfile | null): DailyEntry | null {
  if (!u) return null;
  const k = todayKey();
  return u.daily.history.find((h) => h.d === k) ?? null;
}
