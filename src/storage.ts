import type { GameConfig, Store, UserProfile } from './types';
import { DEFAULT_CONFIG } from './config';

/**
 * Stockage local (localStorage). Pour une vraie app multi-appareils,
 * remplace ces fonctions par des appels à ton API backend.
 */
const KEY = 'globeExpert.v1';

export function loadStore(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as Store;
  } catch {
    return { users: {}, current: null };
  }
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
  if (!existing) store.users[key] = { name, pin: hash(key + pin), points: 0, games: 0, bestStreak: 0, records: {} };
  store.current = key;
  saveStore(store);
  return { ok: true, user: store.users[key] };
}
