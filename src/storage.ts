import type { GameConfig, Mastery, Settings, Store, UserProfile } from './types';
import { DEFAULT_CONFIG, MASTERY_MIN, MASTERY_RATE } from './config';

/**
 * Stockage local (localStorage). Pour une vraie app multi-appareils,
 * remplace ces fonctions par des appels à ton API backend.
 */
const KEY = 'globeExpert.v1';

const DEFAULT_SETTINGS: Settings = { theme: 'auto', sound: true };

/** Complète un profil venant d'une version antérieure avec les champs manquants. */
export function migrate(u: Partial<UserProfile> & { name: string; pin: string }): UserProfile {
  return {
    name: u.name,
    pin: u.pin,
    points: u.points ?? 0,
    games: u.games ?? 0,
    bestStreak: u.bestStreak ?? 0,
    records: u.records ?? {},
    mastery: u.mastery ?? {},
    badges: u.badges ?? {},
    daily: u.daily ?? { last: null, streak: 0, best: 0, history: [] },
    stats: u.stats ?? { right: 0, wrong: 0, txtRight: 0, capRight: 0, fastRight: 0, seconds: 0 },
    regionsWon: u.regionsWon ?? [],
    created: u.created ?? new Date().toISOString().slice(0, 10),
  };
}

export function loadStore(): Store {
  let raw: Partial<Store>;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<Store>;
  } catch {
    return { users: {}, current: null, settings: { ...DEFAULT_SETTINGS } };
  }
  const users: Record<string, UserProfile> = {};
  for (const [k, u] of Object.entries(raw.users ?? {})) users[k] = migrate(u);
  return { users, current: raw.current ?? null, settings: { ...DEFAULT_SETTINGS, ...raw.settings } };
}

export function saveStore(store: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* stockage indisponible : on continue sans sauvegarder */
  }
}

export function loadConfig(): GameConfig {
  try {
    return { ...DEFAULT_CONFIG, ...(JSON.parse(localStorage.getItem(KEY + '.cfg') ?? '') as Partial<GameConfig>) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(cfg: GameConfig): void {
  try {
    localStorage.setItem(KEY + '.cfg', JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

/** Hash simple (djb2) : ce n'est PAS une protection sérieuse, juste pour ne pas stocker le PIN en clair. */
export function hash(s: string): string {
  let h = 5381;
  for (const c of s) h = (h * 33) ^ c.charCodeAt(0);
  return (h >>> 0).toString(36);
}

export type LoginResult = { ok: true; user: UserProfile } | { ok: false; error: string };

export function login(store: Store, name: string, pin: string): LoginResult {
  name = name.trim();
  if (name.length < 2) return { ok: false, error: 'Pseudo trop court (2 caractères minimum).' };
  if (!/^\d{4}$/.test(pin)) return { ok: false, error: 'Le PIN doit contenir 4 chiffres.' };
  const key = name.toLowerCase();
  const existing = store.users[key];
  if (existing && existing.pin !== hash(key + pin)) return { ok: false, error: 'PIN incorrect pour ce pseudo.' };
  if (!existing) store.users[key] = migrate({ name, pin: hash(key + pin) });
  store.current = key;
  saveStore(store);
  return { ok: true, user: store.users[key] };
}

// ---------- maîtrise par pays ----------

export const EMPTY_MASTERY: Mastery = { s: 0, c: 0, k: 0 };

/** 0 inconnu · 1 fragile · 2 en progrès · 3 maîtrisé */
export function masteryLevel(m: Mastery | undefined): 0 | 1 | 2 | 3 {
  if (!m || !m.s) return 0;
  const rate = m.c / m.s;
  if (m.c >= MASTERY_MIN && rate >= MASTERY_RATE) return 3;
  if (rate >= 0.5) return 2;
  return 1;
}

export function recordAnswer(u: UserProfile, code: string, ok: boolean): void {
  const m = (u.mastery[code] ??= { s: 0, c: 0, k: 0 });
  m.s++;
  if (ok) {
    m.c++;
    m.k++;
  } else m.k = 0;
}

/** Plus le score est bas, plus le pays mérite d'être revu. */
export function weakness(m: Mastery | undefined): number {
  if (!m || !m.s) return 0.45; // jamais vu : à découvrir, mais après les ratés
  return 1 - m.c / m.s + (m.k ? 0 : 0.2);
}

// ---------- export / import d'un profil ----------

export function exportProfile(u: UserProfile): string {
  return JSON.stringify({ app: 'globe-expert', v: 1, profile: u }, null, 2);
}

export type ImportResult = { ok: true; user: UserProfile } | { ok: false; error: string };

export function importProfile(store: Store, text: string): ImportResult {
  let data: { app?: string; profile?: Partial<UserProfile> & { name?: string; pin?: string } };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    return { ok: false, error: 'Fichier illisible : ce n’est pas du JSON.' };
  }
  if (data.app !== 'globe-expert' || !data.profile?.name || !data.profile?.pin) {
    return { ok: false, error: 'Ce fichier n’est pas un profil Globe Expert.' };
  }
  const user = migrate(data.profile as UserProfile);
  let key = user.name.toLowerCase();
  if (store.users[key] && store.users[key].pin !== user.pin) {
    // même pseudo, autre profil : on ne l'écrase pas
    let i = 2;
    while (store.users[`${key}-${i}`]) i++;
    key = `${key}-${i}`;
    user.name = `${user.name} (${i})`;
  }
  store.users[key] = user;
  store.current = key;
  saveStore(store);
  return { ok: true, user };
}
