export type Region = 'AF' | 'AS' | 'EU' | 'NA' | 'SA' | 'OC';

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  capital: string;
  region: Region;
  nameAliases: string[];
  capitalAliases: string[];
}

/** fp drapeau→pays · pk pays→capitale · kp capitale→pays · fk drapeau→capitale · fr drapeau→continent · duel comparaison */
export type QuestionMode = 'fp' | 'pk' | 'kp' | 'fk' | 'fr' | 'duel';
export type Mode = Exclude<QuestionMode, 'duel'> | 'mix';
export type AnswerFormat = 'txt' | 'qcm';
export type Format = AnswerFormat | 'mix';
export type Difficulty = 'n' | 'h' | 'x';
export type Length = 's20' | 'surv' | 'all';
export type RegionFilter = Region | 'all';

/** Les quatre façons de lancer une partie. */
export type GameKind = 'free' | 'daily' | 'train' | 'duel';

export interface GameConfig {
  mode: Mode;
  fmt: Format;
  diff: Difficulty;
  len: Length;
  reg: RegionFilter;
}

export interface Mastery {
  s: number; // vues
  c: number; // réussies
  k: number; // série de bonnes réponses en cours
}

export interface DailyEntry {
  d: string; // AAAA-MM-JJ
  score: number;
  right: number;
  total: number;
  grid: string;
}

export interface LifetimeStats {
  right: number;
  wrong: number;
  txtRight: number; // bonnes réponses en saisie
  capRight: number; // capitales trouvées
  fastRight: number; // bonnes réponses en moins de 3 s
  seconds: number; // temps passé à répondre
}

export interface UserProfile {
  name: string;
  pin: string; // hash
  points: number;
  games: number;
  bestStreak: number;
  records: Record<string, number>;
  mastery: Record<string, Mastery>;
  badges: Record<string, string>; // id du badge → date d'obtention
  daily: { last: string | null; streak: number; best: number; history: DailyEntry[] };
  stats: LifetimeStats;
  regionsWon: Region[];
  created: string;
}

export interface Settings {
  theme: 'auto' | 'light' | 'dark';
  sound: boolean;
}

export interface Store {
  users: Record<string, UserProfile>;
  current: string | null;
  settings: Settings;
}

export interface Question {
  country: Country;
  other?: Country; // duel : l'adversaire
  metric?: 'pop' | 'area';
  mode: QuestionMode;
  fmt: AnswerFormat;
  type: 'p' | 'k' | 'r'; // réponse attendue : pays, capitale ou continent
  right: string;
  choices: string[]; // options du QCM (vide en saisie)
  t0: number;
  duration: number; // ms, Infinity en entraînement
  done: boolean;
  hinted: boolean; // un joker a été utilisé sur cette question
}

export interface Miss {
  country: Country;
  got: string | null;
  right: string;
}

export interface Jokers {
  half: boolean;
  time: boolean;
}

export interface GameState {
  kind: GameKind;
  cfg: GameConfig;
  deck: Country[];
  goal: number; // nombre de questions (Infinity en survie)
  score: number;
  streak: number;
  best: number;
  lives: number;
  right: number;
  asked: number;
  miss: Miss[];
  times: number[];
  results: (0 | 1 | 2 | 3)[]; // 3 = temps écoulé, pour la grille de partage
  jokers: Jokers;
  q: Question | null;
  wait?: number;
}
