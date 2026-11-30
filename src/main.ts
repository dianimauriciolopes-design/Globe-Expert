import './style.css';
import { COUNTRIES } from './countries';
import {
  DAILY_CONFIG, DIFFICULTY, DUEL_CONFIG, MASTERY_MIN, OPTIONS, REGIONS, REGION_NAME,
  TRAIN_LENGTH, configKey, configText,
} from './config';
import { FACTS, fmtArea, fmtPop } from './facts';
import {
  buildTrainingDeck, isOver, jokerHalf, jokerTime, newGame, nextQuestion, resetRng, shuffle, submitAnswer,
} from './game';
import { BADGES, checkBadges, mastered, type Badge, type GameSummary } from './badges';
import { dailyNumber, dailySeed, grid, mulberry32, playedToday, prettyDate, pushDaily, shareText, todayKey } from './daily';
import {
  exportProfile, importProfile, loadConfig, loadStore, login, masteryLevel, recordAnswer,
  saveConfig, saveStore, weakness,
} from './storage';
import { setSound, sfx } from './sound';
import type { Country, GameConfig, GameKind, GameState, Region, UserProfile } from './types';

// ---------- helpers ----------
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmtNum = (n: number) => Math.round(n).toLocaleString('fr-CH');
const flagUrl = (c: Country | string) => `${import.meta.env.BASE_URL}flags/${typeof c === 'string' ? c : c.code}.svg`;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

type Screen = 'login' | 'hub' | 'menu' | 'game' | 'end' | 'board' | 'atlas';
const SCREENS: Screen[] = ['login', 'hub', 'menu', 'game', 'end', 'board', 'atlas'];

// ---------- état ----------
const store = loadStore();
let cfg: GameConfig = loadConfig();
let user: { name: string; guest?: boolean } | null = null;
let G: GameState | null = null;
let tick: number | undefined;
let lastBadges: Badge[] = [];

const profile = (): UserProfile | null => (user && !user.guest ? store.users[user.name.toLowerCase()] ?? null : null);

function toast(icon: string, text: string, sub = ''): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<i>${icon}</i><div>${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  $('toasts').append(el);
  setTimeout(() => el.remove(), 4200);
}

function openDialog(html: string): void {
  $('ficheBody').innerHTML = html;
  const d = $<HTMLDialogElement>('fiche');
  if (!d.open) d.showModal();
}

async function copy(text: string, label = 'Résultat copié'): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast('📋', label, 'Colle-le où tu veux.');
  } catch {
    openDialog(`<h3>Copie manuelle</h3><p class="lead">Ton navigateur bloque le presse-papiers.</p><pre class="share">${esc(text)}</pre>`);
  }
}

// ---------- réglages (thème, son) ----------
function applySettings(): void {
  const { theme, sound } = store.settings;
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
  $('themeBtn').textContent = theme === 'auto' ? '◐' : theme === 'light' ? '☀' : '☾';
  $('themeBtn').title = `Thème : ${theme === 'auto' ? 'automatique' : theme === 'light' ? 'clair' : 'sombre'}`;
  $('soundBtn').setAttribute('aria-pressed', String(sound));
  $('soundBtn').title = sound ? 'Son activé' : 'Son coupé';
  setSound(sound);
}
$('themeBtn').onclick = () => {
  const order = ['auto', 'light', 'dark'] as const;
  store.settings.theme = order[(order.indexOf(store.settings.theme) + 1) % 3];
  applySettings();
  saveStore(store);
};
$('soundBtn').onclick = () => {
  store.settings.sound = !store.settings.sound;
  applySettings();
  saveStore(store);
  if (store.settings.sound) sfx.right();
};

// ---------- navigation ----------
function show(id: Screen): void {
  SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
  $('nav').classList.toggle('hidden', !user);
  $('logout').classList.toggle('hidden', !user);
  const map: Partial<Record<Screen, string>> = { hub: 'navHome', atlas: 'navAtlas', board: 'navBoard' };
  (['navHome', 'navAtlas', 'navBoard'] as const).forEach((n) =>
    map[id] === n ? $(n).setAttribute('aria-current', 'page') : $(n).removeAttribute('aria-current'),
  );
  window.scrollTo(0, 0);
}

const goHome = () => {
  renderHub();
  show('hub');
};
$('navHome').onclick = $('brand').onclick = (e) => {
  e.preventDefault();
  if (user) goHome();
};
$('navAtlas').onclick = () => {
  renderAtlas();
  show('atlas');
};
$('navBoard').onclick = () => {
  renderBoard();
  show('board');
};
$('boardBack').onclick = $('endHome').onclick = goHome;
$('menuBack').onclick = goHome;
$('logout').onclick = () => {
  user = null;
  store.current = null;
  saveStore(store);
  show('login');
};

// ---------- connexion ----------
$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const res = login(store, $<HTMLInputElement>('pseudo').value, $<HTMLInputElement>('pin').value.trim());
  if (!res.ok) {
    $('loginErr').textContent = res.error;
    return;
  }
  user = { name: res.user.name };
  $('loginErr').textContent = '';
  $<HTMLInputElement>('pin').value = '';
  goHome();
});
$('guest').onclick = () => {
  user = { name: 'Invité', guest: true };
  goHome();
};
$('importBtn').onclick = () => $<HTMLInputElement>('importFile').click();
$<HTMLInputElement>('importFile').addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const res = importProfile(store, await file.text());
  ($('importFile') as HTMLInputElement).value = '';
  if (!res.ok) {
    $('loginErr').textContent = res.error;
    return;
  }
  user = { name: res.user.name };
  toast('📥', 'Profil importé', `${res.user.name} · ${fmtNum(res.user.points)} pts`);
  goHome();
});
$('exportBtn').onclick = () => {
  const u = profile();
  if (!u) return;
  const url = URL.createObjectURL(new Blob([exportProfile(u)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `globe-expert-${u.name.toLowerCase().replace(/\W+/g, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ---------- accueil ----------
function renderHub(): void {
  const u = profile();
  $('helloKicker').textContent = u ? 'Bon retour' : 'Mode invité';
  $('helloName').textContent = user?.name ?? 'Joueur';
  const stats: [string, string][] = [
    ['Points', fmtNum(u?.points ?? 0)],
    ['Parties', String(u?.games ?? 0)],
    ['Pays maîtrisés', `${u ? mastered(u) : 0}/194`],
    ['Série de jours', String(u?.daily.streak ?? 0)],
  ];
  $('hubStats').innerHTML = stats.map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`).join('');

  const entry = playedToday(u);
  const key = todayKey();
  $('dailyTag').textContent = u && u.daily.streak > 1 ? `${u.daily.streak} jours 🔥` : `N°${dailyNumber(key)}`;
  $('dailyFoot').textContent = entry ? `Fait · ${fmtNum(entry.score)} pts · ${entry.right}/${entry.total}` : 'Pas encore joué aujourd’hui';
  $('tileDaily').classList.toggle('done', !!entry);

  const rec = u?.records[configKey(cfg)];
  $('freeTag').textContent = DIFFICULTY[cfg.diff].note.split(' :')[0];
  $('freeFoot').textContent = rec ? `Record : ${fmtNum(rec)} pts` : 'Aucun record sur ce réglage';
  const weak = u ? COUNTRIES.filter((c) => masteryLevel(u.mastery[c.code]) === 1).length : 0;
  $('trainFoot').textContent = u
    ? weak
      ? `${weak} pays à consolider`
      : 'Révise les pays jamais vus'
    : 'Connecte-toi pour un ciblage précis';
  const dRec = u?.records['duel'];
  $('duelFoot').textContent = dRec ? `Record : ${fmtNum(dRec)} pts` : '20 duels, 10 s chacun';

  // bandeau de badges
  const owned = BADGES.filter((b) => u?.badges[b.id]);
  const locked = BADGES.filter((b) => !u?.badges[b.id]);
  const shown = [...owned, ...locked].slice(0, 11);
  $('badgeStrip').innerHTML =
    shown
      .map((b) => `<span class="tok${u?.badges[b.id] ? '' : ' off'}" title="${esc(b.name)} — ${esc(b.desc)}">${b.icon}</span>`)
      .join('') + `<span class="more">${owned.length}/${BADGES.length} badges</span>`;
}

$('tileDaily').onclick = () => {
  const u = profile();
  const entry = playedToday(u);
  if (entry && u) {
    openDialog(
      `<h3>Défi n°${dailyNumber(entry.d)}</h3><p class="lead">${esc(prettyDate(entry.d))}</p>` +
        `<div class="share"><pre>${esc(entry.grid)}</pre><b>${fmtNum(entry.score)} pts · ${entry.right}/${entry.total}</b></div>` +
        `<div class="row"><button class="btn" id="dlgCopy">Copier le résultat</button></div>` +
        `<p class="note">Un seul défi par jour. Le prochain arrive à minuit.</p>`,
    );
    $('dlgCopy').onclick = () => void copy(shareText(entry, u.daily.streak));
    return;
  }
  startGame('daily');
};
$('tileFree').onclick = () => {
  renderMenu();
  show('menu');
};
$('tileTrain').onclick = () => startGame('train');
$('tileDuel').onclick = () => startGame('duel');

// ---------- réglages de partie libre ----------
function renderMenu(): void {
  document.querySelectorAll<HTMLElement>('#menu .seg').forEach((seg) => {
    const k = seg.dataset.k as keyof GameConfig;
    seg.innerHTML = OPTIONS[k]
      .map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${cfg[k] === v}">${l}</button>`)
      .join('');
  });
  const rec = profile()?.records[configKey(cfg)];
  $('recVal').textContent = rec ? fmtNum(rec) : '–';
  $('recLabel').textContent = user?.guest ? 'Records non enregistrés en invité' : 'Ton record pour ce défi';
  const extra = cfg.len === 'all' ? ' Tour du monde : les 194 pays d’affilée.' : '';
  $('diffNote').textContent = DIFFICULTY[cfg.diff].note + ' Saisie = points ×1,5.' + extra;
}

document.querySelectorAll<HTMLElement>('#menu .seg').forEach((seg) =>
  seg.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    cfg = { ...cfg, [seg.dataset.k!]: b.dataset.v };
    saveConfig(cfg);
    renderMenu();
  }),
);
$('start').onclick = () => startGame('free');

// ---------- partie ----------
const hearts = (n: number) => '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, 3 - n));
const ASK: Record<string, string> = {
  fp: 'Quel est ce pays ?',
  pk: 'Quelle est sa capitale ?',
  kp: 'De quel pays est-ce la capitale ?',
  fk: 'Quelle est la capitale de ce pays ?',
  fr: 'Sur quel continent ?',
  duel: '',
};

function startGame(kind: GameKind): void {
  lastBadges = [];
  if (kind === 'daily') {
    G = newGame('daily', DAILY_CONFIG, { seedRng: mulberry32(dailySeed(todayKey())) });
  } else if (kind === 'train') {
    resetRng(); // le paquet se construit avant newGame : on repart du vrai hasard
    const u = profile();
    const tcfg: GameConfig = { ...cfg, diff: 'n', len: 's20' };
    const deck = buildTrainingDeck(tcfg, (c) => weakness(u?.mastery[c.code]), TRAIN_LENGTH);
    G = newGame('train', tcfg, { deck, goal: Math.min(TRAIN_LENGTH, deck.length) });
  } else if (kind === 'duel') {
    G = newGame('duel', DUEL_CONFIG);
  } else {
    G = newGame('free', cfg);
  }
  show('game');
  next();
}

function armBar(remaining: number): void {
  const q = G!.q!;
  const bar = $('bar');
  const wrap = $('timerWrap');
  bar.classList.remove('low', 'out');
  bar.style.transition = 'none';
  if (!Number.isFinite(q.duration)) {
    wrap.classList.add('off');
    bar.style.transform = 'scaleX(1)';
    return;
  }
  wrap.classList.remove('off');
  bar.style.transform = `scaleX(${Math.max(0, Math.min(1, remaining / q.duration))})`;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      bar.style.transition = `transform ${remaining}ms linear`;
      bar.style.transform = 'scaleX(0)';
    }),
  );
}

function renderJokers(): void {
  const g = G!;
  const on = g.kind !== 'train';
  $('jokers').classList.toggle('hidden', !on);
  if (!on) return;
  const done = !!g.q?.done;
  $<HTMLButtonElement>('jHalf').disabled = !g.jokers.half || done || g.q?.mode === 'duel';
  $<HTMLButtonElement>('jTime').disabled = !g.jokers.time || done || !Number.isFinite(g.q?.duration ?? 0);
}

function next(): void {
  clearInterval(tick);
  const g = G!;
  if (isOver(g)) return end();
  const q = nextQuestion(g);
  const c = q.country;

  const surv = g.kind !== 'duel' && g.cfg.len === 'surv';
  $('progLabel').textContent = surv ? 'Vies' : 'Question';
  $('prog').textContent = surv ? hearts(g.lives) : `${g.asked}/${Number.isFinite(g.goal) ? g.goal : '∞'}`;
  $('score').textContent = fmtNum(g.score);
  $('streak').textContent = String(g.streak);

  if (q.mode === 'duel') {
    const o = q.other!;
    $('ask').textContent = q.metric === 'pop' ? 'Lequel est le plus peuplé ?' : 'Lequel est le plus vaste ?';
    $('prompt').innerHTML = `<div class="word">${q.metric === 'pop' ? 'Population' : 'Superficie'}<span class="sub">Duel ${g.asked}/${g.goal}</span></div>`;
    const pair = [c, o];
    $('zone').innerHTML = `<div class="opts duel">${q.choices
      .map((nm) => {
        const k = pair.find((x) => x.name === nm)!;
        return `<button type="button" data-o="${esc(nm)}"><img src="${flagUrl(k)}" alt=""><span>${esc(nm)}</span></button>`;
      })
      .join('')}</div>`;
  } else {
    $('ask').textContent = ASK[q.mode];
    $('prompt').innerHTML =
      q.mode === 'fp' || q.mode === 'fk' || q.mode === 'fr'
        ? `<img src="${flagUrl(c)}" alt="Drapeau à identifier">`
        : `<div class="word">${esc(q.mode === 'pk' ? c.name : c.capital)}</div>`;

    if (q.fmt === 'qcm') {
      $('zone').innerHTML = `<div class="opts">${q.choices
        .map((o, i) => `<button type="button" data-o="${esc(o)}"><span class="k">${i + 1}</span>${esc(o)}</button>`)
        .join('')}</div>`;
    } else {
      const ph = q.type === 'p' ? 'Nom du pays' : 'Nom de la capitale';
      $('zone').innerHTML = `<form class="answer" id="af"><input class="t" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}" aria-label="Ta réponse"><button class="btn" type="submit">Valider</button></form>`;
      setTimeout(() => $('ans')?.focus(), 30);
    }
  }
  $('fb').innerHTML = '';
  renderJokers();
  armBar(q.duration);

  if (!Number.isFinite(q.duration)) return;
  let warned = false;
  tick = window.setInterval(() => {
    const el = performance.now() - q.t0;
    if (el > q.duration * 0.7) {
      $('bar').classList.add('low');
      if (!warned) {
        warned = true;
        sfx.tick();
      }
    }
    if (el >= q.duration) answer(null);
  }, 100);
}

function fiche(c: Country): string {
  const f = FACTS[c.code];
  return `${esc(c.capital)} · ${REGION_NAME[c.region]}${f ? ` · ${fmtPop(f.pop)} hab. · ${fmtArea(f.area)}` : ''}`;
}

function answer(value: string | null): void {
  const g = G!;
  const q = g.q;
  if (!q || q.done) return;
  clearInterval(tick);
  const bar = $('bar');
  const frozen = getComputedStyle(bar).transform;
  bar.style.transition = 'none';
  bar.style.transform = frozen;

  const { quality, gained, elapsed, timeout } = submitAnswer(g, value);
  const c = q.country;

  // mémoire du joueur (hors duel : le duel ne teste pas la connaissance du drapeau)
  const u = profile();
  if (u) {
    if (q.mode !== 'duel') recordAnswer(u, c.code, quality > 0);
    const s = u.stats;
    if (quality) {
      s.right++;
      if (q.fmt === 'txt') s.txtRight++;
      if (q.type === 'k') s.capRight++;
      if (elapsed < 3000) s.fastRight++;
    } else s.wrong++;
    s.seconds += Math.min(elapsed, 60000) / 1000;
  }

  if (q.fmt === 'qcm') {
    document.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) => {
      b.disabled = true;
      if (b.dataset.o === q.right) b.classList.add('ok');
      else if (b.dataset.o === value) b.classList.add('ko');
      if (q.mode === 'duel' && q.metric) {
        const k = [c, q.other!].find((x) => x.name === b.dataset.o);
        if (k) b.insertAdjacentHTML('beforeend', `<span class="val">${q.metric === 'pop' ? `${fmtPop(FACTS[k.code].pop)} hab.` : fmtArea(FACTS[k.code].area)}</span>`);
      }
    });
  } else {
    const input = $<HTMLInputElement>('ans');
    if (input) input.disabled = true;
  }

  if (quality === 2) sfx.right(g.streak);
  else if (quality === 1) sfx.almost();
  else if (timeout) sfx.timeout();
  else sfx.wrong();

  const detail = q.mode === 'duel' ? `${esc(c.name)} devance ${esc(q.other!.name)}` : fiche(c);
  $('fb').innerHTML = quality
    ? `<div class="fb ok"><span class="pts">+${fmtNum(gained)}</span>${quality === 1 ? `Presque — on écrit « ${esc(q.right)} »` : 'Correct'}<small>${detail}</small></div>`
    : `<div class="fb ko"><span class="pts">${timeout ? '⏱' : '✕'}</span>${timeout ? 'Temps écoulé' : 'Raté'} — ${esc(q.right)}<small>${detail}</small></div>`;
  $('score').textContent = fmtNum(g.score);
  $('streak').textContent = String(g.streak);
  if (g.kind !== 'duel' && g.cfg.len === 'surv') $('prog').textContent = hearts(g.lives);
  renderJokers();
  g.wait = window.setTimeout(next, quality ? 1150 : 2400);
}

// jokers
$('jHalf').onclick = () => {
  const r = jokerHalf(G!);
  if (!r) return;
  sfx.joker();
  if (r.kind === 'opts') {
    document.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) => {
      if (!r.keep.includes(b.dataset.o!)) {
        b.classList.add('gone');
        b.disabled = true;
      }
    });
  } else {
    $('zone').insertAdjacentHTML('beforeend', `<div class="hint">${esc(r.text)}</div>`);
  }
  renderJokers();
};
$('jTime').onclick = () => {
  const remaining = jokerTime(G!);
  if (remaining === null) return;
  sfx.joker();
  armBar(remaining);
  renderJokers();
};

$('zone').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.opts button');
  if (b && !b.disabled) answer(b.dataset.o!);
});
$('zone').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $<HTMLInputElement>('ans').value;
  if (v.trim()) answer(v);
});
document.addEventListener('keydown', (e) => {
  if ($('game').classList.contains('hidden') || !G?.q) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    end(true);
    return;
  }
  if (G.q.done && e.key === 'Enter') {
    e.preventDefault();
    clearTimeout(G.wait);
    next();
    return;
  }
  if (!G.q.done && G.q.fmt === 'qcm' && /^[1-6]$/.test(e.key)) {
    const b = document.querySelectorAll<HTMLButtonElement>('.opts button')[+e.key - 1];
    if (b && !b.disabled) answer(b.dataset.o!);
  }
});
$('quit').onclick = () => end(true);

// ---------- fin de partie ----------
const recordKey = (g: GameState): string | null =>
  g.kind === 'free' ? configKey(g.cfg) : g.kind === 'duel' ? 'duel' : null;

function end(quit = false): void {
  const g = G!;
  clearInterval(tick);
  clearTimeout(g.wait);
  const u = profile();
  const done = g.asked - (g.q && !g.q.done ? 1 : 0);
  const finished = !quit && isOver(g);
  const key = recordKey(g);
  const prev = (key && u?.records[key]) || 0;
  let rec = '';

  if (quit) rec = 'Partie abandonnée : points et record non comptés.';
  else if (!u) rec = 'Mode invité : connecte-toi pour enregistrer points, records et progression.';
  else if (g.kind === 'train') rec = 'Entraînement : pas de points, mais ta progression est enregistrée.';
  else {
    u.games++;
    u.points += g.score;
    u.bestStreak = Math.max(u.bestStreak, g.best);
    if (g.cfg.reg !== 'all' && done >= 10 && g.right / done >= 0.8 && !u.regionsWon.includes(g.cfg.reg as Region)) {
      u.regionsWon.push(g.cfg.reg as Region);
    }
    if (g.kind === 'daily') {
      const entry = { d: todayKey(), score: g.score, right: g.right, total: done, grid: grid(g.results) };
      pushDaily(u, entry);
      rec = `<span class="badge">Défi n°${dailyNumber(entry.d)} bouclé</span> ${u.daily.streak > 1 ? `· ${u.daily.streak} jours d’affilée 🔥` : ''}`;
    } else if (key) {
      if (g.score > prev) {
        u.records[key] = g.score;
        rec = prev ? `<span class="badge">Nouveau record</span> (ancien : ${fmtNum(prev)})` : '<span class="badge">Premier record</span>';
      } else rec = `Record à battre : ${fmtNum(prev)}`;
    }
  }

  if (u && !quit) {
    const summary: GameSummary = {
      kind: g.kind, cfg: g.cfg, score: g.score, right: g.right, asked: done, best: g.best,
      jokersUsed: (g.jokers.half ? 0 : 1) + (g.jokers.time ? 0 : 1),
      finished,
    };
    lastBadges = checkBadges(u, summary);
  }
  if (u) saveStore(store);

  const titles: Record<GameKind, string> = {
    free: configText(g.cfg),
    daily: `Défi du jour n°${dailyNumber(todayKey())}`,
    train: 'Entraînement ciblé',
    duel: 'Duel · plus grand, plus peuplé',
  };
  const avg = g.times.length ? (g.times.reduce((a, b) => a + b, 0) / g.times.length / 1000).toFixed(1).replace('.', ',') : '–';
  $('endCfg').textContent = titles[g.kind];
  $('endScore').textContent = g.kind === 'train' ? `${g.right}/${done}` : `${fmtNum(g.score)} pts`;
  $('endRec').innerHTML = rec;
  $('endStats').innerHTML = (
    [
      ['Bonnes réponses', `${g.right}/${done}`],
      ['Précision', done ? `${pct(g.right, done)} %` : '–'],
      ['Meilleure série', String(g.best)],
      ['Temps moyen', `${avg} s`],
    ] as [string, string][]
  )
    .map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`)
    .join('');

  // grille partageable
  const entry = g.kind === 'daily' && u ? playedToday(u) : null;
  $('endGrid').innerHTML =
    g.kind !== 'train' && g.results.length
      ? `<div class="share"><pre>${grid(g.results)}</pre>${
          g.kind === 'daily' ? '<button class="btn" id="shareBtn">Copier mon résultat</button>' : `<b>${g.right}/${done} · ${fmtNum(g.score)} pts</b>`
        }</div>`
      : '';
  if (entry) $('shareBtn').onclick = () => void copy(shareText(entry, u!.daily.streak));
  else if (g.kind === 'daily') {
    const btn = document.getElementById('shareBtn');
    if (btn) {
      btn.onclick = () =>
        void copy(shareText({ d: todayKey(), score: g.score, right: g.right, total: done, grid: grid(g.results) }, 1));
    }
  }

  $('again').textContent = g.kind === 'train' ? 'Nouvel entraînement' : 'Rejouer';
  $('again').classList.toggle('hidden', g.kind === 'daily');
  $('toMenu').classList.toggle('hidden', g.kind !== 'free');

  $('endBadges').innerHTML = lastBadges.length
    ? `<div class="newbadges">${lastBadges.map((b) => `<div><i>${b.icon}</i><div>${esc(b.name)}<small style="display:block;font-weight:400;color:var(--mute)">${esc(b.desc)}</small></div></div>`).join('')}</div>`
    : '';
  lastBadges.forEach((b, i) => setTimeout(() => toast(b.icon, `Badge : ${b.name}`, b.desc), 400 + i * 700));
  if (lastBadges.length) setTimeout(() => sfx.badge(), 400);
  else if (!quit) sfx.end();

  $('missTitle').classList.toggle('hidden', !g.miss.length && g.kind === 'train');
  $('miss').innerHTML = g.miss.length
    ? g.miss
        .map(
          (m) =>
            `<li><img src="${flagUrl(m.country)}" alt=""><div><b>${esc(m.country.name)}</b> — ${esc(m.country.capital)}<br><span>${
              m.got == null ? 'pas de réponse' : `ta réponse : ${esc(m.got)}`
            } · attendu : ${esc(m.right)}</span></div></li>`,
        )
        .join('')
    : '<li>Aucune erreur. Impressionnant.</li>';
  show('end');
}

$('again').onclick = () => {
  const g = G!;
  if (g.kind === 'free') cfg = { ...g.cfg };
  startGame(g.kind);
};
$('toMenu').onclick = () => {
  renderMenu();
  show('menu');
};

// ---------- atlas ----------
let atlasReg: Region | 'all' = 'all';
let atlasLv: 'all' | 'weak' | 'unseen' | 'done' = 'all';

function renderAtlas(): void {
  const u = profile();
  const m = u?.mastery ?? {};
  $('atlasLead').textContent = u
    ? `${mastered(u)} pays maîtrisés sur 194. Un pays est acquis après ${MASTERY_MIN} bonnes réponses et 75 % de réussite.`
    : 'En invité, rien n’est enregistré : connecte-toi pour suivre ta progression.';

  $('atlasBars').innerHTML = REGIONS.map((r) => {
    const list = COUNTRIES.filter((c) => c.region === r);
    const ok = list.filter((c) => masteryLevel(m[c.code]) === 3).length;
    return `<div class="brow"><span>${REGION_NAME[r]}</span><div class="track"><i style="width:${pct(ok, list.length)}%"></i></div><span class="pct">${ok}/${list.length}</span></div>`;
  }).join('');

  $('atlasReg').innerHTML = ([['all', 'Tous'], ...REGIONS.map((r) => [r, REGION_NAME[r]])] as [string, string][])
    .map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${atlasReg === v}">${l}</button>`)
    .join('');
  $('atlasLv').innerHTML = (
    [['all', 'Tous'], ['weak', 'À revoir'], ['unseen', 'Jamais vus'], ['done', 'Maîtrisés']] as [string, string][]
  )
    .map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${atlasLv === v}">${l}</button>`)
    .join('');

  const q = $<HTMLInputElement>('atlasSearch').value.trim().toLowerCase();
  const list = COUNTRIES.filter((c) => {
    if (atlasReg !== 'all' && c.region !== atlasReg) return false;
    const lv = masteryLevel(m[c.code]);
    if (atlasLv === 'weak' && lv !== 1 && lv !== 2) return false;
    if (atlasLv === 'unseen' && lv !== 0) return false;
    if (atlasLv === 'done' && lv !== 3) return false;
    if (q && !`${c.name} ${c.capital}`.toLowerCase().includes(q)) return false;
    return true;
  });
  $('atlasGrid').innerHTML = list.length
    ? list
        .map((c) => {
          const lv = masteryLevel(m[c.code]);
          const st = m[c.code];
          return `<button class="cell lv${lv}" data-c="${c.code}" title="${esc(c.name)}${st ? ` — ${st.c}/${st.s}` : ''}"><img src="${flagUrl(c)}" alt="${esc(c.name)}" loading="lazy"></button>`;
        })
        .join('')
    : '<p class="empty">Aucun pays dans ce filtre.</p>';
}

$('atlasReg').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  atlasReg = b.dataset.v as Region | 'all';
  renderAtlas();
});
$('atlasLv').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  atlasLv = b.dataset.v as typeof atlasLv;
  renderAtlas();
});
$('atlasSearch').addEventListener('input', renderAtlas);
$('atlasGrid').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.cell');
  if (!b) return;
  const c = COUNTRIES.find((x) => x.code === b.dataset.c)!;
  const f = FACTS[c.code];
  const st = profile()?.mastery[c.code];
  const lvName = ['Jamais vu', 'Fragile', 'En progrès', 'Maîtrisé'][masteryLevel(st)];
  openDialog(
    `<div class="fiche"><img src="${flagUrl(c)}" alt=""><h3>${esc(c.name)}</h3><p class="sub">${esc(c.capital)} · ${REGION_NAME[c.region]}</p>` +
      `<dl><dt>Population</dt><dd>${f ? fmtPop(f.pop) : '–'}</dd><dt>Superficie</dt><dd>${f ? fmtArea(f.area) : '–'}</dd>` +
      `<dt>Densité</dt><dd>${f ? `${fmtNum(f.pop / f.area)} hab./km²` : '–'}</dd>` +
      `<dt>Tes réponses</dt><dd>${st ? `${st.c}/${st.s}` : '0/0'}</dd><dt>Niveau</dt><dd>${lvName}</dd></dl></div>`,
  );
});

// ---------- profil ----------
function renderBoard(): void {
  const u = profile();
  $('boardName').textContent = user?.name ?? 'Invité';
  const acc = u ? pct(u.stats.right, u.stats.right + u.stats.wrong) : 0;
  $('boardStats').innerHTML = (
    [
      ['Points', fmtNum(u?.points ?? 0)],
      ['Parties', String(u?.games ?? 0)],
      ['Précision', `${acc} %`],
      ['Meilleure série', String(u?.bestStreak ?? 0)],
      ['Pays maîtrisés', `${u ? mastered(u) : 0}/194`],
      ['Badges', `${u ? Object.keys(u.badges).length : 0}/${BADGES.length}`],
      ['Série de jours', String(u?.daily.streak ?? 0)],
      ['Temps de jeu', `${Math.round((u?.stats.seconds ?? 0) / 60)} min`],
    ] as [string, string][]
  )
    .map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`)
    .join('');

  $('badgeList').innerHTML = BADGES.map((b) => {
    const got = u?.badges[b.id];
    const p = !got && u && b.progress ? b.progress(u) : null;
    return `<div class="bg${got ? '' : ' locked'}"><i>${b.icon}</i><div><b>${esc(b.name)}</b><small>${esc(b.desc)}</small>${
      p ? `<div class="bar"><i style="width:${pct(p[0], p[1])}%"></i></div><small>${fmtNum(p[0])} / ${fmtNum(p[1])}</small>` : ''
    }</div></div>`;
  }).join('');

  const hist = u?.daily.history ?? [];
  $('dailyLead').textContent = hist.length
    ? `${hist.length} défis joués · série en cours : ${u!.daily.streak} · meilleure série : ${u!.daily.best}`
    : 'Pas encore de défi du jour joué.';
  $('dailyHist').innerHTML = hist
    .map((h) => `<span title="${esc(prettyDate(h.d))}">N°${dailyNumber(h.d)} · ${fmtNum(h.score)} · ${h.right}/${h.total}</span>`)
    .join('');

  const list = Object.values(store.users).sort((a, b) => b.points - a.points);
  $('boardBody').innerHTML = list.length
    ? list
        .map(
          (p, i) =>
            `<tr${user && p.name === user.name ? ' class="me"' : ''}><td>${i + 1}</td><td>${esc(p.name)}</td><td class="r">${p.games}</td><td class="r">${p.bestStreak}</td><td class="r">${fmtNum(p.points)}</td></tr>`,
        )
        .join('')
    : `<tr><td colspan="5">Aucun profil sur cet appareil.</td></tr>`;

  const recs = Object.entries(u?.records ?? {}).sort((a, b) => b[1] - a[1]);
  $('myRecs').innerHTML = recs.length
    ? recs
        .map(([k, v]) => {
          const label =
            k === 'duel'
              ? 'Duel · plus grand, plus peuplé'
              : (() => {
                  const [mode, fmt, diff, len, reg] = k.split('-');
                  return configText({ mode, fmt, diff, len, reg } as GameConfig);
                })();
          return `<tr><td style="white-space:normal">${esc(label)}</td><td class="r">${fmtNum(v)}</td></tr>`;
        })
        .join('')
    : `<tr><td colspan="2">${user?.guest ? 'Connecte-toi pour enregistrer tes records.' : 'Joue une partie pour établir ton premier record.'}</td></tr>`;

  $<HTMLButtonElement>('exportBtn').disabled = !u;
}

// ---------- démarrage ----------
applySettings();
if (store.current && store.users[store.current]) {
  user = { name: store.users[store.current].name };
  goHome();
} else show('login');

// petit easter egg : mélange des drapeaux au chargement pour préchauffer le cache
shuffle(COUNTRIES.slice(0, 8)).forEach((c) => {
  const img = new Image();
  img.src = flagUrl(c);
});
