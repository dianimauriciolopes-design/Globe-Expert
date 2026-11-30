import './style.css';
import { DIFFICULTY, OPTIONS, configKey, configText } from './config';
import { isOver, newGame, nextQuestion, distractors, shuffle, submitAnswer } from './game';
import { loadConfig, loadStore, login, saveConfig, saveStore } from './storage';
import type { Country, GameConfig, GameState, UserProfile } from './types';

// ---------- helpers ----------
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmtNum = (n: number) => n.toLocaleString('fr-CH');
const flagUrl = (c: Country) => `${import.meta.env.BASE_URL}flags/${c.code}.svg`;

type Screen = 'login' | 'menu' | 'game' | 'end' | 'board';
const SCREENS: Screen[] = ['login', 'menu', 'game', 'end', 'board'];

// ---------- état ----------
const store = loadStore();
let cfg: GameConfig = loadConfig();
let user: { name: string; guest?: boolean } | null = null;
let G: GameState | null = null;
let tick: number | undefined;

const profile = (): UserProfile | null => (user && !user.guest ? store.users[user.name.toLowerCase()] : null);

function show(id: Screen) {
  SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
  ['who', 'boardBtn', 'logout'].forEach((i) => $(i).classList.toggle('hidden', !user));
  if (user) $('who').textContent = user.guest ? 'Invité' : `${user.name} · ${fmtNum(profile()?.points ?? 0)} pts`;
  window.scrollTo(0, 0);
}

// ---------- menu ----------
function renderMenu() {
  document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
    const k = seg.dataset.k as keyof GameConfig;
    seg.innerHTML = OPTIONS[k]
      .map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${cfg[k] === v}">${l}</button>`)
      .join('');
  });
  const rec = profile()?.records[configKey(cfg)];
  $('recVal').textContent = rec ? fmtNum(rec) : '–';
  $('recLabel').textContent = user?.guest ? 'Records non enregistrés en invité' : 'Ton record pour ce défi';
  $('diffNote').textContent = DIFFICULTY[cfg.diff].note + ' Saisie = points ×1,5.';
}

document.querySelectorAll<HTMLElement>('.seg').forEach((seg) =>
  seg.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    cfg = { ...cfg, [seg.dataset.k!]: b.dataset.v };
    saveConfig(cfg);
    renderMenu();
  }),
);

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
  renderMenu();
  show('menu');
});
$('guest').onclick = () => {
  user = { name: 'Invité', guest: true };
  renderMenu();
  show('menu');
};
$('logout').onclick = () => {
  user = null;
  store.current = null;
  saveStore(store);
  show('login');
};
$('who').onclick = $('boardBtn').onclick = () => {
  renderBoard();
  show('board');
};
$('boardBack').onclick = () => {
  renderMenu();
  show('menu');
};

// ---------- classement ----------
function renderBoard() {
  const list = Object.values(store.users).sort((a, b) => b.points - a.points);
  $('boardBody').innerHTML = list.length
    ? list
        .map(
          (u, i) =>
            `<tr${user && u.name === user.name ? ' style="font-weight:700"' : ''}><td>${i + 1}</td><td>${esc(u.name)}</td><td class="r">${u.games}</td><td class="r">${u.bestStreak}</td><td class="r">${fmtNum(u.points)}</td></tr>`,
        )
        .join('')
    : `<tr><td colspan="5">Aucun profil pour l'instant.</td></tr>`;
  const recs = Object.entries(profile()?.records ?? {}).sort((a, b) => b[1] - a[1]);
  $('myRecs').innerHTML = recs.length
    ? recs
        .map(([k, v]) => {
          const [mode, fmt, diff, len, reg] = k.split('-');
          return `<tr><td>${esc(configText({ mode, fmt, diff, len, reg } as GameConfig))}</td><td class="r">${fmtNum(v)}</td></tr>`;
        })
        .join('')
    : `<tr><td colspan="2">${user?.guest ? 'Connecte-toi pour enregistrer tes records.' : 'Joue une partie pour établir ton premier record.'}</td></tr>`;
}

// ---------- partie ----------
const hearts = (n: number) => '♥'.repeat(Math.max(0, n)) + '♡'.repeat(3 - Math.max(0, n));
const ASK = { fp: 'Quel est ce pays ?', pk: 'Quelle est sa capitale ?', kp: 'De quel pays est-ce la capitale ?', fk: 'Quelle est la capitale de ce pays ?' };

function start() {
  G = newGame(cfg);
  show('game');
  next();
}

function next() {
  clearInterval(tick);
  const g = G!;
  if (isOver(g)) return end();
  const q = nextQuestion(g);
  const c = q.country;

  $('progLabel').textContent = g.cfg.len === 'surv' ? 'Vies' : 'Question';
  $('prog').textContent = g.cfg.len === 'surv' ? hearts(g.lives) : `${g.asked}/20`;
  $('score').textContent = fmtNum(g.score);
  $('streak').textContent = String(g.streak);
  $('ask').textContent = ASK[q.mode];
  $('prompt').innerHTML =
    q.mode === 'fp' || q.mode === 'fk'
      ? `<img src="${flagUrl(c)}" alt="Drapeau à identifier">`
      : `<div class="word">${esc(q.mode === 'pk' ? c.name : c.capital)}</div>`;

  if (q.fmt === 'qcm') {
    const opts = shuffle([q.right, ...distractors(g, c, q.type, q.mode, DIFFICULTY[g.cfg.diff].opts)]);
    $('zone').innerHTML = `<div class="opts">${opts
      .map((o, i) => `<button type="button" data-o="${esc(o)}"><span style="color:var(--mute);font-weight:500">${i + 1}</span>  ${esc(o)}</button>`)
      .join('')}</div>`;
  } else {
    $('zone').innerHTML = `<form class="answer" id="af"><input class="t" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${q.type === 'p' ? 'Nom du pays' : 'Nom de la capitale'}" aria-label="Ta réponse"><button class="btn" type="submit">Valider</button></form>`;
    setTimeout(() => $('ans')?.focus(), 30);
  }
  $('fb').innerHTML = '';

  // barre de temps
  const bar = $('bar');
  bar.classList.remove('low');
  bar.style.transition = 'none';
  bar.style.transform = 'scaleX(1)';
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      bar.style.transition = `transform ${q.duration}ms linear`;
      bar.style.transform = 'scaleX(0)';
    }),
  );
  tick = window.setInterval(() => {
    const el = performance.now() - q.t0;
    if (el > q.duration * 0.7) bar.classList.add('low');
    if (el >= q.duration) answer(null);
  }, 100);
}

function answer(value: string | null) {
  const g = G!;
  const q = g.q;
  if (!q || q.done) return;
  clearInterval(tick);
  $('bar').style.transition = 'none';
  const { quality, gained } = submitAnswer(g, value);
  const c = q.country;

  if (q.fmt === 'qcm') {
    document.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) => {
      b.disabled = true;
      if (b.dataset.o === q.right) b.classList.add('ok');
      else if (b.dataset.o === value) b.classList.add('ko');
    });
  } else {
    const input = $<HTMLInputElement>('ans');
    if (input) input.disabled = true;
  }
  const extra = q.mode === 'fp' || q.mode === 'kp' ? `Capitale : ${c.capital}` : `Pays : ${c.name}`;
  $('fb').innerHTML = quality
    ? `<div class="fb ok">${quality === 1 ? 'Presque parfait' : 'Correct'} · +${gained} pts${quality === 1 ? ` (orthographe : ${esc(q.right)})` : ''}<small>${esc(extra)}</small></div>`
    : `<div class="fb ko">${value === null ? 'Temps écoulé' : 'Raté'} · réponse : ${esc(q.right)}<small>${esc(extra)}</small></div>`;
  $('score').textContent = fmtNum(g.score);
  $('streak').textContent = String(g.streak);
  if (g.cfg.len === 'surv') $('prog').textContent = hearts(g.lives);
  g.wait = window.setTimeout(next, quality ? 1100 : 2200);
}

$('zone').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.opts button');
  if (b) answer(b.dataset.o!);
});
$('zone').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $<HTMLInputElement>('ans').value;
  if (v.trim()) answer(v);
});
document.addEventListener('keydown', (e) => {
  if ($('game').classList.contains('hidden') || !G?.q) return;
  if (G.q.done && e.key === 'Enter') {
    e.preventDefault();
    clearTimeout(G.wait);
    next();
    return;
  }
  if (!G.q.done && G.q.fmt === 'qcm' && /^[1-6]$/.test(e.key)) {
    const b = document.querySelectorAll<HTMLButtonElement>('.opts button')[+e.key - 1];
    if (b) answer(b.dataset.o!);
  }
});
$('quit').onclick = () => end(true);

// ---------- fin de partie ----------
function end(quit = false) {
  const g = G!;
  clearInterval(tick);
  clearTimeout(g.wait);
  const k = configKey(g.cfg);
  const u = profile();
  const prev = u?.records[k] ?? 0;
  let rec: string;
  if (quit) rec = 'Partie abandonnée : points et record non comptés.';
  else if (!u) rec = 'Mode invité : connecte-toi pour enregistrer tes points.';
  else {
    u.games++;
    u.points += g.score;
    u.bestStreak = Math.max(u.bestStreak, g.best);
    if (g.score > prev) {
      u.records[k] = g.score;
      rec = prev ? `<span class="badge">Nouveau record</span> (ancien : ${fmtNum(prev)})` : '<span class="badge">Premier record</span>';
    } else rec = `Record à battre : ${fmtNum(prev)}`;
    saveStore(store);
  }

  const done = g.asked - (g.q && !g.q.done ? 1 : 0);
  const avg = g.times.length ? (g.times.reduce((a, b) => a + b, 0) / g.times.length / 1000).toFixed(1).replace('.', ',') : '–';
  $('endCfg').textContent = configText(g.cfg);
  $('endScore').textContent = `${fmtNum(g.score)} pts`;
  $('endRec').innerHTML = rec;
  $('endStats').innerHTML = (
    [
      ['Bonnes réponses', `${g.right}/${done}`],
      ['Précision', done ? `${Math.round((g.right / done) * 100)} %` : '–'],
      ['Meilleure série', g.best],
      ['Temps moyen', `${avg} s`],
    ] as const
  )
    .map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`)
    .join('');
  $('miss').innerHTML = g.miss.length
    ? g.miss
        .map(
          (m) =>
            `<li><img src="${flagUrl(m.country)}" alt=""><div><b>${esc(m.country.name)}</b> – ${esc(m.country.capital)}<br><span>${m.got == null ? 'pas de réponse' : 'ta réponse : ' + esc(m.got)}</span></div></li>`,
        )
        .join('')
    : '<li>Aucune erreur. Impressionnant.</li>';
  show('end');
}

$('start').onclick = start;
$('again').onclick = () => {
  cfg = { ...G!.cfg };
  start();
};
$('toMenu').onclick = () => {
  renderMenu();
  show('menu');
};

// ---------- démarrage ----------
if (store.current && store.users[store.current]) {
  user = { name: store.users[store.current].name };
  renderMenu();
  show('menu');
} else show('login');
