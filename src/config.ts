import type { Difficulty, GameConfig, Region } from './types';

export const OPTIONS: Record<keyof GameConfig, [string, string][]> = {
  mode: [
    ['fp', 'Drapeau → Pays'], ['pk', 'Pays → Capitale'], ['kp', 'Capitale → Pays'],
    ['fk', 'Drapeau → Capitale'], ['fr', 'Drapeau → Continent'], ['mix', 'Mixte'],
  ],
  fmt: [['txt', 'Saisie'], ['qcm', 'QCM'], ['mix', 'Mixte']],
  diff: [['n', 'Normal'], ['h', 'Difficile'], ['x', 'Extrême']],
  len: [['s20', 'Série de 20'], ['surv', 'Survie (3 vies)'], ['all', 'Tour du monde']],
  reg: [['all', 'Monde'], ['AF', 'Afrique'], ['AS', 'Asie'], ['EU', 'Europe'], ['NA', 'Am. du Nord'], ['SA', 'Am. du Sud'], ['OC', 'Océanie']],
};

export const REGION_NAME: Record<Region, string> = {
  AF: 'Afrique', AS: 'Asie', EU: 'Europe', NA: 'Amérique du Nord', SA: 'Amérique du Sud', OC: 'Océanie',
};
export const REGIONS = Object.keys(REGION_NAME) as Region[];

/** t = secondes par question (×1,4 en saisie), mul = multiplicateur de points, opts = nb de choix en QCM */
export const DIFFICULTY: Record<Difficulty, { t: number; mul: number; opts: number; note: string }> = {
  n: { t: 20, mul: 1, opts: 4, note: 'Normal : 20 s par question, choix au hasard.' },
  h: { t: 12, mul: 1.5, opts: 4, note: 'Difficile : 12 s, les fausses réponses viennent du même continent.' },
  x: { t: 7, mul: 2.2, opts: 6, note: 'Extrême : 7 s, 6 choix avec des drapeaux quasi identiques, pays rares en priorité.' },
};

export const GAME_LENGTH = 20;
export const TRAIN_LENGTH = 15;
export const DUEL_LENGTH = 20;
export const LIVES = 3;
/** Un pays est « maîtrisé » à partir de 3 bonnes réponses et 75 % de réussite. */
export const MASTERY_MIN = 3;
export const MASTERY_RATE = 0.75;

/** Groupes de drapeaux qui se ressemblent (utilisés comme pièges en Extrême) */
export const LOOKALIKES: string[][] = [
  ['TD', 'RO', 'AD', 'MD'], ['ID', 'MC', 'PL', 'SG'], ['NL', 'LU', 'FR', 'RU', 'HR', 'SK', 'SI', 'RS', 'PY'],
  ['AU', 'NZ', 'FJ', 'TV'], ['IE', 'CI', 'IT', 'MX', 'NE', 'IN'], ['NO', 'IS', 'DK', 'FI', 'SE'],
  ['ML', 'SN', 'GN', 'CM', 'GH', 'BO', 'ET', 'LT'], ['LV', 'AT', 'LB', 'PE', 'CA'], ['CO', 'EC', 'VE'],
  ['HN', 'NI', 'SV', 'GT', 'AR'], ['JO', 'SD', 'AE', 'KW'], ['YE', 'EG', 'SY', 'IQ'], ['QA', 'BH'],
  ['DZ', 'PK', 'MR', 'TR', 'TN'], ['LR', 'US', 'MY'], ['DO', 'PA', 'CU'], ['GA', 'RW', 'SL', 'CF'],
];

/** Pays peu connus, posés en premier en Extrême */
export const RARE = new Set(
  'KM GQ ER SZ ST SC BT BN TL TJ TM KG LI SM MK AG DM GD KN LC VC BB BZ KI MH FM NR PW WS SB TO TV VU SR GY MV LS BI DJ GW'.split(' '),
);

export const label = (k: keyof GameConfig, v: string): string => OPTIONS[k].find(([key]) => key === v)?.[1] ?? v;

export const configKey = (c: GameConfig): string => [c.mode, c.fmt, c.diff, c.len, c.reg].join('-');

export const configText = (c: GameConfig): string =>
  (Object.keys(OPTIONS) as (keyof GameConfig)[]).map((k) => label(k, c[k])).join(' · ');

export const DEFAULT_CONFIG: GameConfig = { mode: 'fp', fmt: 'txt', diff: 'h', len: 's20', reg: 'all' };

/** Le défi du jour est le même pour tout le monde : config figée, tirage issu de la date. */
export const DAILY_CONFIG: GameConfig = { mode: 'mix', fmt: 'mix', diff: 'h', len: 's20', reg: 'all' };
export const DUEL_CONFIG: GameConfig = { mode: 'fp', fmt: 'qcm', diff: 'h', len: 's20', reg: 'all' };
