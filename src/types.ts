export type Region = 'AF' | 'AS' | 'EU' | 'NA' | 'SA' | 'OC';

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  capital: string;
  region: Region;
  nameAliases: string[];
  capitalAliases: string[];
}

export type QuestionMode = 'fp' | 'pk' | 'kp' | 'fk'; // flag→pays, pays→capitale, capitale→pays, flag→capitale
export type Mode = QuestionMode | 'mix';
export type AnswerFormat = 'txt' | 'qcm';
export type Format = AnswerFormat | 'mix';
export type Difficulty = 'n' | 'h' | 'x';
export type Length = 's20' | 'surv';
export type RegionFilter = Region | 'all';

export interface GameConfig {
  mode: Mode;
  fmt: Format;
  diff: Difficulty;
  len: Length;
  reg: RegionFilter;
}

export interface UserProfile {
  name: string;
  pin: string; // hash
  points: number;
  games: number;
  bestStreak: number;
  records: Record<string, number>;
}

export interface Store {
  users: Record<string, UserProfile>;
  current: string | null;
}

export interface Question {
  country: Country;
  mode: QuestionMode;
  fmt: AnswerFormat;
  type: 'p' | 'k'; // on attend un pays ou une capitale
  right: string;
  t0: number;
  duration: number;
  done: boolean;
}

export interface Miss {
  country: Country;
  got: string | null;
}

export interface GameState {
  cfg: GameConfig;
  deck: Country[];
  score: number;
  streak: number;
  best: number;
  lives: number;
  right: number;
  asked: number;
  miss: Miss[];
  times: number[];
  q: Question | null;
  wait?: number;
}
