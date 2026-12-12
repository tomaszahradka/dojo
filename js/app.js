'use strict';
// =====================================================================
//  Lumírovo dojo – aplikace
//  Každý profil má pokrok v localStorage (klíč dojo.state.<profil>) a odesílá
//  ho do Google tabulky. Při změnách NIKDY neměň formát existujících položek – jen
//  přidávej nová pole a doplň je v migrate().
// =====================================================================

const APP_VERSION = '1.4.7';
const LS_STATE = 'dojo.state';       // + '.' + id profilu (samotný klíč = stará verze bez profilů)
const LS_QUEUE = 'dojo.queue';       // + '.' + id profilu, '._device' = před výběrem profilu
const LS_CFG = 'dojo.cfg';           // odemčená konfigurace = zařízení je důvěryhodné
const LS_PROFILES = 'dojo.profiles'; // seznam profilů (kopie z tabulky)
const LS_ACTIVE = 'dojo.active';     // naposledy použitý profil na tomto zařízení
const LS_SV = 'dojo.serverv';        // verze skriptu v tabulce (2 = umí profily)
const LEGACY_PID = 'lumir';          // data z doby před profily patří Lumírovi

// ---------- pomocné funkce ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const now = () => Date.now();
const z2 = (n) => String(n).padStart(2, '0');
const dateStr = (d) => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
const today = () => dateStr(new Date());
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 9) + now().toString(36);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uniq = (a) => [...new Set(a)];

// ---------- vyhledávací tabulky ----------
const WORD_BY_ID = Object.fromEntries(WORDS.map((w) => [w.id, w]));
const WORD_BY_JP = Object.fromEntries(WORDS.map((w) => [w.jp, w]));
const SENT_BY_ID = Object.fromEntries(SENTENCES.map((s) => [s.id, s]));
const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const KANA_UNIT = {};
for (const u of UNITS) for (const k of u.kana) KANA_UNIT[k] = u.n;
const BASE_KANA = Object.keys(KANA).filter((k) => !KANA[k].base);

function itemUnit(id) {
  const [t, key] = splitId(id);
  if (t === 'k') return KANA_UNIT[key] || 99;
  if (t === 'w') return WORD_BY_ID[key]?.u || 99;
  if (t === 's') return SENT_BY_ID[key]?.u || 99;
  return 99;
}
function splitId(id) { const i = id.indexOf(':'); return [id.slice(0, i), id.slice(i + 1)]; }
function itemExists(id) {
  const [t, key] = splitId(id);
  return (t === 'k' && KANA[key]) || (t === 'w' && WORD_BY_ID[key]) || (t === 's' && SENT_BY_ID[key]);
}
function unitItems(u) {
  return [...u.kana].map((k) => 'k:' + k)
    .concat(WORDS.filter((w) => w.u === u.n).map((w) => 'w:' + w.id))
    .concat(SENTENCES.filter((s) => s.u === u.n).map((s) => 's:' + s.id));
}
function romaji(jp, w) {
  if (w && w.r) return w.r;
  return [...jp].map((c) => KANA[c]?.r ?? c).join('');
}
function partRomaji(p) { return PARTICLES[p] ? PARTICLES[p].r : romaji(p, WORD_BY_JP[p]); }
function sentRomaji(s) { return s.p.map(partRomaji).join(' '); }
function itemLabel(id) {
  const [t, key] = splitId(id);
  if (t === 'k') return { jp: key, r: KANA[key].r, cz: '' };
  if (t === 'w') { const w = WORD_BY_ID[key]; return { jp: w.jp, r: romaji(w.jp, w), cz: w.cz }; }
  const s = SENT_BY_ID[key]; return { jp: s.p.join(' '), r: sentRomaji(s), cz: s.cz };
}

// ---------- stav ----------
function freshState() {
  return {
    v: 1, created: now(), device: uid(), items: {}, tips: {}, coins: 0, xp: 0, days: [], cards: {},
    theme: 'washi', owned: ['washi'], recent: [],
    stats: { lessons: 0, correct: 0, wrong: 0, perfect: 0, ms: 0, traces: 0 },
    settings: { romaji: 'auto', sound: true },
    unitDone: {}, bossDone: false, lastSync: 0, syncError: '', workshop: [], name: 'Lumír',
    // v1.4: mince jako účetní kniha (vydělané / utracené) – sloučení dvou zařízení pak nevrací nákupy
    earned: 0, spent: 0, sealed: {}, exams: {}, stories: {}, conf: {}, ink: 'ink_tush', kiko: [],
    // v1.4.2: gen = číslo „začátku znovu“ (vyšší gen při slučování vyhrává celý), odznaky, denní truhla
    gen: 0, badges: {}, chest: '',
    // v1.4.6: týdenní razítka – weeks{pondělí: datum vyzvednutí bonusu}
    weeks: {},
  };
}
const SHOP_ITEMS = () => [...THEMES, ...INKS, ...KIKO_ITEMS];
const priceSum = (owned) => (owned || []).reduce((a, id) => a + ((SHOP_ITEMS().find((x) => x.id === id) || {}).price || 0), 0);
function migrate(s) {
  const f = freshState();
  const legacyCoins = s.earned === undefined;
  for (const k in f) if (s[k] === undefined) s[k] = f[k];
  for (const k in f.stats) if (s.stats[k] === undefined) s.stats[k] = f.stats[k];
  for (const k in f.settings) if (s.settings[k] === undefined) s.settings[k] = f.settings[k];
  if (s.settings.newPerDay === undefined) s.settings.newPerDay = 8;
  if (s.settings.master === undefined) s.settings.master = false;
  if (legacyCoins) { s.spent = priceSum(s.owned); s.earned = (s.coins || 0) + s.spent; }
  if (s.earned < s.spent) s.earned = s.spent; // mince nikdy pod nulou (nákup z jiného zařízení)
  s.coins = s.earned - s.spent;
  s.v = 1;
  return s;
}
function earn(n) { n = Math.max(0, Math.round(n)); S.earned += n; S.coins = S.earned - S.spent; return n; }
function spend(n) { S.spent += n; S.coins = S.earned - S.spent; }
function loadState(pid) {
  try { const raw = localStorage.getItem(`${LS_STATE}.${pid}`); if (raw) return migrate(JSON.parse(raw)); } catch (e) { /* poškozená data */ }
  return freshState();
}
let P = null;          // aktivní profil {id, name, pin}
let S = freshState();  // pokrok aktivního profilu
function save() { if (!P) return; try { localStorage.setItem(`${LS_STATE}.${P.id}`, JSON.stringify(S)); } catch (e) { console.warn(e); } }
// sloučení pokroku ze dvou zařízení – nic se neztratí (u každé položky vyhrává ta s víc pokusy)
function mergeStates(local, remote) {
  const m = migrate(JSON.parse(JSON.stringify(local)));
  const b = migrate(JSON.parse(JSON.stringify(remote)));
  // po „začít znovu“ vyhrává novější začátek celý – staré pokroky se už nepřimíchají
  if ((b.gen || 0) > (m.gen || 0)) { b.device = m.device; return b; }
  if ((m.gen || 0) > (b.gen || 0)) return m;
  for (const [id, x] of Object.entries(b.items)) { const y = m.items[id]; if (!y || (x.n || 0) > (y.n || 0)) m.items[id] = x; }
  m.tips = { ...b.tips, ...m.tips };
  m.cards = { ...b.cards, ...m.cards };
  m.unitDone = { ...b.unitDone, ...m.unitDone };
  m.bossDone = m.bossDone || b.bossDone;
  // stará kopie bez účetní knihy (před v1.4) má mince „maximované“ – když tu už je pokrok, věříme místní knize
  const bLegacy = remote.earned === undefined && Object.keys(local.items || {}).length > 0;
  m.earned = Math.max(m.earned, bLegacy ? 0 : b.earned);
  m.spent = Math.max(m.spent, b.spent, priceSum([...new Set([...b.owned, ...m.owned])]));
  if (m.earned < m.spent) m.earned = m.spent;
  m.coins = m.earned - m.spent; m.xp = Math.max(m.xp, b.xp);
  m.badges = { ...b.badges, ...m.badges };
  if ((b.chest || '') > (m.chest || '')) m.chest = b.chest;
  m.weeks = { ...b.weeks, ...m.weeks };
  m.sealed = { ...b.sealed, ...m.sealed };
  m.stories = { ...b.stories, ...m.stories };
  for (const [k, v] of Object.entries(b.exams)) if (!m.exams[k] || (v.stars || 0) > (m.exams[k].stars || 0)) m.exams[k] = v;
  for (const [k, v] of Object.entries(b.conf)) if (m.conf[k] === undefined) m.conf[k] = v;
  m.days = [...new Set([...b.days, ...m.days])].sort();
  m.owned = [...new Set([...b.owned, ...m.owned])];
  for (const k in m.stats) m.stats[k] = Math.max(m.stats[k] || 0, b.stats[k] || 0);
  const seen = new Set(m.workshop.map((w) => w.jp + '|' + w.d));
  b.workshop.forEach((w) => { if (!seen.has(w.jp + '|' + w.d)) m.workshop.push(w); });
  if (b.recent.length > m.recent.length) m.recent = b.recent;
  return m;
}

// ---------- opakování (spaced repetition) ----------
const IV = [0, 4 * 60e3, 20 * 3600e3, 2 * 864e5, 4 * 864e5, 8 * 864e5, 16 * 864e5, 35 * 864e5];
const str = (id) => (S.items[id] ? S.items[id].s : -1);
function introduce(id) {
  if (!S.items[id]) S.items[id] = { s: 0, due: now() + IV[1], n: 0, ok: 0, bad: 0, first: now(), last: 0 };
}
function grade(id, ok) {
  introduce(id);
  const x = S.items[id];
  x.n++; x.last = now();
  if (ok) {
    x.ok++;
    // v jeden den se dá dojít jen na úroveň 2, dál až po opakování další den
    if (x.s < 2 || now() >= x.due - 3600e3) x.s = Math.min(x.s + 1, IV.length - 1);
    x.due = now() + IV[Math.max(1, x.s)];
    S.stats.correct++;
  } else {
    x.bad++;
    x.s = Math.max(0, x.s - 1);
    x.due = now() + IV[1];
    S.stats.wrong++;
  }
  S.recent.push(ok ? 1 : 0);
  if (S.recent.length > 40) S.recent.shift();
}
function accuracy() {
  if (S.recent.length < 6) return 0.85;
  return S.recent.reduce((a, b) => a + b, 0) / S.recent.length;
}
const introducedKana = () => Object.keys(S.items).filter((id) => id.startsWith('k:')).map((id) => id.slice(2));
const introducedWords = () => Object.keys(S.items).filter((id) => id.startsWith('w:')).map((id) => WORD_BY_ID[id.slice(2)]).filter(Boolean);
const introducedSentences = () => Object.keys(S.items).filter((id) => id.startsWith('s:')).map((id) => SENT_BY_ID[id.slice(2)]).filter(Boolean);

function unitProgress(u) {
  const ids = unitItems(u);
  let sum = 0;
  for (const id of ids) { const s = str(id); if (s >= 0) sum += 0.3 + 0.7 * Math.min(s, 2) / 2; }
  return sum / ids.length;
}
function checkUnitDone(u) {
  if (S.unitDone[u.n]) return false;
  const ids = unitItems(u);
  if (ids.every((id) => str(id) >= 0) && unitProgress(u) >= 0.85) { S.unitDone[u.n] = today(); return true; }
  return false;
}
const unitUnlocked = (u) => u.n === 1 || !!S.unitDone[u.n - 1];
const bossUnlocked = () => UNITS.every((u) => S.unitDone[u.n]);
function currentUnit() { return UNITS.find((u) => !S.unitDone[u.n]) || UNITS[UNITS.length - 1]; }
function dueItems() { const t = now(); return Object.keys(S.items).filter((id) => itemExists(id) && S.items[id].due <= t); }

function streak() {
  const set = new Set(S.days);
  const d = new Date();
  if (!set.has(dateStr(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dateStr(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function rank() { let r = RANKS[0]; for (const x of RANKS) if (S.xp >= x.xp) r = x; return r; }
function nextRank() { return RANKS.find((x) => x.xp > S.xp); }

// ---------- zobrazení japonštiny s romaji ----------
function showRomaji(ch) {
  if (S.settings.romaji === 'always') return true;
  return str('k:' + ch) < 3; // znak ještě není pevně naučený → ukaž romaji
}
function jp(text, opt = {}) {
  if (opt.particle && PARTICLES[text]) {
    return `<span class="jw part"><span class="jc"><b>${text}</b><i>${PARTICLES[text].r}</i></span></span>`;
  }
  const chars = [...text].map((ch) => {
    const r = KANA[ch]?.r || '';
    const vis = opt.force || showRomaji(ch);
    return `<span class="jc"><b>${ch}</b><i class="${vis ? '' : 'hid'}">${r}</i></span>`;
  }).join('');
  return `<span class="jw" title="Klepni pro romaji">${chars}</span>`;
}
const jpPart = (p, opt = {}) => jp(p, { ...opt, particle: !!PARTICLES[p] });
const jpSentence = (s, opt = {}) => `<span class="jsent">${s.p.map((p) => jpPart(p, opt)).join('')}</span>`;

// ---------- zvuk ----------
let JA_VOICE = null;
let JA_VOICES = [];
const LS_VOICE = 'dojo.voice'; // ručně vybraný hlas na tomto zařízení
// iOS má i „legrační“ hlasy (Eddy, Rocko, Grandma…) – ty nikdy automaticky nevybírat
const FUNNY_VOICE = /eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|bells|bubbles|boing|cellos|bahh|albert|jester|organ|superstar|trinoids|whisper|wobble|zarvox|news|junior|ralph|fred|kathy/i;
function voiceScore(v) {
  const n = v.name || '';
  return (/premium|prémiov/i.test(n) ? 50 : 0) + (/enhanced|vylepšen|neural|natural/i.test(n) ? 40 : 0)
    + (/google/i.test(n) ? 30 : 0) + (/kyoko|o-?ren|otoya|hattori|haruka|ayumi|nanami|ichiro|sayaka|keita/i.test(n) ? 20 : 0)
    + (/ja[-_]JP/i.test(v.lang) ? 5 : 0) + (v.localService ? 2 : 0) - (FUNNY_VOICE.test(n) ? 100 : 0);
}
function initVoices() {
  JA_VOICES = speechSynthesis.getVoices().filter((x) => /^ja/i.test(x.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
  const saved = localStorage.getItem(LS_VOICE);
  JA_VOICE = JA_VOICES.find((x) => x.name === saved) || JA_VOICES[0] || null;
  if (JA_VOICE && !initVoices.logged) {
    initVoices.logged = true;
    setTimeout(() => { try { logEvent({ type: 'voice', name: JA_VOICE.name, all: JA_VOICES.map((x) => x.name).join(', ').slice(0, 400) }); } catch (e) { /* nic */ } }, 0);
  }
}
if ('speechSynthesis' in window) { initVoices(); speechSynthesis.onvoiceschanged = initVoices; }
// Nahrávky (VOICEVOX) mají přednost před hlasem telefonu. Generuje tools/make-audio.mjs.
const AUDIO_SET = new Set(typeof AUDIO_KEYS !== 'undefined' ? AUDIO_KEYS : []);
const REC = '__rec';
function audioKey(t) { // stejná funkce je v tools/make-audio.mjs
  let h = 0x811c9dc5;
  for (const ch of String(t).replace(/[\s\u3000]/g, '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
const LS_VMODE = 'dojo.vmode'; // 'tts' = hlas telefonu, jinak nahrávky
const useRec = () => AUDIO_SET.size > 0 && localStorage.getItem(LS_VMODE) !== 'tts';
const hasClip = (t) => useRec() && AUDIO_SET.has(audioKey(t));
let AC = null, curSrc = null;
const AUD_BUF = new Map();
function ac() {
  if (!AC) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* hraje i při tichém režimu iPhonu */ }
    AC = new C();
  }
  return AC;
}
// iOS pustí zvuk až po dotyku – při prvním dotyku zvuk „odemkneme“.
document.addEventListener('pointerdown', () => { const c = ac(); if (c && c.state === 'suspended') c.resume(); }, { capture: true });
function loadClip(k) {
  if (AUD_BUF.has(k)) return AUD_BUF.get(k);
  const p = fetch(`audio/${k}.m4a?r=2`).then((r) => { if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); })
    .then((b) => new Promise((res, rej) => ac().decodeAudioData(b, res, rej)));
  AUD_BUF.set(k, p);
  p.catch(() => AUD_BUF.delete(k));
  return p;
}
function playClip(t) {
  const k = audioKey(t);
  if (!useRec() || !AUDIO_SET.has(k) || !ac()) return false;
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* nic */ }
  if (AC.state === 'suspended') AC.resume();
  loadClip(k).then((buf) => {
    try { if (curSrc) curSrc.stop(); } catch (e) { /* už dohrálo */ }
    const src = AC.createBufferSource(); src.buffer = buf; src.connect(AC.destination); src.start(); curSrc = src;
  }).catch(() => ttsSpeak(t));
  return true;
}
const canSpeak = () => S.settings.sound && (useRec() || !!JA_VOICE);
function speak(t) {
  if (!S.settings.sound) return;
  if (playClip(t)) return;
  ttsSpeak(t);
}
function ttsSpeak(t) {
  if (!JA_VOICE || !S.settings.sound) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.voice = JA_VOICE; u.lang = JA_VOICE.lang; u.rate = 0.85; // pomalejší řeč zní hlavně na iPhonu trhaně
    speechSynthesis.speak(u);
  } catch (e) { /* bez zvuku */ }
}
// Ikony: Lucide (lucide.dev), vykreslené jako inline SVG. Název = kebab-case z lucide.dev.
const LUCIDE = (window.lucide && window.lucide.icons) || {};
const pascal = (n) => n.replace(/(^|-)([a-z0-9])/g, (_, a, b) => b.toUpperCase());
function ic(name, cls = '', style = '') {
  const node = LUCIDE[pascal(name)];
  if (!node) return '';
  const kids = node[0] === 'svg' ? node[2] : node;
  const inner = kids.map(([tag, at]) => `<${tag} ${Object.entries(at).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  return `<svg class="ic ${cls}" ${style ? `style="${style}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
// ikona slova: 'nazev' nebo 'nazev:#barva' (barva = vyplněná, např. pro barvy)
const wi = (w) => { const [n, col] = (w.e || '').split(':'); return ic(n, 'wic', col ? `color:${col};fill:${col}` : ''); };
const speakBtn = (t, big) => (hasClip(t) || JA_VOICE ? `<button class="say ${big ? 'big' : ''}" data-say="${esc(t)}" aria-label="Přehrát">${ic('volume-2')}</button>` : '');
function beep(ok) {
  if (!S.settings.sound) return;
  try {
    if (!ac()) return;
    const notes = ok ? [660, 880] : [330, 262];
    notes.forEach((f, i) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = AC.currentTime + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.22);
    });
  } catch (e) { /* bez zvuku */ }
}

// ---------- události a synchronizace ----------
const queueKey = () => `${LS_QUEUE}.${P ? P.id : '_device'}`;
function getQueue() { try { return JSON.parse(localStorage.getItem(queueKey())) || []; } catch (e) { return []; } }
function setQueue(q) { try { localStorage.setItem(queueKey(), JSON.stringify(q)); } catch (e) { /* plno */ } }
function logEvent(e) {
  const q = getQueue();
  q.push({ id: uid(), ts: new Date().toISOString(), date: today(), ...e });
  if (q.length > 4000) q.splice(0, q.length - 4000);
  setQueue(q);
}
function getCfg() { try { return JSON.parse(localStorage.getItem(LS_CFG)); } catch (e) { return null; } }

function buildSummary() {
  const kanaIds = Object.keys(KANA).map((k) => 'k:' + k);
  const cu = currentUnit();
  const items = Object.entries(S.items).filter(([id]) => itemExists(id)).map(([id, x]) => {
    const l = itemLabel(id);
    return [id, id[0], l.jp, l.r, l.cz, itemUnit(id), x.s, x.ok, x.bad, x.last ? new Date(x.last).toISOString() : '', new Date(x.due).toISOString()];
  });
  const weak = Object.entries(S.items).filter(([id, x]) => itemExists(id) && x.bad > 0)
    .sort((a, b) => (b[1].bad / (b[1].n || 1)) - (a[1].bad / (a[1].n || 1)) || b[1].bad - a[1].bad)
    .slice(0, 12).map(([id, x]) => { const l = itemLabel(id); return { id, jp: l.jp, r: l.r, cz: l.cz, ok: x.ok, bad: x.bad, s: x.s }; });
  return {
    updated: new Date().toISOString(), app: APP_VERSION, name: S.name,
    currentUnit: cu.n, currentUnitTitle: cu.title, currentUnitProgress: Math.round(unitProgress(cu) * 100),
    unitsDone: Object.keys(S.unitDone).length, unitsTotal: UNITS.length, bossDone: S.bossDone,
    kanaTotal: kanaIds.length, kanaIntroduced: kanaIds.filter((id) => str(id) >= 0).length, kanaMastered: kanaIds.filter((id) => str(id) >= 3).length,
    wordsTotal: WORDS.length, wordsIntroduced: introducedWords().length, wordsMastered: WORDS.filter((w) => str('w:' + w.id) >= 3).length,
    sentencesTotal: SENTENCES.length, sentencesIntroduced: introducedSentences().length,
    xp: S.xp, rank: rank().cz, coins: S.coins, streak: streak(), trainingDays: S.days.length,
    cards: Object.keys(S.cards).length, cardsTotal: CARDS.length,
    lessons: S.stats.lessons, correct: S.stats.correct, wrong: S.stats.wrong, minutes: Math.round(S.stats.ms / 60000),
    accuracyRecent: Math.round(accuracy() * 100), dueNow: dueItems().length,
    settings: S.settings, theme: S.theme, weak, items,
    belt: currentBelt() ? currentBelt().cz : '', exams: S.exams, sealed: Object.keys(S.sealed).length, stories: Object.keys(S.stories).length,
    newToday: newToday(), energyLimit: energyLimit(), earned: S.earned, spent: S.spent, master: !!S.settings.master,
    twins: twinPairs(3).map((p) => p.map((id) => itemLabel(id).jp).join('/')).join(', '),
  };
}

let syncing = false;
const serverV = () => Number(localStorage.getItem(LS_SV) || 1);
// starý skript v tabulce (bez profilů) zná jen Lumíra – jiné profily čekají v zařízení
const canSync = () => { const c = getCfg(); return !!(P && c && c.endpoint && (serverV() >= 2 || P.id === LEGACY_PID)); };
async function sync(force) {
  const c = getCfg();
  if (!canSync() || syncing || !navigator.onLine) return false;
  const q = getQueue();
  if (!q.length && !force && now() - S.lastSync < 3 * 3600e3) return true;
  syncing = true;
  const qk = queueKey(), sP = P, sS = S; // pro případ přepnutí profilu během odesílání
  const batch = q.slice(0, 300);
  const payload = { token: c.token, profile: sP.id, batchId: uid(), device: S.device, app: APP_VERSION, events: batch, state: S, summary: buildSummary() };
  try {
    const r = await fetch(c.endpoint, { method: 'POST', body: JSON.stringify(payload) });
    const j = await r.json();
    if (j.ok) {
      if (j.v) localStorage.setItem(LS_SV, String(j.v));
      const q2 = JSON.parse(localStorage.getItem(qk) || '[]');
      q2.splice(0, batch.length);
      localStorage.setItem(qk, JSON.stringify(q2));
      sS.lastSync = now(); sS.syncError = '';
      if (P !== sP) return true;
      save();
      if (j.behind) setTimeout(pullRemote, 300); // v tabulce je pokrok, který tady chybí
      if (q2.length) setTimeout(() => sync(), 1500);
      return true;
    }
    S.syncError = j.error || 'neznámá chyba'; save();
  } catch (e) { S.syncError = String(e.message || e); save(); }
  finally { syncing = false; }
  return false;
}
async function fetchRemoteState() {
  const c = getCfg();
  if (!canSync()) return null;
  const r = await fetch(`${c.endpoint}?action=state&token=${encodeURIComponent(c.token)}&profile=${encodeURIComponent(P.id)}`);
  const j = await r.json();
  return j.ok ? j.state : null;
}

// ---------- PIN a šifrovaná konfigurace ----------
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function tryPin(pin) { return window.ENC_CONFIG ? openCfg(pin, window.ENC_CONFIG) : { endpoint: '', token: '' }; }
async function tryLink(k) { return window.ENC_CONFIG && window.ENC_CONFIG.link ? openCfg(k, window.ENC_CONFIG.link) : null; }
async function openCfg(secret, c) {
  try {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(c.salt), iterations: c.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(c.iv) }, key, b64(c.data));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { return null; }
}
const isUnlocked = () => !window.ENC_CONFIG || !!getCfg();

// ---------- maskot Kiko ----------
const KIKO_BODY = `
<path d="M16 6 L52 40 L20 60 Z" fill="#E8742C"/><path d="M104 6 L68 40 L100 60 Z" fill="#E8742C"/>
<path d="M23 19 L42 40 L26 51 Z" fill="#5A3A2E"/><path d="M97 19 L78 40 L94 51 Z" fill="#5A3A2E"/>
<path d="M60 30 C96 30 113 55 107 70 C99 92 79 104 60 104 C41 104 21 92 13 70 C7 55 24 30 60 30 Z" fill="#F08A3C"/>
<path d="M13 70 C30 69 46 79 60 104 C74 79 90 69 107 70 C99 92 79 104 60 104 C41 104 21 92 13 70 Z" fill="#FFF6EA"/>
<path d="M60 36 L54 50 L66 50 Z" fill="#D9412B"/>
<ellipse cx="42" cy="66" rx="5" ry="6.5" fill="#2A2320"/><ellipse cx="78" cy="66" rx="5" ry="6.5" fill="#2A2320"/>
<circle cx="43.8" cy="63.5" r="1.8" fill="#fff"/><circle cx="79.8" cy="63.5" r="1.8" fill="#fff"/>
<ellipse cx="60" cy="86" rx="5.5" ry="3.8" fill="#2A2320"/>
<ellipse cx="31" cy="80" rx="6" ry="3" fill="#F7B3A0" opacity=".7"/><ellipse cx="89" cy="80" rx="6" ry="3" fill="#F7B3A0" opacity=".7"/>
`;
// Doplňky z obchodu (kreslí se přes lišku; meč a šátek pod/vedle hlavy)
const KIKO_PARTS = {
  k_bokken: { back: true, svg: '<path d="M96 108 L117 26" stroke="#B07A45" stroke-width="5" stroke-linecap="round"/><path d="M98 98 L108 101" stroke="#5A3A2E" stroke-width="6" stroke-linecap="round"/>' },
  k_scarf: { svg: '<path d="M26 97 C45 106 75 106 94 97 L96 107 C76 113 44 113 24 107 Z" fill="#2F6FD6"/><path d="M82 104 L92 110 L80 110 Z" fill="#1F4F9E"/>' },
  k_band: { svg: '<path d="M15 47 C40 40 80 40 105 47 L104 54 C80 48 40 48 16 54 Z" fill="#D9412B"/><path d="M104 49 L117 43 L115 53 Z M104 51 L116 60 L108 61 Z" fill="#B8331F"/><circle cx="60" cy="47" r="3.6" fill="#fff"/>' },
  k_shades: { svg: '<rect x="30" y="59" width="23" height="13" rx="5" fill="#1F2A44"/><rect x="67" y="59" width="23" height="13" rx="5" fill="#1F2A44"/><path d="M53 64 L67 64" stroke="#1F2A44" stroke-width="3"/><path d="M34 62 L40 62" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>' },
  k_mask: { svg: '<g transform="translate(18 50) rotate(-18)"><path d="M-7 -11 L-4 -20 L-1 -11 Z M1 -11 L4 -20 L7 -11 Z" fill="#FFF6EA"/><ellipse rx="10.5" ry="12.5" fill="#D9412B"/><path d="M-6 -3 L-2 -1 M6 -3 L2 -1" stroke="#2A2320" stroke-width="2" stroke-linecap="round"/><path d="M-5 5 Q0 9 5 5" stroke="#2A2320" stroke-width="2" fill="none"/></g>' },
  k_cape: { back: true, svg: '<path d="M22 86 C8 96 4 108 6 112 L114 112 C116 108 112 96 98 86 Z" fill="#6B3FA0"/><path d="M22 86 C30 96 32 106 30 112 M98 86 C90 96 88 106 90 112" stroke="#4E2C78" stroke-width="2" fill="none"/>' },
  k_katana: { back: true, svg: '<path d="M26 104 L6 30" stroke="#2A2320" stroke-width="6" stroke-linecap="round"/><path d="M8 37 L10 44" stroke="#C9962B" stroke-width="6"/><path d="M22 94 L32 91" stroke="#C9962B" stroke-width="4" stroke-linecap="round"/><path d="M28 111 L25 100" stroke="#7A3E9D" stroke-width="5" stroke-linecap="round"/>' },
  k_fan: { svg: '<g transform="translate(18 100) rotate(-25)"><path d="M0 0 L-15 -17 A22 22 0 0 1 15 -17 Z" fill="#F2C94C" stroke="#C9962B" stroke-width="1.2" stroke-linejoin="round"/><path d="M0 0 L-8 -20 M0 0 L0 -22 M0 0 L8 -20" stroke="#C9962B" stroke-width="1"/><circle cy="-14" r="3.5" fill="#D9412B"/><circle r="2" fill="#5A3A2E"/></g>' },
  k_lantern: { svg: '<g transform="translate(104 84)"><path d="M0 -20 L0 -11" stroke="#5A3A2E" stroke-width="2"/><rect x="-5" y="-12" width="10" height="3" rx="1" fill="#2A2320"/><ellipse cy="1" rx="9.5" ry="11" fill="#D9412B"/><ellipse cy="1" rx="4.5" ry="8" fill="#F2CF5B" opacity=".55"/><path d="M-9 -4 L9 -4 M-9.5 1 L9.5 1 M-9 6 L9 6" stroke="#B8331F" stroke-width="1"/><rect x="-5" y="10" width="10" height="3" rx="1" fill="#2A2320"/></g>' },
  k_crown: { svg: '<path d="M43 31 L47 15 L54 25 L60 10 L66 25 L73 15 L77 31 Z" fill="#F2C94C" stroke="#C9962B" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="22" r="2.4" fill="#D9412B"/>' },
};
function kiko(items) {
  const on = (items || (typeof S !== 'undefined' && S.kiko) || []).filter((id) => KIKO_PARTS[id]);
  const back = on.filter((id) => KIKO_PARTS[id].back).map((id) => KIKO_PARTS[id].svg).join('');
  const front = on.filter((id) => !KIKO_PARTS[id].back).map((id) => KIKO_PARTS[id].svg).join('');
  return `<svg class="kiko" viewBox="0 0 120 112" aria-hidden="true">${back}${KIKO_BODY}${front}</svg>`;
}
const KIKO_LINES = [
  'いくぞ! Jdeme na to!', 'Krok za krokem. Ani nindža nespadl z nebe.', 'Chyby jsou v pohodě – tak se učí i mistři.',
  'Dnešní trénink = silnější zítřek. がんばる!', 'Pět minut denně a budeš číst jako v Japonsku.', 'Tvůj dech je klidný, tvoje mysl ostrá. Začneme?',
];

// ---------- obecné UI ----------
let view = 'map';
const root = document.getElementById('app');
function applyTheme() { document.body.dataset.theme = S.theme || 'washi'; }

function shell(inner, active) {
  const st = streak();
  return `
  <header class="top">
    <button class="brand" data-switch title="Přepnout profil"><span class="bk">${esc(P ? P.name : '')}</span><span class="bd">道場</span></button>
    <div class="stats">
      <span class="pill" title="Dny v řadě">${ic('flame')} ${st}</span>
      <span class="pill" title="Mince">${ic('coins')} ${S.coins}</span>
      <button class="icon" data-go="parent" aria-label="Nastavení">${ic('settings')}</button>
    </div>
  </header>
  <main class="view">${inner}</main>
  <nav class="tabs">
    ${[['map', 'map', 'Cesta'], ['kana', 'pen-line', 'Znaky'], ['workshop', 'puzzle', 'Dílna'], ['cards', 'layers', 'Sbírka'], ['shop', 'store', 'Obchod']]
      .map(([v, i, t]) => `<button class="${active === v ? 'on' : ''}" data-go="${v}"><span>${ic(i)}</span>${t}</button>`).join('')}
  </nav>`;
}
function go(v) { view = v; render(); window.scrollTo(0, 0); }
function render() {
  applyTheme();
  if (!isUnlocked()) return renderLock();
  if (!P) return renderPicker();
  if (view === 'map') return renderMap();
  if (view === 'kana') return renderKana();
  if (view === 'workshop') return renderWorkshop();
  if (view === 'cards') return renderCards();
  if (view === 'shop') return renderShop();
  if (view === 'parent') return renderParentGate();
  return renderMap();
}

function modal(html, cls = '') {
  closeModal();
  const m = document.createElement('div');
  m.className = 'overlay';
  m.innerHTML = `<div class="sheet ${cls}">${html}</div>`;
  m.addEventListener('click', (e) => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
  return m.firstElementChild;
}
function closeModal() { $$('.overlay').forEach((o) => o.remove()); }
function toast(t) {
  const d = document.createElement('div');
  d.className = 'toast'; d.textContent = t;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2600);
}
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#D9412B', '#E2A33B', '#F4A7B9', '#5C9E5A', '#2E4A7D'];
  for (let i = 0; i < 40; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.background = pick(colors);
    s.style.animationDelay = Math.random() * 0.5 + 's';
    s.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}

// globální kliknutí
document.addEventListener('click', (e) => {
  const say = e.target.closest('[data-say]');
  if (say) { speak(say.dataset.say); return; }
  if (e.target.closest('[data-switch]')) { closeModal(); renderPicker(); return; }
  const g = e.target.closest('[data-go]');
  if (g) { closeModal(); go(g.dataset.go); return; }
  const jw = e.target.closest('.jw');
  if (jw) jw.classList.toggle('reveal');
});

// =====================================================================
//  ZÁMEK (PIN)
// =====================================================================
function pinPad(title, sub, onDone, extra = '') {
  let pin = '';
  let busy = false;
  root.innerHTML = `
    <div class="lock">
      ${kiko()}
      <h1>${title}</h1>
      <p class="muted">${sub}</p>
      <div class="dots">${[0, 1, 2, 3].map(() => '<i></i>').join('')}</div>
      <p class="err"></p>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((n) => `<button ${n === '' ? 'disabled class="ghost"' : ''} data-n="${n}" ${n === '⌫' ? 'aria-label="Smazat"' : ''}>${n === '⌫' ? ic('delete') : n}</button>`).join('')}</div>
      ${extra}
    </div>`;
  const dots = $$('.dots i', root), err = $('.err', root);
  const draw = (msg = '') => { dots.forEach((d, i) => d.classList.toggle('on', i < pin.length)); err.textContent = msg; };
  $$('.pad button[data-n]', root).forEach((b) => b.addEventListener('pointerdown', async (e) => {
    e.preventDefault();
    if (busy) return;
    const n = b.dataset.n;
    if (n === '⌫') pin = pin.slice(0, -1);
    else if (n !== '' && pin.length < 4) pin += n;
    draw();
    if (pin.length === 4) {
      busy = true;
      const ok = await onDone(pin);
      busy = false;
      if (!ok) { pin = ''; draw('Špatný kód, zkus to znovu.'); }
    }
  }));
}
function renderLock() {
  const want = findProfile(URL_U);
  const raw = new URLSearchParams(location.search).get('u') || '';
  const hello = want ? want.name : raw ? raw.charAt(0).toUpperCase() + raw.slice(1, 20) : '';
  pinPad(hello ? `Ahoj, ${esc(hello)}!` : 'Vítej v dojo!', 'Zadej rodinný PIN.', async (pin) => {
    const cfg = await tryPin(pin);
    if (!cfg) return false;
    localStorage.setItem(LS_CFG, JSON.stringify(cfg));
    logEvent({ type: 'unlock' });
    await afterUnlock(true);
    return true;
  });
}

// =====================================================================
//  PROFILY
// =====================================================================
const DEFAULT_PROFILES = [{ id: LEGACY_PID, name: 'Lumír', pin: '' }];
const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20);
const URL_U = slug(new URLSearchParams(location.search).get('u'));
const URL_K = (location.hash.match(/k=([A-Za-z0-9]+)/) || [])[1] || '';
if (URL_K) history.replaceState(null, '', location.pathname + location.search); // klíč nenechávat v adresním řádku
function getProfiles() {
  try { const l = JSON.parse(localStorage.getItem(LS_PROFILES)); if (Array.isArray(l) && l.length) return l; } catch (e) { /* nic */ }
  return DEFAULT_PROFILES.slice();
}
function setProfiles(l) { localStorage.setItem(LS_PROFILES, JSON.stringify(l)); }
const findProfile = (id) => (id ? getProfiles().find((p) => p.id === id || slug(p.name) === id) : null);
async function hashPin(id, pin) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`dojo|${id}|${pin}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// načte profily z tabulky; profily vytvořené offline (local) tam pošle
async function refreshProfiles() {
  const c = getCfg();
  if (!c || !c.endpoint || !navigator.onLine) return;
  try {
    const j = await (await fetch(`${c.endpoint}?action=profiles&token=${encodeURIComponent(c.token)}`)).json();
    if (!j.ok || !Array.isArray(j.profiles)) { localStorage.setItem(LS_SV, '1'); return; }
    localStorage.setItem(LS_SV, String(j.v || 2));
    const local = getProfiles();
    let list = j.profiles;
    for (const p of local.filter((x) => x.local && !list.some((y) => y.id === x.id))) list = await pushProfile(p) || list;
    setProfiles(list);
    if (P) { const fresh = list.find((x) => x.id === P.id); if (fresh) P = fresh; }
  } catch (e) { /* offline */ }
}
async function pushProfile(p) {
  const c = getCfg();
  if (!c || !c.endpoint || serverV() < 2) return null;
  try {
    const j = await (await fetch(c.endpoint, { method: 'POST', body: JSON.stringify({ token: c.token, op: 'profile', profile: { id: p.id, name: p.name, pin: p.pin } }) })).json();
    return j.ok ? j.profiles : null;
  } catch (e) { return null; }
}
async function saveProfile(p) {
  const rec = { id: p.id, name: p.name, pin: p.pin || '', local: true };
  const list = getProfiles().filter((x) => x.id !== p.id).concat(rec);
  setProfiles(list);
  const server = await pushProfile(rec);
  if (server) setProfiles(server);
  return server ? 'ok' : 'local';
}
// staré uložení bez profilů → Lumírův profil (nic se nesmaže, jen přejmenuje klíč)
function migrateLegacyStorage() {
  const old = localStorage.getItem(LS_STATE);
  if (old && !localStorage.getItem(`${LS_STATE}.${LEGACY_PID}`)) {
    localStorage.setItem(`${LS_STATE}.${LEGACY_PID}`, old);
    const q = localStorage.getItem(LS_QUEUE);
    if (q) localStorage.setItem(`${LS_QUEUE}.${LEGACY_PID}`, q);
    if (!localStorage.getItem(LS_ACTIVE)) localStorage.setItem(LS_ACTIVE, LEGACY_PID);
  }
  if (old) { localStorage.setItem(`${LS_STATE}.bak`, old); localStorage.removeItem(LS_STATE); localStorage.removeItem(LS_QUEUE); }
}
async function afterUnlock(trusted) {
  if (!localStorage.getItem(LS_PROFILES)) await refreshProfiles(); else refreshProfiles();
  const active = localStorage.getItem(LS_ACTIVE);
  const want = findProfile(URL_U) || (URL_U ? null : findProfile(active));
  if (!want) return renderPicker();
  // odkaz na jiný profil, než je tady naposledy použitý → PIN profilu (pokud ho má)
  if (want.id !== active && want.pin && !trusted) return renderProfilePin(want);
  enterProfile(want);
}
function enterProfile(p) {
  if (P && P.id !== p.id) { save(); }
  P = p;
  localStorage.setItem(LS_ACTIVE, p.id);
  S = loadState(p.id);
  if (S.name !== p.name) { S.name = p.name; save(); }
  // události z doby před výběrem profilu
  const dq = JSON.parse(localStorage.getItem(`${LS_QUEUE}._device`) || '[]');
  if (dq.length) { setQueue(getQueue().concat(dq)); localStorage.removeItem(`${LS_QUEUE}._device`); }
  L = null; view = 'map';
  render();
  (async () => {
    if (serverV() < 2) await refreshProfiles();
    await pullRemote();
    sync(true);
  })();
}
async function pullRemote() {
  const p = P;
  try {
    const r = await fetchRemoteState();
    if (r && r.items && P === p) {
      const before = Object.keys(S.items).length;
      S = mergeStates(S, r); save();
      if (Object.keys(S.items).length !== before && !L) { render(); toast('Pokrok načten z tabulky'); }
    }
  } catch (e) { /* offline */ }
}
function renderProfilePin(p) {
  pinPad(`Ahoj, ${esc(p.name)}!`, 'Zadej svůj PIN.', async (pin) => {
    if ((await hashPin(p.id, pin)) !== p.pin) return false;
    enterProfile(p); return true;
  }, `<button class="linkbtn" data-picker>${ic('users')} Jiný profil</button>`);
  $('[data-picker]').onclick = () => renderPicker();
}
const hue = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
function renderPicker() {
  if (L) { L = null; }
  const list = getProfiles();
  root.innerHTML = `
    <div class="lock picker">
      ${kiko()}
      <h1>Kdo se bude učit?</h1>
      <div class="profiles">${list.map((p) => `
        <button class="prof ${P && P.id === p.id ? 'on' : ''}" data-p="${esc(p.id)}">
          <span class="av" style="--h:${hue(p.id)}">${esc(p.name.slice(0, 1).toUpperCase())}</span>
          <b>${esc(p.name)}</b>${p.pin ? ic('lock', 'plock') : ''}
        </button>`).join('')}</div>
      <button class="btn" data-add>${ic('user-plus')} Přidat profil</button>
      ${P ? `<button class="linkbtn" data-back>← Zpět do dojo</button>` : ''}
    </div>`;
  $$('[data-p]', root).forEach((b) => b.onclick = () => {
    const p = list.find((x) => x.id === b.dataset.p);
    if ((P && P.id === p.id) || !p.pin) enterProfile(p); else renderProfilePin(p);
  });
  $('[data-add]', root).onclick = () => {
    if (parentOk) return renderAddProfile();
    pinPad('Nový profil', 'Nový profil může přidat jen dospělý. Zadej rodinný PIN.', async (pin) => {
      const c = await tryPin(pin); if (!c) return false;
      localStorage.setItem(LS_CFG, JSON.stringify(c)); parentOk = true; renderAddProfile(); return true;
    }, `<button class="linkbtn" data-picker>← Zpět</button>`);
    $('[data-picker]').onclick = () => renderPicker();
  };
  const back = $('[data-back]', root); if (back) back.onclick = () => go('map');
}
function renderAddProfile() {
  root.innerHTML = `
    <div class="lock picker">
      ${kiko()}
      <h1>Nový profil</h1>
      <div class="card form">
        <label>Jméno<input id="pname" maxlength="20" autocomplete="off" placeholder="např. Nikol"></label>
        <label>PIN profilu (4 číslice, nepovinné)<input id="ppin" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="bez PINu"></label>
        <p class="small muted">PIN chrání profil, když se na jednom telefonu střídá víc lidí. Bez PINu se do profilu dostane každý, kdo má appku odemčenou.</p>
        <p class="err" id="perr"></p>
        <button class="btn primary wide" data-create>Vytvořit profil</button>
      </div>
      <button class="linkbtn" data-picker>← Zpět</button>
    </div>`;
  $('[data-picker]').onclick = () => renderPicker();
  $('[data-create]').onclick = async () => {
    const name = $('#pname').value.trim(), pin = $('#ppin').value.trim(), err = $('#perr');
    const id = slug(name);
    if (!id) return (err.textContent = 'Napiš jméno.');
    if (findProfile(id)) return (err.textContent = 'Profil s tímhle jménem už existuje.');
    if (pin && !/^\d{4}$/.test(pin)) return (err.textContent = 'PIN musí mít přesně 4 číslice.');
    const p = { id, name, pin: pin ? await hashPin(id, pin) : '' };
    const res = await saveProfile(p);
    toast(res === 'ok' ? `Profil ${name} vytvořen` : `Profil ${name} vytvořen v tomto zařízení (do tabulky se pošle později)`);
    enterProfile(findProfile(id));
  };
}
const profileLink = (p, cfg) => `${location.origin}${location.pathname}?u=${encodeURIComponent(p.id)}${cfg && cfg.linkKey ? `#k=${cfg.linkKey}` : ''}`;

// =====================================================================
//  v1.4: TEMPO, PEČEŤ, DVOJČATA, PÁSKY, NÁPOVĚDY
// =====================================================================
// Kikova energie: kolik NOVÝCH věcí (znaků, slov, vět) za den. Opakování je neomezené.
const newToday = () => Object.values(S.items).filter((x) => x.first && dateStr(new Date(x.first)) === today()).length;
const energyLimit = () => +S.settings.newPerDay || 0; // 0 = bez omezení
const energyLeft = () => (energyLimit() ? Math.max(0, energyLimit() - newToday()) : 99);
const unitHasNew = (u) => unitItems(u).some((id) => str(id) < 0);
// Návrat po pauze: poslední tréninkový den před dneškem je aspoň 2 dny zpátky.
function daysAway() {
  const last = S.days.filter((d) => d < today()).sort().pop();
  if (!last) return 0;
  return Math.round((new Date(today() + 'T12:00') - new Date(last + 'T12:00')) / 864e5);
}
const backFromPause = () => !S.days.includes(today()) && daysAway() >= 2;
// Týden po–ne: razítko za každý den s lekcí, za 4 dny bonus. Vynechaný den nic nebere.
const WEEK_GOAL = 4, WEEK_BONUS = 50;
function weekDays() {
  const d = new Date(today() + 'T12:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return dateStr(x); });
}
function weekHtml() {
  const wd = weekDays(), n = wd.filter((d) => S.days.includes(d)).length, got = !!S.weeks[wd[0]];
  return `<section class="week">
    <div class="wrow">${wd.map((d, i) => `<div class="wd ${S.days.includes(d) ? 'on' : ''} ${d === today() ? 'today' : ''}"><i>${S.days.includes(d) ? ic('stamp') : ''}</i><span>${['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'][i]}</span></div>`).join('')}</div>
    <div class="small muted center">${got ? `${ic('check')} Týdenní bonus získán! Každý další den je jen pro radost.` : `${ic('gift')} ${Math.min(n, WEEK_GOAL)} / ${WEEK_GOAL} dnů tento týden → bonus ${WEEK_BONUS} mincí`}</div>
  </section>`;
}
function claimWeek() {
  const wd = weekDays();
  if (S.weeks[wd[0]] || wd.filter((d) => S.days.includes(d)).length < WEEK_GOAL) return 0;
  S.weeks[wd[0]] = today();
  logEvent({ type: 'week', week: wd[0], coins: WEEK_BONUS });
  return earn(WEEK_BONUS);
}
function energyHtml() {
  const lim = energyLimit();
  if (!lim) return '';
  const left = energyLeft();
  return `<div class="energy" title="Kikova energie na nové věci"><span>${ic('zap')} Energie na nové</span>
    <span class="dots">${Array.from({ length: lim }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span></div>`;
}

// Pečeť mistra: lekce je dokončená a všechno z ní drží i po dalších dnech (síla 3+).
const sealProgress = (u) => { const ids = unitItems(u); return ids.filter((id) => str(id) >= 3).length / ids.length; };
function checkSeal(u) {
  if (S.sealed[u.n] || !S.unitDone[u.n]) return false;
  if (unitItems(u).every((id) => str(id) >= 3)) { S.sealed[u.n] = today(); logEvent({ type: 'seal', unit: u.n }); return true; }
  return false;
}

// Dvojčata: dvojice, které se pletou (z vlastních chyb + známé podobné znaky s častými chybami).
const twinKey = (a, b) => [a, b].sort().join('|');
function noteConfusion(given, expected) {
  if (!given || !expected || given === expected) return;
  let a = null, b = null;
  if (KANA[given] && KANA[expected]) { a = 'k:' + given; b = 'k:' + expected; } else if (WORD_BY_ID[given] && WORD_BY_ID[expected]) { a = 'w:' + given; b = 'w:' + expected; }
  if (!a) return;
  const k = twinKey(a, b);
  S.conf[k] = Math.max(0, S.conf[k] || 0) + 1;
}
function twinPairs(max = 3) {
  // známé podobné znaky, které mají obě strany aspoň 2 chyby → přidat jednou jako dvojčata
  for (const g of CONFUSE) {
    const ch = [...g];
    for (let i = 0; i < ch.length; i++) for (let j = i + 1; j < ch.length; j++) {
      const a = 'k:' + ch[i], b = 'k:' + ch[j], k = twinKey(a, b);
      if (S.conf[k] === undefined && S.items[a] && S.items[b] && S.items[a].bad >= 2 && S.items[b].bad >= 2) S.conf[k] = 2;
    }
  }
  return Object.entries(S.conf).filter(([k, n]) => n >= 2 && k.split('|').every((id) => S.items[id] && itemExists(id)))
    .sort((x, y) => y[1] - x[1]).slice(0, max).map(([k]) => k.split('|'));
}
function twinTip(a, b) {
  const x = splitId(a)[1], y = splitId(b)[1];
  return TWIN_TIPS[x + y] || TWIN_TIPS[y + x] || '';
}

// Pásky
const beltByN = (n) => BELTS.find((b) => b.n === n);
const beltById = (id) => BELTS.find((b) => b.id === id);
const beltDone = (b) => !!S.exams[b.id];
const examOpen = (b) => !!S.unitDone[b.n];
function currentBelt() { let c = null; for (const b of BELTS) if (beltDone(b)) c = b; return c; }
const beltSvg = (b, w = 34) => `<svg class="belt" viewBox="0 0 40 24" width="${w}" aria-hidden="true"><rect x="1" y="7" width="38" height="9" rx="2" fill="${b.color}" stroke="${b.edge}"/><path d="M17 11 L11 23 L16 22 L19 14 Z M23 11 L29 23 L24 22 L21 14 Z" fill="${b.color}" stroke="${b.edge}"/><rect x="16" y="5" width="8" height="13" rx="2" fill="${b.color}" stroke="${b.edge}"/></svg>`;
const starsHtml = (n, max = 3) => `<span class="stars">${Array.from({ length: max }, (_, i) => ic('star', i < n ? 'on' : '')).join('')}</span>`;
const storyById = (id) => STORIES.find((x) => x.id === id);
const storyOpen = (st) => { const b = BELTS.find((x) => x.story === st.id); return b ? beltDone(b) : !!S.unitDone[st.u]; };

// Nápovědy: v lekcích 1–4 zdarma, pak 1× za lekci zdarma a další za 5 mincí. Režim Mistr: vždy 5 mincí, ale ×1,5 mincí za lekci.
const HINT_PRICE = 5;
function hintLevel() { if (!L) return 0; if (L.mode === 'unit') return L.unit; if (L.mode === 'exam') return 99; return currentUnit().n; }
function hintCost() {
  if (!L) return 0;
  if (S.settings.master) return HINT_PRICE;
  if (hintLevel() <= 4) return 0;
  return L.freeHint ? HINT_PRICE : 0;
}

// =====================================================================
//  MAPA CESTY
// =====================================================================
function renderMap() {
  const due = dueItems().length;
  const st = streak();
  const r = rank(), nr = nextRank();
  const doneToday = S.days.includes(today());
  let step = 0;
  const offOf = () => ['0', '-60px', '0', '60px'][step++ % 4];
  const nodes = UNITS.map((u) => {
    const p = unitProgress(u);
    const done = !!S.unitDone[u.n];
    const open = unitUnlocked(u);
    const cls = done ? 'done' : open ? 'open' : 'locked';
    const isCur = open && !done;
    let html = `<div class="node-wrap" style="--off:${offOf()}">
      <button class="node ${cls} ${isCur ? 'cur' : ''} ${S.sealed[u.n] ? 'sealed' : ''}" data-unit="${u.n}" style="--p:${Math.round(p * 100)}">
        <span class="nk">${open ? u.kana[0] : ic('lock')}</span>${S.sealed[u.n] ? `<span class="seal" title="Pečeť mistra">${ic('stamp')}</span>` : ''}
      </button>
      <div class="nlabel">${u.n}. ${u.title}${isCur ? ' <b>← tady</b>' : ''}</div>
    </div>`;
    const b = beltByN(u.n);
    if (b) {
      const eo = examOpen(b), ed = beltDone(b);
      html += `<div class="node-wrap" style="--off:${offOf()}">
        <button class="node exam ${ed ? 'done' : eo ? 'open cur' : 'locked'}" data-exam="${b.id}"><span class="nk">${beltSvg(b, 44)}</span></button>
        <div class="nlabel">Zkouška: ${esc(b.cz)} ${ed ? starsHtml(S.exams[b.id].stars) : ''}</div>
      </div>`;
      const st = b.story && storyById(b.story);
      if (st) {
        const so = storyOpen(st), sd = !!S.stories[st.id];
        html += `<div class="node-wrap" style="--off:${offOf()}">
          <button class="node story ${sd ? 'done' : so ? 'open cur' : 'locked'}" data-story="${st.id}"><span class="nk">${ic(so ? 'book-open' : 'lock')}</span></button>
          <div class="nlabel">Příběh: ${esc(st.title)}</div>
        </div>`;
      }
    }
    return html;
  }).join('');
  const pairs = twinPairs(3);
  const cu = currentUnit();
  const tired = energyLimit() && energyLeft() === 0 && unitHasNew(cu) && unitUnlocked(cu);
  const belt = currentBelt();
  const boss = bossUnlocked();
  const back = backFromPause() && due >= 3;
  root.innerHTML = shell(`
    <section class="hello">
      ${kiko()}
      <div class="bubble">${back ? 'Vítej zpátky! Mozek si mezitím odpočinul – teď si to rychle osvěžíme. Dej si rozcvičku, jsou to jen 3 minutky.' : tired ? 'Dnes ses naučil spoustu nového! Teď se ti to musí v hlavě uležet – zítra budu mít zase sílu na nové znaky. Zatím můžeš trénovat, kreslit nebo číst příběhy.' : doneToday ? 'Dnes už máš splněno! Můžeš pokračovat, nebo si dát pauzu.' : pick(KIKO_LINES)}</div>
    </section>
    ${energyHtml()}
    ${weekHtml()}
    <section class="rankbar">
      <div class="rkrow"><span><span class="rk">${r.k}</span> ${r.cz}</span><span class="beltchip">${belt ? `${beltSvg(belt, 26)} ${esc(belt.cz)}` : `${ic('award')} První pásek po lekci 2`}</span></div>
      <div class="xpbar"><i style="width:${nr ? Math.round(((S.xp - r.xp) / (nr.xp - r.xp)) * 100) : 100}%"></i></div>
      <div class="muted small">${nr ? `${S.xp} / ${nr.xp} XP do „${nr.cz}“` : `${S.xp} XP – nejvyšší hodnost!`}</div>
    </section>
    ${back ? `<button class="review-card warm" data-warmup>
      <span class="big">${ic('sunrise')}</span><span><b>Rozcvička – 3 minuty</b><br><span class="muted">8 otázek, nejdřív to, co ti dává nejvíc zabrat</span></span>
    </button>` : due >= 3 ? `<button class="review-card" data-review>
      <span class="big">${ic('repeat')}</span><span><b>Trénink</b><br><span class="muted">${Math.min(due, 10)} otázek · cca ${Math.max(2, Math.round(Math.min(due, 10) / 3))} min</span></span>
    </button>` : ''}
    ${pairs.length ? `<button class="review-card twins-card" data-twins>
      <span class="big">${ic('copy')}</span><span><b>Dvojčata</b><br><span class="muted">${pairs.map((p) => p.map((id) => { const l = itemLabel(id); return `${l.jp} <small>(${esc(l.r)})</small>`; }).join(' / ')).join(' · ')} – tyhle se ti pletou</span></span>
    </button>` : ''}
    <h2 class="world">${WORLD.title}</h2>
    <div class="path">${nodes}
      <div class="node-wrap" style="--off:0">
        <button class="node boss ${S.bossDone ? 'done' : boss ? 'open cur' : 'locked'}" data-boss style="--p:${S.bossDone ? 100 : 0}"><span class="nk">${ic('crown')}</span></button>
        <div class="nlabel">Brána draka – závěrečná zkouška</div>
      </div>
      <div class="soon">Svět 2: Katakana – už brzy ${ic('flower-2')}</div>
    </div>
    <button class="linkbtn" data-wish>${ic('message-circle')} Vzkaz pro tátu a Clauda</button>
    <p class="muted small center">Celkem tréninkových dní: ${S.days.length} · v řadě: ${st}</p>
  `, 'map');
  $$('[data-unit]').forEach((b) => b.onclick = () => openUnit(UNITS[+b.dataset.unit - 1]));
  $('[data-boss]').onclick = () => {
    if (!boss) return toast('Bránu otevřeš, až projdeš všech 11 lekcí.');
    startLesson('boss');
  };
  const rv = $('[data-review]'); if (rv) rv.onclick = () => startLesson('review');
  const wu = $('[data-warmup]'); if (wu) wu.onclick = () => startLesson('warmup');
  const tw = $('[data-twins]'); if (tw) tw.onclick = () => startLesson('twins');
  $$('[data-exam]').forEach((b) => b.onclick = () => openExam(beltById(b.dataset.exam)));
  $$('[data-story]').forEach((b) => b.onclick = () => {
    const st = storyById(b.dataset.story);
    if (!storyOpen(st)) { const bb = BELTS.find((x) => x.story === st.id); return toast(`Příběh se odemkne po zkoušce: ${bb ? bb.cz : 'pásek'}.`); }
    openStory(st);
  });
  $('[data-wish]').onclick = openWish;
}

function openUnit(u) {
  if (!unitUnlocked(u)) { toast(`Nejdřív dokonči lekci ${u.n - 1}.`); return; }
  const p = Math.round(unitProgress(u) * 100);
  const words = WORDS.filter((w) => w.u === u.n);
  const sents = SENTENCES.filter((s) => s.u === u.n);
  const done = !!S.unitDone[u.n];
  const sh = modal(`
    <h2>${u.n}. ${u.title}</h2>
    <div class="kchips">${[...u.kana].map((k) => `<span class="kchip s${Math.max(0, Math.min(3, str('k:' + k)))} ${str('k:' + k) < 0 ? 'new' : ''}"><b>${k}</b><i>${KANA[k].r}</i></span>`).join('')}</div>
    <p class="muted">${words.length} slovíček${sents.length ? ` · ${sents.length} vět` : ''} · pokrok ${p} %</p>
    <div class="prog"><i style="width:${p}%"></i></div>
    <p class="small muted">Odměna: karta <b>${CARD_BY_ID[u.card].k}</b> ${S.cards[u.card] ? ic('check') + ' získaná' : ''}</p>
    ${done ? `<p class="small">${ic('stamp')} <b>Pečeť mistra:</b> ${S.sealed[u.n] ? `získaná ${S.sealed[u.n]}` : `${Math.round(sealProgress(u) * 100)} % pevně naučeno. Opakuj tuhle lekci i v dalších dnech – až všechno vydrží, dostaneš pečeť a 40 mincí.`}</p>` : ''}
    ${!done && energyLimit() && energyLeft() === 0 && unitHasNew(u) ? `<div class="mnemo">${ic('zap')} Kiko už dnes nemá sílu na nové věci – nové znaky se musí přes noc uležet. Teď si můžeš tuhle lekci jen procvičit (taky za mince!).</div>` : ''}
    <button class="btn primary wide" data-start>${done ? 'Procvičit znovu' : energyLimit() && energyLeft() === 0 && unitHasNew(u) ? 'Procvičit' : p > 0 ? 'Pokračovat' : 'Začít lekci'}</button>
    <button class="btn wide ghost" data-close>Zavřít</button>`);
  $('[data-start]', sh).onclick = () => { closeModal(); startLesson('unit', u); };
  $('[data-close]', sh).onclick = closeModal;
}

function openExam(b) {
  if (!examOpen(b)) return toast(`Zkoušku otevřeš, až dokončíš lekci ${b.n}.`);
  const best = S.exams[b.id] ? S.exams[b.id].stars : 0;
  const sh = modal(`<div class="center">${beltSvg(b, 110)}</div>
    <h2 class="center">Zkouška: ${esc(b.cz)}</h2>
    <p class="muted">Směs všeho z lekcí 1–${b.n}: znaky, poslech, slova, obtahování. Nedá se propadnout – dostaneš 1 až 3 hvězdy a zkoušku můžeš kdykoli zopakovat.</p>
    ${best ? `<p class="center">Tvůj rekord: ${starsHtml(best)}</p>` : `<p class="small">Odměna: ${esc(b.cz)}, karta <b>${CARD_BY_ID[b.card].k}</b>, mince za hvězdy${b.story ? ' a nový příběh' : ''}.</p>`}
    <p class="small muted">${ic('star')} 3 hvězdy = aspoň 90 % · 2 hvězdy = aspoň 75 %</p>
    <button class="btn primary wide" data-warm-exam>${ic('sunrise')} Rozcvička (5 otázek), pak zkouška</button>
    <button class="btn wide" data-go-exam>${best ? 'Rovnou zkusit znovu' : 'Rovnou na zkoušku'}</button>
    <button class="btn wide ghost" data-close>Zavřít</button>`);
  $('[data-warm-exam]', sh).onclick = () => { closeModal(); startLesson('examwarm', null, b); };
  $('[data-go-exam]', sh).onclick = () => { closeModal(); startLesson('exam', null, b); };
  $('[data-close]', sh).onclick = closeModal;
}

// ---------- Kikovy příběhy (mini-manga) ----------
const WHO = {
  kiko: { cz: 'Kiko' }, narr: { cz: '' }, oni: { cz: 'Démon', ic: 'ghost', col: '#D9412B' }, sensei: { cz: 'Mistr', ic: 'graduation-cap', col: '#2E4A7D' },
  ani: { cz: 'Starší brácha', ic: 'user-round', col: '#5C9E5A' }, otouto: { cz: 'Mladší bráška', ic: 'baby', col: '#E2A33B' }, hito: { cz: '???', ic: 'circle-help', col: '#7A6E5D' },
};
function openStory(st) {
  let shown = 1;
  const panelHtml = (pn, i) => {
    const w = WHO[pn.who] || WHO.narr;
    const text = pn.p.join('');
    const line = `<span class="jsent">${pn.p.map((p) => jpPart(p)).join('')}</span>`;
    if (pn.who === 'narr') return `<div class="panel narr" style="--i:${i}"><div class="cap">${line} ${speakBtn(text)}</div><button class="tr" data-tr>${ic('languages')} Překlad</button><div class="trx hid">${esc(pn.cz)}</div></div>`;
    const av = pn.who === 'kiko' ? kiko() : `<span class="av2" style="--c:${w.col}">${ic(w.ic)}</span>`;
    return `<div class="panel ${i % 2 ? 'rt' : ''}" style="--i:${i}"><div class="who">${av}<small>${esc(w.cz)}</small></div>
      <div class="bub">${line} ${speakBtn(text)}<button class="tr" data-tr>${ic('languages')} Překlad</button><div class="trx hid">${esc(pn.cz)}</div></div></div>`;
  };
  const draw = () => {
    const done = shown >= st.panels.length;
    root.innerHTML = `<div class="lesson story-screen">
      <div class="ltop"><button class="icon x" data-sq aria-label="Zavřít">${ic('x')}</button><div class="bar"><i style="width:${Math.round(shown / st.panels.length * 100)}%"></i></div></div>
      <div class="lbody"><h2 class="center">${ic('book-open')} ${esc(st.title)}</h2>
        <div class="manga">${st.panels.slice(0, shown).map(panelHtml).join('')}</div></div>
      <div class="lfoot"><button class="btn primary wide" data-sn>${done ? 'Otázky k příběhu' : 'Dál'}</button></div></div>`;
    $$('[data-tr]').forEach((b) => b.onclick = () => { b.nextElementSibling.classList.toggle('hid'); });
    $('[data-sq]').onclick = () => go('map');
    $('[data-sn]').onclick = () => { if (done) quiz(); else { shown++; draw(); } };
    const body = $('.lbody'); body.scrollTop = body.scrollHeight;
    const last = st.panels[shown - 1];
    setTimeout(() => speak(last.p.join('')), 250);
  };
  const quiz = () => {
    let qi = 0, good = 0;
    const ask = () => {
      const q = st.q[qi];
      const opts = shuffle(q.o.map((o, i) => ({ o, ok: i === 0 })));
      root.innerHTML = `<div class="lesson"><div class="ltop"><button class="icon x" data-sq aria-label="Zavřít">${ic('x')}</button><div class="bar"><i style="width:${Math.round(qi / st.q.length * 100)}%"></i></div></div>
        <div class="lbody"><div class="prompt"><p class="q">${esc(q.q)}</p></div><div class="opts">${opts.map((x, i) => `<button class="opt" data-qi="${i}">${esc(x.o)}</button>`).join('')}</div></div>
        <div class="lfoot"><button class="btn ghost small" data-back>${ic('book-open')} Přečíst znovu</button></div></div>`;
      $('[data-sq]').onclick = () => go('map');
      $('[data-back]').onclick = () => { shown = st.panels.length; draw(); };
      $$('[data-qi]').forEach((b) => b.onclick = () => {
        const x = opts[+b.dataset.qi];
        $$('[data-qi]').forEach((y) => { y.disabled = true; if (opts[+y.dataset.qi].ok) y.classList.add('right'); });
        if (!x.ok) b.classList.add('wrong'); else good++;
        beep(x.ok);
        $('.lfoot').innerHTML = `<div class="fb ${x.ok ? 'ok' : 'bad'}"><div class="fbh">${x.ok ? ic('circle-check') + ' ' + pick(PRAISE) : ic('lightbulb') + ' Správně je: ' + esc(q.o[0])}</div><button class="btn ${x.ok ? 'green' : 'orange'} wide" data-qn>Pokračovat</button></div>`;
        $('[data-qn]').onclick = () => { qi++; if (qi < st.q.length) ask(); else finish(); };
      });
    };
    const finish = () => {
      const first = !S.stories[st.id];
      let bonus = 0;
      if (first) { S.stories[st.id] = today(); bonus = earn(25); }
      if (!S.days.includes(today())) S.days.push(today());
      logEvent({ type: 'story', story: st.id, good, total: st.q.length });
      const nb = checkBadges();
      save(); sync();
      if (first) confetti();
      root.innerHTML = `<div class="result">${kiko()}<h1>Příběh přečten! ${ic('book-open')}</h1>
        <div class="resstats"><div><b>${good}/${st.q.length}</b><span>otázek</span></div>${bonus ? `<div><b>+${bonus}</b><span>${ic('coins')} mincí</span></div>` : ''}</div>
        ${badgesHtml(nb)}
        <p class="muted">Všechny věty z příběhu už umíš přečíst. すごい (sugoi = paráda)!</p>
        <button class="btn primary wide" data-home>Zpět na cestu</button></div>`;
      $('[data-home]').onclick = () => go('map');
    };
    ask();
  };
  draw();
}

function openWish() {
  const sh = modal(`
    <h2>${ic('message-circle')} Vzkaz</h2>
    <p class="muted">Napiš, co tě baví, co ne, nebo jaká slova a věty chceš umět. Táta s Claudem podle toho appku vylepší.</p>
    <textarea id="wish" rows="4" placeholder="Třeba: chci umět říct „jsem hladový“…"></textarea>
    <button class="btn primary wide" data-send>Odeslat</button>`);
  $('[data-send]', sh).onclick = () => {
    const t = $('#wish', sh).value.trim();
    if (!t) return;
    logEvent({ type: 'wish', text: t });
    save(); sync(true);
    closeModal(); toast('Odesláno, díky!');
  };
}

// =====================================================================
//  LEKCE
// =====================================================================
let L = null;

function newTarget() { const a = accuracy(); return a >= 0.9 ? 4 : a >= 0.75 ? 3 : 2; }

const cz2jpOk = (id) => str(id) >= 2 && !(S.items[id] && S.items[id].easy);
function exercisesFor(id, phase) {
  const [t] = splitId(id);
  const s = str(id);
  if (t === 'k') {
    if (phase === 'new1') return { t: 'k2r', id };
    if (phase === 'new2') return { t: pick(canSpeak() ? ['r2k', 'listen'] : ['r2k']), id };
    const opts = s <= 1 ? ['k2r', 'r2k'] : ['r2k', 'k2r', 'trace'];
    if (canSpeak() && s >= 1) opts.push('listen');
    return { t: pick(opts), id };
  }
  if (t === 'w') {
    if (phase === 'new1') return { t: 'w_meaning', id };
    if (phase === 'new2') return { t: 'w_build', id };
    // „česky → japonsky“ je nejtěžší: až od úrovně 2 a ne hned po chybě v něm
    const opts = s <= 1 ? ['w_meaning', 'w_meaning', 'w_build'] : ['w_build', 'w_meaning', ...(cz2jpOk(id) ? ['w_cz2jp'] : [])];
    if (canSpeak() && s >= 1) opts.push('w_listen');
    return { t: pick(opts), id };
  }
  if (phase === 'new1') return { t: 's_build', id };
  if (phase === 'new2') return { t: 's_meaning', id };
  return { t: pick(['s_build', 's_build', 's_meaning']), id };
}

function reviewPick(n, maxUnit, exclude) {
  const t = now();
  const ids = Object.keys(S.items).filter((id) => itemExists(id) && !exclude.has(id) && itemUnit(id) <= maxUnit);
  ids.sort((a, b) => {
    const A = S.items[a], B = S.items[b];
    const da = A.due <= t ? 0 : 1, db = B.due <= t ? 0 : 1;
    if (da !== db) return da - db;
    if (A.s !== B.s) return A.s - B.s;
    return A.due - B.due;
  });
  // trochu náhody v pořadí, ať to není pořád stejné
  return shuffle(ids.slice(0, n + 3)).slice(0, n);
}

const UNGRADED = ['intro', 'tip', 'twins_intro'];
function startLesson(mode, unit, belt) {
  const q = [];
  const newIds = [];
  const graded = () => q.filter((x) => !UNGRADED.includes(x.t)).length;
  if (mode === 'unit') {
    const room = energyLeft(); // Kikova energie – kolik nových věcí ještě dnes
    if (unit.tip && !S.tips[unit.tip] && room > 0) q.push({ t: 'tip', tip: unit.tip });
    const kNew = [...unit.kana].filter((k) => !S.items['k:' + k]);
    const target = Math.min(room, newTarget() + (unit.n === 7 ? 1 : 0));
    if (room <= 0) { /* dnes už jen opakování */ } else if (kNew.length) newIds.push(...kNew.slice(0, target).map((k) => 'k:' + k));
    else {
      const wNew = WORDS.filter((w) => w.u === unit.n && !S.items['w:' + w.id]);
      if (wNew.length) newIds.push(...wNew.slice(0, Math.min(3, target)).map((w) => 'w:' + w.id));
      else {
        const sNew = SENTENCES.filter((s) => s.u === unit.n && !S.items['s:' + s.id]);
        newIds.push(...sNew.slice(0, Math.min(2, target)).map((s) => 's:' + s.id));
      }
    }
    const later = [];
    for (const id of newIds) {
      const [t, key] = splitId(id);
      if (t === 's' && SENT_BY_ID[key].tip && !S.tips[SENT_BY_ID[key].tip]) q.push({ t: 'tip', tip: SENT_BY_ID[key].tip });
      q.push({ t: 'intro', id });
      q.push(exercisesFor(id, 'new1'));
      later.push(exercisesFor(id, 'new2'));
    }
    const exclude = new Set(newIds);
    const nRev = Math.max(3, 10 - graded() - later.length);
    // přednost mají věci z této lekce, pak starší
    const fromUnit = reviewPick(Math.ceil(nRev * 0.6), unit.n, exclude).filter((id) => itemUnit(id) === unit.n);
    fromUnit.forEach((id) => exclude.add(id));
    const older = reviewPick(nRev - fromUnit.length, unit.n, exclude);
    const rest = shuffle([...later, ...[...fromUnit, ...older].map((id) => exercisesFor(id, 'review'))]);
    const kanaKnownCount = introducedKana().length + newIds.filter((x) => x.startsWith('k:')).length;
    if (kanaKnownCount >= 4 && newIds.some((x) => x.startsWith('k:'))) rest.splice(Math.min(2, rest.length), 0, { t: 'match' });
    q.push(...rest);
    if (!newIds.length && !rest.length) q.push(...reviewPick(8, unit.n, new Set()).map((id) => exercisesFor(id, 'review')));
  } else if (mode === 'review') {
    const ids = reviewPick(10, 99, new Set());
    q.push(...ids.map((id) => exercisesFor(id, 'review')));
    if (introducedKana().length >= 4) q.splice(3, 0, { t: 'match' });
  } else if (mode === 'warmup') {
    // rozcvička po pauze: 8 otázek, nejdřív nejslabší věci, které čekají
    q.push(...reviewPick(8, 99, new Set()).map((id) => exercisesFor(id, 'review')));
  } else if (mode === 'examwarm') {
    // rozcvička před zkouškou: 5 nejslabších věcí z lekcí, které zkouška obsahuje
    const pool = Object.keys(S.items).filter((id) => itemExists(id) && itemUnit(id) <= belt.n);
    const weak = (id) => { const x = S.items[id]; return x.s * 2 - x.bad + x.ok * 0.3; };
    q.push(...shuffle(pool.sort((a, b) => weak(a) - weak(b)).slice(0, 5)).map((id) => exercisesFor(id, 'review')));
  } else if (mode === 'boss') {
    const all = Object.keys(S.items).filter(itemExists);
    q.push(...shuffle(all).slice(0, 15).map((id) => exercisesFor(id, 'review')));
  } else if (mode === 'twins') {
    const pairs = twinPairs(3);
    const tail = [];
    for (const pair of pairs) {
      q.push({ t: 'twins_intro', pair });
      const asks = shuffle([pair[0], pair[1], pair[0], pair[1]]);
      asks.slice(0, 3).forEach((id) => q.push({ t: 'twins_q', id, pair }));
      tail.push({ t: 'twins_q', id: asks[3], pair });
    }
    q.push(...shuffle(tail));
  } else if (mode === 'exam') {
    const pool = Object.keys(S.items).filter((id) => itemExists(id) && itemUnit(id) <= belt.n);
    const ks = shuffle(pool.filter((id) => id.startsWith('k:'))), ws = shuffle(pool.filter((id) => id.startsWith('w:'))), ss = shuffle(pool.filter((id) => id.startsWith('s:')));
    const kT = ['r2k', 'k2r', ...(canSpeak() ? ['listen', 'listen'] : ['r2k'])], wT = ['w_cz2jp', 'w_build', 'w_meaning', ...(canSpeak() ? ['w_listen'] : [])];
    ks.slice(0, 6).forEach((id, i) => q.push({ t: i === 0 ? 'trace' : kT[i % kT.length], id }));
    ws.slice(0, ss.length ? 5 : 7).forEach((id, i) => { const t = wT[i % wT.length]; q.push({ t: t === 'w_cz2jp' && !cz2jpOk(id) ? 'w_meaning' : t, id }); });
    ss.slice(0, 2).forEach((id, i) => q.push({ t: i ? 's_meaning' : 's_build', id }));
    const first = q.shift();
    shuffle(q); q.splice(2, 0, first); // obtahování ne hned na začátku
    if (ks.length >= 4) q.splice(5, 0, { t: 'match' });
  }
  if (!q.length) { toast('Tady zatím není co procvičovat.'); return; }
  L = {
    id: uid(), mode, unit: unit ? unit.n : 0, belt: belt ? belt.id : '', q, i: 0, start: now(), exStart: now(),
    correct: 0, wrong: 0, newIds, retried: new Set(), hint: false, freeHint: false, answers: [], mistakesById: {},
    total: q.filter((x) => !UNGRADED.includes(x.t)).length,
  };
  history.pushState({ lesson: true }, '');
  renderEx();
}

function lessonShell(body, foot = '') {
  const pct = Math.round((L.i / L.q.length) * 100);
  root.innerHTML = `
  <div class="lesson">
    <div class="ltop">
      <button class="icon x" data-quit aria-label="Ukončit">${ic('x')}</button>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${L.mode === 'boss' ? `<span class="pill">${ic('crown')}</span>` : L.mode === 'exam' ? `<span class="pill">${beltSvg(beltById(L.belt), 26)}</span>` : L.mode === 'twins' ? `<span class="pill">${ic('copy')}</span>` : ''}
    </div>
    <div class="lbody">${body}</div>
    <div class="lfoot">${foot}</div>
  </div>`;
  $('[data-quit]').onclick = confirmQuit;
}

function confirmQuit() {
  const sh = modal(`<h2>Chceš skončit?</h2><p class="muted">V pohodě – všechno, co ses už naučil, zůstane uložené.</p>
    <button class="btn primary wide" data-stay>Pokračovat v lekci</button><button class="btn wide ghost" data-leave>Skončit</button>`);
  $('[data-stay]', sh).onclick = closeModal;
  $('[data-leave]', sh).onclick = () => {
    closeModal();
    logLesson(false);
    save(); sync();
    L = null; go('map');
  };
}
window.addEventListener('popstate', () => { if (L) { history.pushState({ lesson: true }, ''); confirmQuit(); } });

function next() {
  L.i++;
  L.hint = false;
  if (L.i >= L.q.length) return finishLesson();
  renderEx();
}

function renderEx() {
  const ex = L.q[L.i];
  L.exStart = now();
  const fn = EX[ex.t];
  if (!fn) { next(); return; }
  fn(ex);
}

function answer(ex, ok, info = {}) {
  const ms = now() - L.exStart;
  const ids = ex.ids || [ex.id];
  for (const id of ids) {
    const good = ex.perItem ? !ex.perItem[id] : ok;
    grade(id, good);
    if (!good) L.mistakesById[id] = (L.mistakesById[id] || 0) + 1;
    // chyba v „česky → japonsky“ → příště lehčí typ; po správné odpovědi jinde se to zase vrátí
    if (id.startsWith('w:')) { if (!good && ex.t === 'w_cz2jp') S.items[id].easy = 1; else if (good && ex.t !== 'w_cz2jp') delete S.items[id].easy; }
  }
  if (ok) L.correct++; else L.wrong++;
  L.answers.push({ ok });
  if (!ok) noteConfusion(info.given, info.expected);
  logEvent({
    type: 'answer', lesson: L.id, mode: L.mode, unit: L.unit, item: ex.id || ids.join(','), ex: ex.t,
    ok: ok ? 1 : 0, ms, hint: L.hint ? 1 : 0, given: info.given || '', expected: info.expected || '', retry: ex.retry ? 1 : 0,
  });
  // chybnou otázku zopakujeme o kousek později (jednou)
  if (!ok && ex.id && !L.retried.has(ex.id) && L.mode !== 'boss' && L.mode !== 'exam') {
    L.retried.add(ex.id);
    const pos = Math.min(L.q.length, L.i + 3);
    L.q.splice(pos, 0, L.mode === 'twins' && ex.pair ? { t: 'twins_q', id: ex.id, pair: ex.pair, retry: true } : { ...exercisesFor(ex.id, 'review'), retry: true });
  }
  save();
  beep(ok);
  feedback(ok, info.explain || '', info.sayText);
}

const PRAISE = ['Správně!', 'Výborně!', 'Super!', 'すごい! Paráda!', 'Jako pravý nindža!', 'Přesně tak!', 'Trefa!'];
const SOFT = ['Skoro!', 'Nevadí – tohle se ještě vrátí.', 'To se stává i mistrům.', 'V pohodě, zkusíme to znovu.'];
function feedback(ok, explain, sayText) {
  const foot = $('.lfoot');
  foot.innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}">
    <div class="fbh">${ok ? ic('circle-check') + ' ' + pick(PRAISE) : ic('lightbulb') + ' ' + pick(SOFT)}</div>
    ${explain ? `<div class="fbx">${explain}</div>` : ''}
    <button class="btn ${ok ? 'green' : 'orange'} wide" data-cont>Pokračovat</button></div>`;
  $$('.lbody button.opt, .lbody .tile').forEach((b) => b.disabled = true);
  $('[data-cont]').onclick = next;
  if (sayText && !ok) speak(sayText);
}

const kanaExplain = (k) => `<span class="fbk">${k}</span> = <b>${KANA[k].r}</b><br><span class="small">${ic('lightbulb')} ${esc(KANA[k].m)}</span>`;
const wordExplain = (w) => `${jp(w.jp, { force: true })} = <b>${esc(w.cz)}</b> ${wi(w)}`;
const sentExplain = (s) => `${jpSentence(s, { force: true })}<br><b>${esc(s.cz)}</b>`;

// --- výběr možností ---
function kanaPool(k, n) {
  const known = introducedKana().filter((x) => x !== k);
  const conf = uniq(CONFUSE.filter((g) => g.includes(k)).join('').split('')).filter((c) => c !== k && known.includes(c));
  let pool = uniq([...shuffle(conf), ...shuffle(known)]);
  if (pool.length < n) {
    const u = UNITS.find((x) => x.kana.includes(k));
    pool = uniq([...pool, ...shuffle([...(u ? u.kana : '')].filter((c) => c !== k))]);
  }
  if (pool.length < n) pool = uniq([...pool, ...shuffle(BASE_KANA.filter((c) => c !== k))]);
  return pool.slice(0, n);
}
function wordPool(w, n) {
  let pool = shuffle(introducedWords().filter((x) => x.id !== w.id && x.cz !== w.cz));
  if (pool.length < n) pool = uniq([...pool, ...shuffle(WORDS.filter((x) => x.u <= w.u && x.id !== w.id))]);
  return pool.slice(0, n);
}
function choice(prompt, options, correctVal, onPick, optCls = '') {
  const opts = shuffle(options);
  lessonShell(`
    <div class="prompt">${prompt}</div>
    <div class="opts ${optCls}">${opts.map((o, i) => `<button class="opt" data-i="${i}">${o.html}</button>`).join('')}</div>
  `, `<button class="btn ghost small" data-hint>${ic('lightbulb')} Nápověda</button>`);
  $$('.opt').forEach((b) => b.onclick = () => {
    const o = opts[+b.dataset.i];
    const ok = o.val === correctVal;
    b.classList.add(ok ? 'right' : 'wrong');
    if (!ok) $$('.opt').forEach((x) => { if (opts[+x.dataset.i].val === correctVal) x.classList.add('right'); });
    onPick(ok, o.val);
  });
}
function hintBtn(html) {
  const h = $('[data-hint]');
  if (!h) return;
  const cost = hintCost();
  const freeOne = !cost && !S.settings.master && hintLevel() > 4;
  h.innerHTML = `${ic('lightbulb')} Nápověda${cost ? ` · ${ic('coins')} ${cost}` : freeOne ? ' (1× zdarma)' : ''}`;
  h.onclick = () => {
    const c = hintCost();
    if (c) {
      if (S.coins >= c) { spend(c); logEvent({ type: 'hint_buy', cost: c, lesson: L.id }); toast(`Nápověda za ${c} mincí`); } else toast('Tahle nápověda je zdarma.');
    } else if (freeOne) L.freeHint = true;
    L.hint = true; save();
    h.outerHTML = `<div class="hint">${html}</div>`;
  };
}

// --- jednotlivá cvičení ---
const EX = {
  tip(ex) {
    const t = TIPS[ex.tip];
    lessonShell(`<div class="card tipcard"><div class="tag">${ic('scroll-text')} Svitek moudrosti</div><h2>${esc(t.t)}</h2><p class="pre">${esc(t.x)}</p></div>`,
      `<button class="btn primary wide" data-n>Rozumím!</button>`);
    S.tips[ex.tip] = today(); save();
    logEvent({ type: 'tip', tip: ex.tip, lesson: L.id });
    $('[data-n]').onclick = next;
  },
  intro(ex) {
    const [t, key] = splitId(ex.id);
    introduce(ex.id); save();
    let body = '';
    if (t === 'k') {
      const k = KANA[key];
      body = `<div class="card intro"><div class="tag">${ic('sparkles')} Nový znak</div>
        <div class="bigk">${key}</div><div class="rom">${k.r}</div>${speakBtn(key, true)}
        <div class="mnemo">${ic('lightbulb')} ${esc(k.m)}</div></div>`;
      setTimeout(() => speak(key), 300);
    } else if (t === 'w') {
      const w = WORD_BY_ID[key];
      body = `<div class="card intro"><div class="tag">${ic('sparkles')} Nové slovo</div>
        <div class="emoji">${wi(w)}</div><div class="wordbig">${jp(w.jp, { force: true })}</div>
        <div class="cz">${esc(w.cz)}</div>${speakBtn(w.jp, true)}
        <div class="small muted">${[...w.jp].map((c) => `${c} = ${KANA[c].r}`).join(' · ')}</div></div>`;
      setTimeout(() => speak(w.jp), 300);
    } else {
      const s = SENT_BY_ID[key];
      body = `<div class="card intro"><div class="tag">${ic('sparkles')} Nová věta</div>
        <div class="sentbig">${s.p.map((p) => `<span class="sp">${jpPart(p, { force: true })}<small>${esc(PARTICLES[p] ? PARTICLES[p].cz : WORD_BY_JP[p].cz)}</small></span>`).join('')}</div>
        <div class="cz">${esc(s.cz)}</div>${speakBtn(s.p.join(''), true)}</div>`;
      setTimeout(() => speak(s.p.join('')), 300);
    }
    lessonShell(body, `<button class="btn primary wide" data-n>Mám to!</button>`);
    $('[data-n]').onclick = next;
  },
  k2r(ex) {
    const k = splitId(ex.id)[1];
    const opts = [k, ...kanaPool(k, 3)].map((c) => ({ html: `<span class="romopt">${KANA[c].r}</span>`, val: c }));
    choice(`<p class="q">Jak se čte tenhle znak?</p><div class="bigk">${k}</div>`, opts, k,
      (ok, v) => answer(ex, ok, { given: v, expected: k, explain: kanaExplain(k), sayText: k }));
    hintBtn(`${ic('lightbulb')} ${esc(KANA[k].m)}`);
  },
  r2k(ex) {
    const k = splitId(ex.id)[1];
    const opts = [k, ...kanaPool(k, 3)].map((c) => ({ html: `<span class="kopt">${c}</span>`, val: c }));
    choice(`<p class="q">Který znak je „<b>${KANA[k].r}</b>“?</p>${speakBtn(k)}`, opts, k,
      (ok, v) => answer(ex, ok, { given: v, expected: k, explain: kanaExplain(k), sayText: k }), 'grid2');
    hintBtn(`${ic('lightbulb')} ${esc(KANA[k].m)}`);
  },
  listen(ex) {
    const k = splitId(ex.id)[1];
    const opts = [k, ...kanaPool(k, 3)].map((c) => ({ html: `<span class="kopt">${c}</span>`, val: c }));
    choice(`<p class="q">Poslechni si a vyber znak</p>${speakBtn(k, true)}`, opts, k,
      (ok, v) => answer(ex, ok, { given: v, expected: k, explain: kanaExplain(k), sayText: k }), 'grid2');
    hintBtn(`Čte se „${KANA[k].r}“`);
    setTimeout(() => speak(k), 300);
  },
  w_meaning(ex) {
    const w = WORD_BY_ID[splitId(ex.id)[1]];
    const opts = [w, ...wordPool(w, 3)].map((x) => ({ html: `${wi(x)} ${esc(x.cz)}`, val: x.id }));
    choice(`<p class="q">Co znamená tohle slovo?</p><div class="wordbig">${jp(w.jp)}</div>${speakBtn(w.jp)}`, opts, w.id,
      (ok, v) => answer(ex, ok, { given: v, expected: w.id, explain: wordExplain(w), sayText: w.jp }));
    hintBtn(`Čte se „${romaji(w.jp, w)}“`);
  },
  w_cz2jp(ex) {
    const w = WORD_BY_ID[splitId(ex.id)[1]];
    const opts = [w, ...wordPool(w, 3)].map((x) => ({ html: jp(x.jp), val: x.id }));
    choice(`<p class="q">Jak se japonsky řekne…</p><div class="czbig">${wi(w)} ${esc(w.cz)}</div>`, opts, w.id,
      (ok, v) => answer(ex, ok, { given: v, expected: w.id, explain: wordExplain(w), sayText: w.jp }));
    hintBtn(`Čte se „${romaji(w.jp, w)}“`);
  },
  w_listen(ex) {
    const w = WORD_BY_ID[splitId(ex.id)[1]];
    const opts = [w, ...wordPool(w, 3)].map((x) => ({ html: jp(x.jp), val: x.id }));
    choice(`<p class="q">Poslechni si a vyber slovo</p>${speakBtn(w.jp, true)}`, opts, w.id,
      (ok, v) => answer(ex, ok, { given: v, expected: w.id, explain: wordExplain(w), sayText: w.jp }));
    hintBtn(`Znamená to: ${wi(w)} ${esc(w.cz)}`);
    setTimeout(() => speak(w.jp), 300);
  },
  w_build(ex) {
    const w = WORD_BY_ID[splitId(ex.id)[1]];
    const chars = [...w.jp];
    const extra = kanaPool(chars[0], 6).filter((c) => !chars.includes(c)).slice(0, Math.min(3, 6 - chars.length));
    build(ex, `<p class="q">Slož slovo</p><div class="czbig">${wi(w)} ${esc(w.cz)}</div>`,
      [...chars, ...extra].map((c) => ({ val: c, html: jp(c) })), chars, '',
      { explain: wordExplain(w), sayText: w.jp });
    hintBtn(`Čte se „${romaji(w.jp, w)}“`);
  },
  s_build(ex) {
    const s = SENT_BY_ID[splitId(ex.id)[1]];
    const extraP = shuffle(Object.keys(PARTICLES).filter((p) => !s.p.includes(p))).slice(0, 1);
    const extraW = shuffle(introducedWords().filter((w) => !s.p.includes(w.jp) && w.u <= s.u)).slice(0, 1).map((w) => w.jp);
    build(ex, `<p class="q">Slož japonskou větu</p><div class="czbig">${esc(s.cz)}</div>`,
      [...s.p, ...extraP, ...extraW].map((p) => ({ val: p, html: jpPart(p) })), s.p, ' ',
      { explain: sentExplain(s), sayText: s.p.join('') });
    hintBtn(`Začíná slovem ${jpPart(s.p[0], { force: true })}. Sloveso / „mám rád“ je na konci.`);
  },
  s_meaning(ex) {
    const s = SENT_BY_ID[splitId(ex.id)[1]];
    let others = shuffle(introducedSentences().filter((x) => x.id !== s.id && x.cz !== s.cz));
    if (others.length < 2) others = uniq([...others, ...shuffle(SENTENCES.filter((x) => x.id !== s.id && x.u <= s.u + 1))]);
    const opts = [s, ...others.slice(0, 2)].map((x) => ({ html: esc(x.cz), val: x.id }));
    choice(`<p class="q">Co znamená tahle věta?</p><div class="sentq">${jpSentence(s)}</div>${speakBtn(s.p.join(''))}`, opts, s.id,
      (ok, v) => answer(ex, ok, { given: v, expected: s.id, explain: sentExplain(s), sayText: s.p.join('') }));
    hintBtn(s.p.map((p) => `${p} = ${esc(PARTICLES[p] ? PARTICLES[p].cz : WORD_BY_JP[p].cz)}`).join('<br>'));
  },
  match(ex) {
    const known = introducedKana();
    const sel = shuffle(uniq([...L.newIds.filter((x) => x.startsWith('k:')).map((x) => x.slice(2)), ...shuffle(known)])).slice(0, 4);
    if (sel.length < 3) { next(); return; }
    ex.ids = sel.map((k) => 'k:' + k);
    ex.perItem = {};
    const left = shuffle(sel), right = shuffle(sel);
    lessonShell(`<p class="q">Spoj dvojice</p>
      <div class="match"><div class="col">${left.map((k) => `<button class="mt" data-side="l" data-k="${k}"><span class="kopt">${k}</span></button>`).join('')}</div>
      <div class="col">${right.map((k) => `<button class="mt" data-side="r" data-k="${k}"><span class="romopt">${KANA[k].r}</span></button>`).join('')}</div></div>`);
    let selL = null, selR = null, done = 0, errs = 0;
    const tryPair = () => {
      if (!selL || !selR) return;
      const a = selL.dataset.k, b = selR.dataset.k;
      if (a === b) {
        selL.classList.add('matched'); selR.classList.add('matched');
        selL.disabled = selR.disabled = true; done++;
        speak(a);
      } else {
        errs++; ex.perItem['k:' + a] = 1; ex.perItem['k:' + b] = 1;
        [selL, selR].forEach((x) => { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake', 'sel'), 400); });
      }
      selL.classList.remove('sel'); selR.classList.remove('sel');
      selL = selR = null;
      if (done === sel.length) setTimeout(() => answer(ex, errs <= 1, { explain: errs ? `Chyb: ${errs}. Nevadí!` : 'Bez chyby!' }), 350);
    };
    $$('.mt').forEach((b) => b.onclick = () => {
      if (b.dataset.side === 'l') { if (selL) selL.classList.remove('sel'); selL = b; } else { if (selR) selR.classList.remove('sel'); selR = b; }
      b.classList.add('sel');
      tryPair();
    });
  },
  twins_intro(ex) {
    const card = (id) => {
      const [t, key] = splitId(id);
      if (t === 'k') return `<div class="twin"><div class="bigk">${key}</div><div class="rom">${KANA[key].r}</div>${speakBtn(key)}<p class="small">${esc(KANA[key].m)}</p></div>`;
      const w = WORD_BY_ID[key];
      return `<div class="twin"><div class="emoji">${wi(w)}</div><div class="wordbig">${jp(w.jp, { force: true })}</div><div class="cz">${esc(w.cz)}</div>${speakBtn(w.jp)}</div>`;
    };
    const tip = twinTip(ex.pair[0], ex.pair[1]);
    lessonShell(`<div class="tag center">${ic('copy')} Dvojčata – tihle dva se ti pletou</div>
      <div class="twins">${card(ex.pair[0])}${card(ex.pair[1])}</div>
      ${tip ? `<div class="mnemo">${ic('search')} ${esc(tip)}</div>` : '<p class="small muted center">Podívej se pořádně, v čem se liší. Pak tě vyzkouším.</p>'}`,
      `<button class="btn primary wide" data-n>Jdeme na to!</button>`);
    $('[data-n]').onclick = next;
  },
  twins_q(ex) {
    const [t, key] = splitId(ex.id);
    const other = ex.pair.find((x) => x !== ex.id);
    const okey = splitId(other)[1];
    if (t === 'k') {
      const mode = pick(canSpeak() ? ['k2r', 'r2k', 'listen'] : ['k2r', 'r2k']);
      const done = (ok, v) => answer(ex, ok, { given: v, expected: key, explain: kanaExplain(key), sayText: key });
      if (mode === 'k2r') choice(`<p class="q">Který je to?</p><div class="bigk">${key}</div>`, [key, okey].map((c) => ({ html: `<span class="romopt">${KANA[c].r}</span>`, val: c })), key, done, 'grid2');
      else {
        choice(mode === 'listen' ? `<p class="q">Poslechni si – který to je?</p>${speakBtn(key, true)}` : `<p class="q">Který znak je „<b>${KANA[key].r}</b>“?</p>`,
          [key, okey].map((c) => ({ html: `<span class="kopt">${c}</span>`, val: c })), key, done, 'grid2');
        if (mode === 'listen') setTimeout(() => speak(key), 300);
      }
      hintBtn(esc(twinTip(ex.id, other) || KANA[key].m));
    } else {
      const w = WORD_BY_ID[key], o = WORD_BY_ID[okey];
      const done = (ok, v) => answer(ex, ok, { given: v, expected: w.id, explain: wordExplain(w), sayText: w.jp });
      if (canSpeak() && Math.random() < 0.5) {
        choice(`<p class="q">Poslechni si – které slovo to je?</p>${speakBtn(w.jp, true)}`, [w, o].map((x) => ({ html: jp(x.jp), val: x.id })), w.id, done);
        setTimeout(() => speak(w.jp), 300);
      } else choice(`<p class="q">Co znamená tohle slovo?</p><div class="wordbig">${jp(w.jp)}</div>`, [w, o].map((x) => ({ html: `${wi(x)} ${esc(x.cz)}`, val: x.id })), w.id, done);
      hintBtn(`Čte se „${romaji(w.jp, w)}“`);
    }
  },
  trace(ex) {
    const k = splitId(ex.id)[1];
    lessonShell(`<p class="q">Obtáhni znak <b>${k}</b> (${KANA[k].r})</p>
      <div class="padwrap"><canvas class="guide"></canvas><canvas class="ink"></canvas></div>
      <p class="small muted center">Čísla = pořadí tahů, šipky = směr. Kresli prstem přes šedý znak.</p>`,
      `<div class="row"><button class="btn ghost" data-demo>${ic('play')} Ukaž</button><button class="btn ghost" data-clear>Smazat</button><button class="btn primary" data-done>Hotovo</button></div>`);
    const pad = makePad($('.padwrap'), k);
    $('[data-demo]').onclick = () => { pad.clear(); pad.demo(); };
    if (!pad.hasOrder) $('[data-demo]').remove(); else setTimeout(pad.demo, 350);
    let tries = 0;
    $('[data-clear]').onclick = () => pad.clear();
    $('[data-done]').onclick = () => {
      if (!pad.strokes.length) return toast('Nejdřív něco nakresli.');
      const sc = traceScore(pad.strokes, k);
      tries++;
      S.stats.traces++;
      logEvent({ type: 'trace', kana: k, score: sc.score, pass: sc.pass ? 1 : 0, lesson: L.id });
      if (sc.pass || tries >= 3) answer(ex, sc.pass, { explain: `${sc.pass ? `Shoda ${sc.score} %.` : traceHint(sc, k)} ${kanaExplain(k)}` });
      else { toast(`${traceHint(sc, k)} Zkus to ještě jednou.`); pad.clear(); }
    };
  },
};

function build(ex, prompt, tiles, answerVals, joiner, info) {
  const bank = shuffle(tiles.map((t, i) => ({ ...t, key: i })));
  const chosen = [];
  lessonShell(`<div class="prompt">${prompt}</div>
    <div class="answer" id="ans"></div>
    <div class="bank" id="bank"></div>`,
    `<div class="row"><button class="btn ghost small" data-hint>${ic('lightbulb')} Nápověda</button><button class="btn primary" data-check>Zkontrolovat</button></div>`);
  const draw = () => {
    $('#ans').innerHTML = chosen.length ? chosen.map((t) => `<button class="tile" data-key="${t.key}">${t.html}</button>`).join('') : '<span class="muted small">Klepej na kartičky dole</span>';
    $('#bank').innerHTML = bank.map((t) => `<button class="tile ${chosen.includes(t) ? 'used' : ''}" data-key="${t.key}" ${chosen.includes(t) ? 'disabled' : ''}>${t.html}</button>`).join('');
    $$('#ans .tile').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const t = chosen.find((x) => x.key === +b.dataset.key); chosen.splice(chosen.indexOf(t), 1); draw(); });
    $$('#bank .tile').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const t = bank.find((x) => x.key === +b.dataset.key); if (!chosen.includes(t)) { chosen.push(t); draw(); } });
  };
  draw();
  $('[data-check]').onclick = () => {
    if (!chosen.length) return toast('Nejdřív slož odpověď.');
    const given = chosen.map((t) => t.val);
    const ok = given.join('|') === answerVals.join('|');
    $('#ans').classList.add(ok ? 'right' : 'wrong');
    answer(ex, ok, { given: given.join(joiner), expected: answerVals.join(joiner), ...info });
  };
}

function logLesson(completed) {
  const ms = now() - L.start;
  S.stats.ms += ms;
  logEvent({
    type: 'lesson', lesson: L.id, mode: L.mode, unit: L.unit, start: new Date(L.start).toISOString(), ms,
    total: L.total, correct: L.correct, wrong: L.wrong, newItems: L.newIds.join(' '), completed: completed ? 1 : 0,
    quitAt: completed ? '' : `${L.i}/${L.q.length}`, accuracy: Math.round((L.correct / Math.max(1, L.correct + L.wrong)) * 100),
    mistakes: Object.entries(L.mistakesById).map(([id, n]) => `${id}×${n}`).join(' '),
  });
}

function awardCard(id) {
  if (!id || S.cards[id]) return null;
  S.cards[id] = today();
  logEvent({ type: 'card', card: id });
  return CARD_BY_ID[id];
}

// ---------- odznaky a denní truhla ----------
function badgeValue(b) {
  const strong = (pre) => Object.entries(S.items).filter(([id, x]) => id.startsWith(pre) && x.s >= 3).length;
  switch (b.t) {
    case 'lessons': return S.stats.lessons;
    case 'streak': return Math.max(streak(), S.stats.bestStreak || 0);
    case 'correct': return S.stats.correct;
    case 'perfect': return S.stats.perfect;
    case 'traces': return S.stats.traces;
    case 'kana': return strong('k:');
    case 'words': return strong('w:');
    case 'stories': return Object.keys(S.stories).length;
    case 'belts': return Object.keys(S.exams).length;
    case 'stars3': return Object.values(S.exams).filter((x) => x.stars >= 3).length;
    case 'seals': return Object.keys(S.sealed).length;
    case 'workshop': return S.workshop.length;
    case 'days': return S.days.length;
    default: return 0;
  }
}
// zkontroluje všechny odznaky, nové připíše a vrátí je (s mincemi)
function checkBadges() {
  S.stats.bestStreak = Math.max(S.stats.bestStreak || 0, streak());
  const got = [];
  for (const b of BADGES) {
    if (S.badges[b.id] || badgeValue(b) < b.n) continue;
    S.badges[b.id] = today();
    earn(b.coins);
    logEvent({ type: 'badge', badge: b.id, coins: b.coins });
    got.push(b);
  }
  return got;
}
function badgesHtml(list) {
  return list.map((b) => `<div class="card center badgenote">${ic(b.ic)} <b>Nový odznak: ${esc(b.cz)}</b> – ${esc(b.how)} <b>+${b.coins}</b> ${ic('coins')}</div>`).join('');
}
// první dokončená lekce dne otevře truhlu s náhodnou odměnou (nikdy se nic nebere)
function openChest() {
  if (S.chest === today()) return 0;
  S.chest = today();
  const r = Math.random();
  const n = r < 0.6 ? 10 + Math.floor(Math.random() * 11) : r < 0.92 ? 25 + Math.floor(Math.random() * 11) : 60;
  return earn(n);
}

function finishLesson() {
  const graded = L.correct + L.wrong;
  const perfect = L.wrong === 0 && graded >= 4;
  const master = !!S.settings.master;
  const coins = earn((L.correct * 2 + 10 + (perfect ? 10 : 0)) * (master ? 1.5 : 1));
  const xp = L.correct * 3 + 10;
  S.xp += xp;
  S.stats.lessons++;
  if (perfect) S.stats.perfect++;
  if (!S.days.includes(today())) S.days.push(today());
  const newCards = [];
  let bossResult = null;
  if (L.mode === 'unit') {
    const u = UNITS[L.unit - 1];
    if (checkUnitDone(u)) { const c = awardCard(u.card); if (c) newCards.push(c); logEvent({ type: 'unit_done', unit: u.n }); }
  }
  // pečeť mistra – zkontrolovat všechny lekce (opakování mohlo dotáhnout i starší)
  const sealedNow = UNITS.filter((u) => checkSeal(u));
  const sealBonus = sealedNow.length ? earn(40 * sealedNow.length) : 0;
  // dvojčata: dvojice bez chyby se zmenší, až zmizí
  if (L.mode === 'twins') {
    for (const [k, n] of Object.entries(S.conf)) {
      const ids = k.split('|');
      if (n >= 2 && ids.every((id) => L.q.some((x) => x.id === id))) S.conf[k] = ids.some((id) => L.mistakesById[id]) ? n : Math.max(0, n - 2);
    }
  }
  let examResult = null;
  if (L.mode === 'exam') {
    const b = beltById(L.belt);
    const acc = L.correct / Math.max(1, graded);
    const stars = acc >= 0.9 ? 3 : acc >= 0.75 ? 2 : 1;
    const prev = S.exams[b.id] ? S.exams[b.id].stars : 0;
    const first = !prev;
    const bonus = stars > prev ? earn((stars - prev) * 30) : 0;
    if (stars > prev) S.exams[b.id] = { stars, d: today() };
    if (first) { const c = awardCard(b.card); if (c) newCards.push(c); }
    logEvent({ type: 'exam', belt: b.id, stars, acc: Math.round(acc * 100) });
    examResult = { b, stars, prev, first, bonus };
  }
  if (L.mode === 'boss') {
    bossResult = L.correct / Math.max(1, graded);
    if (bossResult >= 0.8) { S.bossDone = true; const c = awardCard(WORLD.boss); if (c) newCards.push(c); }
  }
  const st = streak();
  const milestones = [['bento', st >= 3], ['chouchin', st >= 7], ['ninja', S.stats.lessons >= 10], ['kendo', S.stats.correct >= 300], ['tsuki', S.stats.perfect >= 5], ['fuji', S.days.length >= 14]];
  for (const [id, cond] of milestones) if (cond) { const c = awardCard(id); if (c) newCards.push(c); }
  const chest = openChest();
  const weekBonus = claimWeek();
  const thenExam = L.mode === 'examwarm' ? beltById(L.belt) : null;
  const newBadges = checkBadges();
  logLesson(true);
  const learned = L.newIds.map((id) => itemLabel(id));
  const lessonId = L.id;
  const acc = Math.round((L.correct / Math.max(1, graded)) * 100);
  save();
  sync();
  L = null;
  if (newCards.length || perfect || sealedNow.length || newBadges.length || chest || weekBonus || (examResult && examResult.stars > examResult.prev)) confetti();
  root.innerHTML = `
  <div class="result">
    ${kiko()}
    <h1>${examResult ? (examResult.first ? `${esc(examResult.b.cz)} je tvůj!` : 'Zkouška hotová!') : bossResult !== null ? (bossResult >= 0.8 ? ic('crown') + ' Brána draka otevřena!' : 'Skoro! Drak počká.') : perfect ? 'Bez jediné chyby! ' + ic('star') : 'Lekce hotová! ' + ic('party-popper')}</h1>
    ${examResult ? `<div class="card center examres">${beltSvg(examResult.b, 90)}<div>${starsHtml(examResult.stars)}</div>
      <p class="small">${examResult.stars === 3 ? 'Plný počet hvězd! Mistrovský výkon.' : examResult.stars > examResult.prev ? 'Další hvězdu můžeš získat opakováním zkoušky – kdykoli.' : `Tvůj rekord zůstává: ${examResult.prev} ${examResult.prev === 1 ? 'hvězda' : 'hvězdy'}. Zkus to jindy znovu!`}</p>
      ${examResult.bonus ? `<p><b>+${examResult.bonus}</b> ${ic('coins')} za hvězdy</p>` : ''}
      ${examResult.first && examResult.b.story ? `<p class="small">${ic('book-open')} Na cestě se ti odemkl nový příběh!</p>` : ''}</div>` : ''}
    ${chest ? `<div class="card center chestnote">${ic('gift')} <b>Denní truhla:</b> první lekce dneška! <b>+${chest}</b> ${ic('coins')}${chest >= 60 ? ' – vzácná zlatá truhla!' : ''}</div>` : ''}
    ${weekBonus ? `<div class="card center chestnote">${ic('stamp')} <b>Týdenní bonus:</b> ${WEEK_GOAL} dny tréninku tento týden! <b>+${weekBonus}</b> ${ic('coins')}</div>` : ''}
    ${badgesHtml(newBadges)}
    ${sealedNow.map((u) => `<div class="card center sealnote">${ic('stamp')} <b>Pečeť mistra:</b> lekce ${u.n}. ${esc(u.title)} – všechno ti drží i po dnech! <b>+40</b> ${ic('coins')}</div>`).join('')}
    <div class="resstats">
      <div><b>${acc} %</b><span>správně</span></div>
      <div><b>+${coins}</b><span>${ic('coins')} mincí${master ? ' (Mistr ×1,5)' : ''}</span></div>
      <div><b>+${xp}</b><span>XP</span></div>
    </div>
    ${learned.length ? `<div class="card"><p class="small muted">Nově umíš:</p><div class="learned">${learned.map((l) => `<span>${l.jp} <i>${esc(l.cz || l.r)}</i></span>`).join('')}</div></div>` : ''}
    ${newCards.map((c) => `<div class="newcard"><div class="tag">${ic('layers')} Nová karta!</div><div class="ck">${c.k}</div><div>${c.j} · ${esc(c.cz)}</div></div>`).join('')}
    <div class="card mood">
      <p>Jak tě to bavilo?</p>
      <div class="moods"><button data-mood="3" aria-label="Bavilo mě to">${ic('laugh')}</button><button data-mood="2" aria-label="Dobré">${ic('smile')}</button><button data-mood="1" aria-label="Nic moc">${ic('frown')}</button></div>
      <textarea id="fbtext" rows="2" placeholder="Chceš něco vzkázat? (nepovinné)"></textarea>
    </div>
    ${thenExam ? `<button class="btn primary wide" data-then-exam>${beltSvg(thenExam, 26)} Rozehřátý! Teď na zkoušku</button>` : ''}
    <button class="btn ${thenExam ? '' : 'primary'} wide" data-home>Zpět na cestu</button>
  </div>`;
  let mood = 0;
  $$('[data-mood]').forEach((b) => b.onclick = () => { mood = +b.dataset.mood; $$('[data-mood]').forEach((x) => x.classList.toggle('on', x === b)); });
  const sendFb = () => {
    const t = $('#fbtext').value.trim();
    if (mood || t) { logEvent({ type: 'feedback', lesson: lessonId, mood, text: t }); save(); sync(true); }
  };
  $('[data-home]').onclick = () => { sendFb(); go('map'); };
  if (thenExam) $('[data-then-exam]').onclick = () => { sendFb(); startLesson('exam', null, thenExam); };
}

// =====================================================================
//  KRESLENÍ – obtahování a rozpoznávání
// =====================================================================
const JFONT = '"Zen Maru Gothic", "Noto Sans JP", sans-serif';
function drawGlyph(ctx, ch, size, color, extraStroke = 0) {
  ctx.save();
  ctx.font = `500 ${Math.round(size * 0.78)}px ${JFONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.strokeStyle = color;
  if (extraStroke) { ctx.lineWidth = extraStroke; ctx.lineJoin = 'round'; ctx.strokeText(ch, size / 2, size * 0.53); }
  ctx.fillText(ch, size / 2, size * 0.53);
  ctx.restore();
}
function drawStrokes(ctx, strokes, size, width, color = '#000') {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = color;
  for (const st of strokes) {
    ctx.beginPath();
    st.forEach((p, i) => (i ? ctx.lineTo(p[0] * size, p[1] * size) : ctx.moveTo(p[0] * size, p[1] * size)));
    if (st.length === 1) ctx.lineTo(st[0][0] * size + 0.1, st[0][1] * size);
    ctx.stroke();
  }
  ctx.restore();
}
// Štětec: rychlý tah = tenčí čára, pomalý = sytější. Začátek nasazení, konec se vytáhne do špičky.
function brushWidths(st, size) {
  const base = size * 0.075, n = st.length, out = [];
  let w = base * 0.6;
  for (let i = 0; i < n; i++) {
    if (i) {
      const a = st[i - 1], b = st[i];
      const d = Math.hypot((b[0] - a[0]) * size, (b[1] - a[1]) * size);
      const dt = Math.max(4, (b[2] || 0) - (a[2] || 0));
      const v = d / dt; // px za ms
      let target = base * Math.max(0.38, Math.min(1.2, 1.25 - v * 0.45));
      if (b[3]) target *= 0.6 + b[3] * 0.8; // tlak pera (Apple Pencil), u prstu nic
      w += (target - w) * 0.3;
    }
    out.push(w);
  }
  if (st.done && n > 3) { // vytažení do špičky
    const tail = Math.min(6, n - 1);
    for (let j = 0; j < tail; j++) out[n - 1 - j] *= 0.3 + 0.7 * (j / tail);
  }
  return out;
}
function inkPaint(ctx, size, id) {
  const ink = INKS.find((x) => x.id === (id || S.ink)) || INKS[0];
  if (!ink.grad) return ink.c;
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, ink.grad[0]); g.addColorStop(1, ink.grad[1]);
  return g;
}
function drawBrush(ctx, strokes, size, color) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.fillStyle = color;
  for (const st of strokes) {
    const w = brushWidths(st, size);
    if (st.length === 1) { ctx.beginPath(); ctx.arc(st[0][0] * size, st[0][1] * size, w[0] / 2, 0, Math.PI * 2); ctx.fill(); continue; }
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i];
      ctx.beginPath(); ctx.lineWidth = (w[i - 1] + w[i]) / 2;
      ctx.moveTo(a[0] * size, a[1] * size); ctx.lineTo(b[0] * size, b[1] * size); ctx.stroke();
    }
  }
  ctx.restore();
}
// Pořadí tahů (KanjiVG): lomené čáry v souřadnicích 0–1.
function kanaStrokes(ch) {
  const d = typeof KANA_STROKES !== 'undefined' && KANA_STROKES[ch];
  return d ? d.map((st) => st.map(([x, y]) => [x / 109, y / 109])) : null;
}
const GUIDE_W = 0.085; // tloušťka šedého znaku (podíl velikosti plochy)
// Číslo tahu u jeho začátku a šipka ve směru psaní.
function drawOrder(g, ks, size) {
  g.save();
  const placed = [];
  // kus tahu od začátku do délky len (souřadnice 0–1)
  const head = (st, len) => {
    const out = [st[0]]; let acc = 0;
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + d >= len) { const t = (len - acc) / d; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); return out; }
      acc += d; out.push(b);
    }
    return out;
  };
  const lenOf = (st) => st.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - st[i - 1][0], p[1] - st[i - 1][1]) : 0), 0);
  // Šipky: čárkovaná čára od začátku tahu po jeho směru. Hrot se nesmí dotknout jiné šipky ani jiného hrotu –
  // šipku, jejíž hrot naráží, zkracujeme, dokud nejsou všechny volné.
  const near = (p, q, d) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d;
  const lens = ks.map((st) => Math.min(0.24, lenOf(st) * 0.6));
  const segs = ks.map((st, i) => head(st, lens[i]));
  const badgeAt = ks.map((st) => { // přibližná poloha kolečka s číslem
    const a = st[0], b = st[Math.min(st.length - 1, 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0] - (b[0] - a[0]) / l * 0.04, a[1] - (b[1] - a[1]) / l * 0.04];
  });
  for (let round = 0; round < 10; round++) {
    let moved = false;
    segs.forEach((sg, i) => {
      const tp = sg[sg.length - 1];
      const bad = segs.some((o, j) => j !== i && (near(o[o.length - 1], tp, 0.08) || near(badgeAt[j], tp, 0.06) || o.some((q) => near(q, tp, 0.045))));
      if (bad && lens[i] > 0.06) { lens[i] *= 0.8; segs[i] = head(ks[i], lens[i]); moved = true; }
    });
    if (!moved) break;
  }
  ks.forEach((st, i) => {
    const a = st[0], b = st[Math.min(st.length - 1, 3)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const seg = segs[i], tip = seg[seg.length - 1];
    const prev = seg[Math.max(0, seg.length - 2)];
    let ax = tip[0] - prev[0], ay = tip[1] - prev[1];
    const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
    const hs = size * 0.032; // velikost hrotu
    g.strokeStyle = g.fillStyle = 'rgba(217,65,43,.9)';
    g.lineWidth = Math.max(1.5, size * 0.007); g.lineCap = 'round';
    g.setLineDash([size * 0.022, size * 0.016]);
    g.beginPath();
    seg.forEach((p, j) => (j ? g.lineTo(p[0] * size - (j === seg.length - 1 ? ax * hs * 0.6 : 0), p[1] * size - (j === seg.length - 1 ? ay * hs * 0.6 : 0)) : g.moveTo(p[0] * size, p[1] * size)));
    g.stroke(); g.setLineDash([]);
    const x = tip[0] * size, y = tip[1] * size;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - ax * hs - ay * hs * 0.5, y - ay * hs + ax * hs * 0.5);
    g.lineTo(x - ax * hs + ay * hs * 0.5, y - ay * hs - ax * hs * 0.5);
    g.closePath(); g.fill();
    // malé kolečko s číslem těsně před začátkem tahu
    const r = size * 0.028;
    let cx = (a[0] - dx * 0.04) * size, cy = (a[1] - dy * 0.04) * size;
    for (let t = 0; t < 12 && placed.some(([px, py]) => Math.hypot(px - cx, py - cy) < r * 2.1); t++) {
      const [px, py] = placed.find(([qx, qy]) => Math.hypot(qx - cx, qy - cy) < r * 2.1);
      let ux = cx - px, uy = cy - py; const ul = Math.hypot(ux, uy) || 1;
      if (ul < 0.5) { ux = -dy; uy = dx; } else { ux /= ul; uy /= ul; }
      cx += ux * r * 0.8; cy += uy * r * 0.8;
    }
    cx = Math.min(size - r - 2, Math.max(r + 2, cx)); cy = Math.min(size - r - 2, Math.max(r + 2, cy));
    placed.push([cx, cy]);
    g.fillStyle = '#D9412B'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(r * 1.4)}px Nunito, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), cx, cy + r * 0.08);
  });
  g.restore();
}
function makePad(wrap, guideChar) {
  const guide = $('.guide', wrap), ink = $('.ink', wrap);
  const dpr = window.devicePixelRatio || 1;
  const size = wrap.clientWidth;
  for (const c of [guide, ink]) { c.width = size * dpr; c.height = size * dpr; c.style.width = c.style.height = size + 'px'; }
  const g = guide.getContext('2d'), k = ink.getContext('2d');
  g.scale(dpr, dpr); k.scale(dpr, dpr);
  const ks = guideChar && kanaStrokes(guideChar);
  let anim = 0;
  // done = kolik tahů je už „napsaných“ (desetinné číslo při animaci); null = bez animace
  const drawGuide = (done = null) => {
    g.clearRect(0, 0, size, size);
    g.strokeStyle = 'rgba(0,0,0,.08)'; g.setLineDash([6, 6]); g.lineWidth = 1;
    g.beginPath(); g.moveTo(size / 2, 0); g.lineTo(size / 2, size); g.moveTo(0, size / 2); g.lineTo(size, size / 2); g.stroke();
    g.setLineDash([]);
    if (!guideChar) return;
    if (!ks) { drawGlyph(g, guideChar, size, 'rgba(46,74,125,.18)'); return; }
    drawStrokes(g, ks, size, size * GUIDE_W, 'rgba(46,74,125,.18)');
    if (done == null) { drawOrder(g, ks, size); return; }
    const full = Math.floor(done), part = done - full;
    const shown = ks.slice(0, full);
    if (full < ks.length && part > 0) shown.push(ks[full].slice(0, Math.max(1, Math.ceil(ks[full].length * part))));
    drawStrokes(g, shown, size, size * GUIDE_W, 'rgba(217,65,43,.85)');
    const tip = shown.length && shown[shown.length - 1].slice(-1)[0];
    if (tip && done < ks.length) { g.fillStyle = '#2A2320'; g.beginPath(); g.arc(tip[0] * size, tip[1] * size, size * 0.022, 0, Math.PI * 2); g.fill(); }
  };
  const stopDemo = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; drawGuide(); } };
  // Animace: tahy se postupně „napíšou“ červeně ve správném pořadí a směru.
  const demo = () => {
    if (!ks) return;
    stopDemo();
    const per = 650, gap = 220, t0 = performance.now();
    const step = (now) => {
      const t = now - t0, i = Math.floor(t / (per + gap));
      if (i >= ks.length) { anim = 0; drawGuide(ks.length); setTimeout(() => { if (!anim) drawGuide(); }, 500); return; }
      drawGuide(i + Math.min(1, (t - i * (per + gap)) / per));
      anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  if (ks) drawGuide(); else {
    document.fonts.load(`80px "Zen Maru Gothic"`, guideChar || 'あ').then(() => drawGuide(), () => drawGuide());
    drawGuide();
  }
  const pad = { strokes: [], demo, hasOrder: !!ks, clear() { pad.strokes = []; k.clearRect(0, 0, size, size); } };
  let cur = null;
  const pos = (e) => {
    const r = ink.getBoundingClientRect();
    const p = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.timeStamp || performance.now()];
    if (e.pointerType === 'pen' && e.pressure > 0) p.push(e.pressure);
    return p;
  };
  const redraw = () => { k.clearRect(0, 0, size, size); drawBrush(k, pad.strokes, size, inkPaint(k, size)); };
  ink.onpointerdown = (e) => { stopDemo(); ink.setPointerCapture(e.pointerId); cur = [pos(e)]; pad.strokes.push(cur); redraw(); };
  ink.onpointermove = (e) => {
    if (!cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (evs.length ? evs : [e]).forEach((x) => cur.push(pos(x)));
    redraw();
  };
  ink.onpointerup = ink.onpointercancel = () => { if (cur) { cur.done = true; redraw(); } cur = null; };
  return pad;
}
function maskOf(drawFn, W) {
  const c = document.createElement('canvas'); c.width = c.height = W;
  const ctx = c.getContext('2d'); drawFn(ctx);
  const d = ctx.getImageData(0, 0, W, W).data;
  const m = new Uint8Array(W * W);
  for (let i = 0; i < W * W; i++) m[i] = d[i * 4 + 3] > 60 ? 1 : 0;
  return m;
}
// Počet tahů hiragany. Kde se běžně píše víc variant (き, さ, そ, り…), povolíme obě.
const STROKES_BASE = {
  'あ': 3, 'い': 2, 'う': 2, 'え': 2, 'お': 3, 'か': 3, 'き': [3, 4], 'く': 1, 'け': 3, 'こ': 2,
  'さ': [2, 3], 'し': 1, 'す': 2, 'せ': 3, 'そ': [1, 2], 'た': 4, 'ち': 2, 'つ': 1, 'て': 1, 'と': 2,
  'な': 4, 'に': 3, 'ぬ': 2, 'ね': 2, 'の': 1, 'は': 3, 'ひ': 1, 'ふ': 4, 'へ': 1, 'ほ': 4,
  'ま': 3, 'み': 2, 'む': 3, 'め': 2, 'も': 3, 'や': 3, 'ゆ': 2, 'よ': 2,
  'ら': 2, 'り': [1, 2], 'る': 1, 'れ': 2, 'ろ': 1, 'わ': 2, 'を': 3, 'ん': 1,
};
function strokeCounts(ch) {
  const n = ch.normalize('NFD'), base = n[0];
  const b = [].concat(STROKES_BASE[base] || []);
  if (!b.length) return null;
  const extra = n.includes('゙') ? [1, 2] : n.includes('゚') ? [1] : [0]; // ゛ smí být i jedním tahem
  const out = new Set();
  b.forEach((x) => extra.forEach((y) => out.add(x + y)));
  return [...out].sort((a, c) => a - c);
}
function traceScore(strokes, ch) {
  const W = 100;
  const ks = kanaStrokes(ch);
  const glyph = maskOf((c) => (ks ? drawStrokes(c, ks, W, W * GUIDE_W) : drawGlyph(c, ch, W, '#000')), W);
  const glyphFat = maskOf((c) => (ks ? drawStrokes(c, ks, W, W * (GUIDE_W + 0.05)) : drawGlyph(c, ch, W, '#000', W * 0.05)), W);
  const userFat = maskOf((c) => drawStrokes(c, strokes, W, W * 0.1), W);
  const userThin = maskOf((c) => drawStrokes(c, strokes, W, W * 0.04), W);
  let g = 0, gc = 0, u = 0, uc = 0;
  for (let i = 0; i < W * W; i++) {
    if (glyph[i]) { g++; if (userFat[i]) gc++; }
    if (userThin[i]) { u++; if (glyphFat[i]) uc++; }
  }
  const coverage = g ? gc / g : 0, precision = u ? uc / u : 0;
  // Čmárání: kdo pokreslí velkou plochu, trefí i šedý znak. Proto porovnáme, kolik „inkoustu“ je
  // proti znaku navíc – délku čar (máme-li tahy z KanjiVG), jinak zabranou plochu.
  let over;
  if (ks) {
    const len = (ss) => ss.reduce((s, st) => s + st.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - st[i - 1][0], p[1] - st[i - 1][1]) : 0), 0), 0);
    // body prstu řídneme (min. 1,5 % plochy od sebe), aby drobné chvění nepočítalo jako čára navíc
    const thin = (ss) => ss.map((st) => st.filter((p, i) => { if (!i) { thin.l = p; return true; } if (Math.hypot(p[0] - thin.l[0], p[1] - thin.l[1]) < 0.015) return false; thin.l = p; return true; }));
    over = len(thin(strokes)) / (len(ks) || 1);
  } else {
    let uf = 0, gf = 0;
    for (let i = 0; i < W * W; i++) { if (userFat[i]) uf++; if (glyphFat[i]) gf++; }
    over = gf ? (uf / gf) / 0.8 : 1; // pečlivé obtažení dá zhruba 0,8 plochy tlustého znaku
  }
  const tidy = over <= OVER_OK ? 1 : OVER_OK / over;
  const score = Math.round(100 * (0.5 * coverage + 0.5 * precision) * tidy);
  const want = strokeCounts(ch), got = strokes.length;
  const strokesOk = !want || want.includes(got);
  const scribble = over > OVER_MAX;
  return { score, pass: strokesOk && !scribble && coverage >= 0.8 && precision >= 0.8, coverage, precision, over, scribble, strokesOk, want, got };
}
const OVER_OK = 1.3, OVER_MAX = 1.6; // kolikrát delší čára než znak je ještě v pořádku / už je čmárání
// Laskavá zpráva, co zlepšit (žádný trest, jen rada).
function traceHint(sc, ch) {
  if (!sc.strokesOk) {
    const w = sc.want, n = w[w.length - 1];
    const tahy = (x) => (x === 1 ? 'tah' : x < 5 ? 'tahy' : 'tahů');
    const wantTxt = w.length > 1 ? `${w[0]}–${n} tahy` : `${n} ${tahy(n)}`;
    return `${ch} se píše na ${wantTxt}, ty máš ${sc.got}. Každý tah = jedno zvednutí prstu.`;
  }
  if (sc.scribble) return `Shoda ${sc.score} %. Tohle je spíš čmárání – obtáhni jen šedou čáru, klidně a jednou.`;
  if (sc.coverage < 0.8) return `Shoda ${sc.score} %. Kousek znaku chybí – obtáhni celý šedý znak.`;
  if (sc.precision < 0.8) return `Shoda ${sc.score} %. Trochu ujíždíš mimo – jeď pomaleji po šedé čáře.`;
  return `Shoda ${sc.score} %.`;
}
// rozpoznávání volného kreslení (jednoduché porovnání tvarů)
const GRID = 20;
function toGrid(drawFn, W = 120) {
  const c = document.createElement('canvas'); c.width = c.height = W;
  const ctx = c.getContext('2d'); drawFn(ctx);
  const d = ctx.getImageData(0, 0, W, W).data;
  let x0 = W, y0 = W, x1 = -1, y1 = -1;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.max(bw, bh);
  const g = document.createElement('canvas'); g.width = g.height = GRID;
  const gx = g.getContext('2d');
  gx.filter = 'blur(1px)';
  const sc = (GRID - 4) / side;
  gx.drawImage(c, x0, y0, bw, bh, 2 + (side - bw) * sc / 2, 2 + (side - bh) * sc / 2, bw * sc, bh * sc);
  const gd = gx.getImageData(0, 0, GRID, GRID).data;
  const v = new Float32Array(GRID * GRID);
  let mean = 0;
  for (let i = 0; i < v.length; i++) { v[i] = gd[i * 4 + 3] / 255; mean += v[i]; }
  mean /= v.length;
  let n = 0;
  for (let i = 0; i < v.length; i++) { v[i] -= mean; n += v[i] * v[i]; }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}
let TEMPLATES = null;
function templates() {
  if (TEMPLATES) return TEMPLATES;
  TEMPLATES = BASE_KANA.map((k) => ({ k, v: toGrid((c) => drawGlyph(c, k, 120, '#000')) }));
  return TEMPLATES;
}
function recognize(strokes) {
  const v = toGrid((c) => drawStrokes(c, strokes, 120, 120 * 0.06));
  if (!v) return [];
  return templates().map((t) => {
    let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * t.v[i];
    return { k: t.k, s };
  }).sort((a, b) => b.s - a.s).slice(0, 3);
}

// =====================================================================
//  ZNAKY – tabulka, obtahování, kreslení
// =====================================================================
const GOJUON = [
  'あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や ゆ よ', 'らりるれろ', 'わ   を', 'ん    ',
];
const DAKU_ROWS = ['がぎぐげご', 'ざじずぜぞ', 'だ  でど', 'ばびぶべぼ', 'ぱぴぷぺぽ'];
let kanaTab = 'table';
function renderKana() {
  const cell = (k) => {
    if (k === ' ') return '<span class="kc empty"></span>';
    const s = str('k:' + k);
    return `<button class="kc s${Math.max(0, Math.min(3, s))} ${s < 0 ? 'new' : ''}" data-k="${k}"><b>${k}</b><i>${KANA[k].r}</i></button>`;
  };
  let body = '';
  if (kanaTab === 'table') {
    body = `<p class="muted small">Barva ukazuje, jak dobře znak umíš: šedá = ještě ne, zelená = mistr. Klepni na znak.</p>
      <div class="ktable">${GOJUON.map((r) => [...r.padEnd(5, ' ')].map(cell).join('')).join('')}</div>
      <h3>Znělé znaky ゛゜</h3>
      <div class="ktable">${DAKU_ROWS.map((r) => [...r.padEnd(5, ' ')].map(cell).join('')).join('')}</div>`;
  } else if (kanaTab === 'trace') {
    const known = introducedKana();
    const list = known.length ? known : [...'あいうえお'];
    body = `<p class="muted small">Vyber znak a obtáhni ho prstem.</p>
      <div class="kchips pickable">${list.map((k) => `<button class="kchip" data-tk="${k}"><b>${k}</b><i>${KANA[k].r}</i></button>`).join('')}</div>
      <div id="tracebox"></div>`;
  } else {
    body = `<p class="muted small">Nakresli jakýkoli znak (nebo cokoli!) a Kiko zkusí uhodnout, kterému znaku hiragany se podobá.</p>
      <div class="padwrap free"><canvas class="guide"></canvas><canvas class="ink"></canvas></div>
      <div class="row"><button class="btn ghost" data-clear>Smazat</button><button class="btn primary" data-guess>Co to je?</button></div>
      <div id="guess"></div>`;
  }
  root.innerHTML = shell(`
    <div class="seg">${[['table', 'Tabulka'], ['trace', 'Obtahování'], ['draw', 'Kreslení']].map(([k, t]) => `<button class="${kanaTab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
    ${body}`, 'kana');
  $$('[data-tab]').forEach((b) => b.onclick = () => { kanaTab = b.dataset.tab; renderKana(); });
  $$('[data-k]').forEach((b) => b.onclick = () => kanaDetail(b.dataset.k));
  if (kanaTab === 'trace') {
    $$('[data-tk]').forEach((b) => b.onclick = () => {
      $$('[data-tk]').forEach((x) => x.classList.toggle('on', x === b));
      openTrace(b.dataset.tk, $('#tracebox'));
    });
  }
  if (kanaTab === 'draw') {
    const pad = makePad($('.padwrap'), null);
    $('[data-clear]').onclick = () => { pad.clear(); $('#guess').innerHTML = ''; };
    $('[data-guess]').onclick = () => {
      if (!pad.strokes.length) return toast('Nejdřív něco nakresli.');
      document.fonts.load(`80px "Zen Maru Gothic"`, 'あ').then(() => {
        const res = recognize(pad.strokes);
        if (!res.length) return;
        const pct = (s) => Math.max(1, Math.min(99, Math.round((s - 0.2) / 0.7 * 100)));
        $('#guess').innerHTML = `<div class="card"><p>${KIKO_GUESS(res[0].s)}</p><div class="guesses">${res.map((r) => `<button class="guessk" data-k2="${r.k}"><b>${r.k}</b><i>${KANA[r.k].r}</i><small>${pct(r.s)} %</small></button>`).join('')}</div></div>`;
        $$('[data-k2]').forEach((b) => b.onclick = () => kanaDetail(b.dataset.k2));
        logEvent({ type: 'draw', guesses: res.map((r) => `${r.k}:${pct(r.s)}`).join(' ') });
        save();
      });
    };
  }
}
const KIKO_GUESS = (s) => (s > 0.75 ? 'Tohle poznám hned! Je to:' : s > 0.55 ? 'Myslím, že je to:' : 'Hmm, těžké… nejvíc se to podobá:');
function openTrace(k, box) {
  box.innerHTML = `<div class="card center"><div class="tracehead"><span class="fbk">${k}</span> = <b>${KANA[k].r}</b> ${speakBtn(k)}</div>
    <div class="padwrap"><canvas class="guide"></canvas><canvas class="ink"></canvas></div>
    <div class="row"><button class="btn ghost" data-demo2>${ic('play')} Ukaž</button><button class="btn ghost" data-clear2>Smazat</button><button class="btn primary" data-done2>Hotovo</button></div>
    <p class="small muted">Čísla = pořadí tahů, šipky = směr.</p>
    <p class="small muted">${ic('lightbulb')} ${esc(KANA[k].m)}</p></div>`;
  const pad = makePad($('.padwrap', box), k);
  $('[data-demo2]', box).onclick = () => { pad.clear(); pad.demo(); };
  if (!pad.hasOrder) $('[data-demo2]', box).remove(); else setTimeout(pad.demo, 350);
  $('[data-clear2]', box).onclick = () => pad.clear();
  $('[data-done2]', box).onclick = () => {
    if (!pad.strokes.length) return toast('Nejdřív něco nakresli.');
    const sc = traceScore(pad.strokes, k);
    S.stats.traces++;
    logEvent({ type: 'trace', kana: k, score: sc.score, pass: sc.pass ? 1 : 0, lesson: '' });
    if (sc.pass) { earn(1); toast(`Výborně! Shoda ${sc.score} % · +1 mince`); beep(true); } else toast(`${traceHint(sc, k)} Zkus to ještě jednou.`);
    save(); pad.clear();
  };
}
function kanaDetail(k) {
  const s = str('k:' + k);
  const words = WORDS.filter((w) => w.jp.includes(k) && str('w:' + w.id) >= 0).slice(0, 4);
  const sh = modal(`<div class="center">
    <div class="bigk">${k}</div><div class="rom">${KANA[k].r}</div>${speakBtn(k, true)}
    <div class="mnemo">${ic('lightbulb')} ${esc(KANA[k].m)}</div>
    <p class="small muted">${s < 0 ? `Tenhle znak tě čeká v lekci ${KANA_UNIT[k]}.` : `Úroveň: ${ic('star', 'lvl').repeat(Math.min(s, 5)) || 'začátek'}`}</p>
    ${words.length ? `<p class="small">Slova: ${words.map((w) => `${w.jp} (${w.cz})`).join(', ')}</p>` : ''}
    <button class="btn wide" data-tr>${ic('pen-line')} Obtáhnout</button>
    <button class="btn ghost wide" data-close>Zavřít</button></div>`);
  speak(k);
  $('[data-close]', sh).onclick = closeModal;
  $('[data-tr]', sh).onclick = () => { closeModal(); kanaTab = 'trace'; renderKana(); openTrace(k, $('#tracebox')); };
}

// =====================================================================
//  DÍLNA – vlastní věty
// =====================================================================
let wsSel = { tpl: 'suki', word: null };
function renderWorkshop() {
  const known = introducedWords();
  const tplOpen = (t) => str('w:' + t.need) >= 0;
  const tpl = WORKSHOP.find((t) => t.id === wsSel.tpl && tplOpen(t)) || WORKSHOP.find(tplOpen);
  let body;
  if (!tpl) {
    body = `<div class="card center">${kiko()}<p>Dílnu odemkneš ve 3. lekci, až se naučíš slovo <b>すき</b> (mít rád). Pak tu budeš skládat vlastní japonské věty!</p></div>`;
  } else {
    const cands = known.filter((w) => tpl.cats.includes(w.c) && (!tpl.needKam || w.kam));
    const w = wsSel.word && cands.find((x) => x.id === wsSel.word);
    const parts = tpl.p.map((p) => (p === '[X]' ? (w ? w.jp : null) : p));
    const czText = w ? tpl.cz.replace('{ak}', w.ak || w.cz).replace('{kam}', w.kam || w.cz) : '';
    body = `
      <p class="muted small">Vyber vzor a doplň slovo. Postavíš vlastní japonskou větu!</p>
      <div class="tpls">${WORKSHOP.map((t) => `<button class="tpl ${t === tpl ? 'on' : ''} ${tplOpen(t) ? '' : 'lockd'}" data-tpl="${t.id}">
        ${tplOpen(t) ? t.p.map((p) => (p === '[X]' ? '＿' : p)).join(' ') : ic('lock') + ' ' + WORD_BY_ID[t.need].jp}</button>`).join('')}</div>
      <div class="card wsresult">
        <div class="wsline">${parts.map((p) => (p ? jpPart(p, { force: true }) : '<span class="slot">?</span>')).join('')}</div>
        ${w ? `<div class="cz">${esc(czText)}</div>${speakBtn(parts.join(''), true)}<button class="btn small" data-save>${ic('star')} Uložit do mých vět</button>` : '<p class="muted">Vyber slovo dole</p>'}
      </div>
      <div class="wsgrid">${cands.length ? cands.map((x) => `<button class="wsw ${w === x ? 'on' : ''}" data-w="${x.id}"><span>${wi(x)}</span>${jp(x.jp)}<small>${esc(x.cz)}</small></button>`).join('') : '<p class="muted small">Zatím nemáš slova, která se sem hodí – přijdou v dalších lekcích.</p>'}</div>
      ${S.workshop.length ? `<h3>${ic('star')} Moje věty</h3><div class="mylist">${S.workshop.slice().reverse().slice(0, 20).map((s) => `<div class="mys"><span>${esc(s.jp)}</span><small>${esc(s.cz)}</small>${speakBtn(s.jp.replace(/ /g, ''))}</div>`).join('')}</div>` : ''}`;
  }
  root.innerHTML = shell(body, 'workshop');
  $$('[data-tpl]').forEach((b) => b.onclick = () => {
    const t = WORKSHOP.find((x) => x.id === b.dataset.tpl);
    if (!tplOpen(t)) return toast(`Odemkneš, až se naučíš slovo ${WORD_BY_ID[t.need].jp} (${WORD_BY_ID[t.need].cz}).`);
    wsSel = { tpl: t.id, word: null }; renderWorkshop();
  });
  $$('[data-w]').forEach((b) => b.onclick = () => {
    wsSel.word = b.dataset.w; renderWorkshop();
    const t = WORKSHOP.find((x) => x.id === wsSel.tpl) || tpl;
    speak(t.p.map((p) => (p === '[X]' ? WORD_BY_ID[wsSel.word].jp : p)).join(''));
  });
  const sv = $('[data-save]');
  if (sv) sv.onclick = () => {
    const w = WORD_BY_ID[wsSel.word];
    const parts = tpl.p.map((p) => (p === '[X]' ? w.jp : p));
    const cz = tpl.cz.replace('{ak}', w.ak || w.cz).replace('{kam}', w.kam || w.cz);
    S.workshop.push({ jp: parts.join(' '), cz, tpl: tpl.id, word: w.id, d: today() });
    earn(2);
    logEvent({ type: 'workshop', tpl: tpl.id, word: w.id, jp: parts.join(' '), cz });
    save(); toast('Uloženo! +2 mince'); renderWorkshop();
  };
}

// =====================================================================
//  SBÍRKA KARET
// =====================================================================
function cardHow(c) {
  if (c.how) return c.how;
  const u = UNITS.find((x) => x.card === c.id);
  if (u) return `dokonči lekci ${u.n}`;
  if (c.id === WORLD.boss) return 'projdi Bránou draka';
  return '';
}
let cardsTab = 'cards';
function renderCards() {
  const n = Object.keys(S.cards).length;
  const nb = Object.keys(S.badges).length;
  const tabs = `<div class="segs"><button class="${cardsTab === 'cards' ? 'on' : ''}" data-ctab="cards">${ic('layers')} Karty ${n}/${CARDS.length}</button><button class="${cardsTab === 'badges' ? 'on' : ''}" data-ctab="badges">${ic('award')} Odznaky ${nb}/${BADGES.length}</button></div>`;
  if (cardsTab === 'badges') {
    root.innerHTML = shell(`${tabs}
      <p class="muted small">Za každý odznak dostaneš mince. Nikdy o něj nepřijdeš.</p>
      <div class="badges">${BADGES.map((b) => {
        const has = S.badges[b.id], v = Math.min(b.n, badgeValue(b));
        return `<div class="badge ${has ? 'on' : ''}"><span class="bi">${ic(b.ic)}</span><b>${esc(b.cz)}</b><span class="small muted">${esc(b.how)}</span>
          ${has ? `<span class="small">Získáno ${has}</span>` : `<span class="bbar"><i style="width:${Math.round(v / b.n * 100)}%"></i></span><span class="small muted">${v} / ${b.n} · ${ic('coins')} ${b.coins}</span>`}</div>`;
      }).join('')}</div>`, 'cards');
    $$('[data-ctab]').forEach((b) => b.onclick = () => { cardsTab = b.dataset.ctab; renderCards(); });
    return;
  }
  root.innerHTML = shell(`${tabs}
    <p class="muted small">Klepni na kartu.</p>
    <div class="cards">${CARDS.map((c) => S.cards[c.id]
      ? `<button class="ccard" data-c="${c.id}"><span class="ck">${c.k}</span><span class="cn">${esc(c.cz)}</span></button>`
      : `<button class="ccard locked" data-c="${c.id}"><span class="ck">？</span><span class="cn">${esc(cardHow(c))}</span></button>`).join('')}</div>`, 'cards');
  $$('[data-ctab]').forEach((b) => b.onclick = () => { cardsTab = b.dataset.ctab; renderCards(); });
  $$('[data-c]').forEach((b) => b.onclick = () => {
    const c = CARD_BY_ID[b.dataset.c];
    if (!S.cards[c.id]) return toast(`Tuhle kartu získáš: ${cardHow(c)}.`);
    const sh = modal(`<div class="center bigcard"><div class="ck">${c.k}</div><div class="cj">${jp(c.j, { force: true })}</div>
      <h2>${esc(c.cz)}</h2>${speakBtn(c.j, true)}<p>${esc(c.f)}</p><p class="small muted">Získáno ${S.cards[c.id]}</p>
      <button class="btn ghost wide" data-close>Zavřít</button></div>`);
    $('[data-close]', sh).onclick = closeModal;
  });
}

// =====================================================================
//  OBCHOD
// =====================================================================
let shopTab = 'themes';
function renderShop() {
  const tabs = [['themes', 'image', 'Pozadí'], ['ink', 'brush', 'Štětec'], ['kiko', 'shirt', 'Kiko']];
  const own = (id) => S.owned.includes(id) || id === 'ink_tush';
  const buyBtn = (x) => `<button class="btn small ${S.coins >= x.price ? 'primary' : ''}" data-buy="${x.id}">${ic('coins')} ${x.price}</button>`;
  let list = '';
  if (shopTab === 'themes') {
    list = THEMES.map((t) => `<div class="shopitem theme-prev" data-prev="${t.id}"><div class="prev"></div>
      <div class="si"><b>${esc(t.cz)}</b><br>${S.theme === t.id ? '<span class="muted">Používáš</span>' : own(t.id) ? `<button class="btn small" data-use="${t.id}">Použít</button>` : buyBtn(t)}</div></div>`).join('');
  } else if (shopTab === 'ink') {
    list = INKS.map((t) => `<div class="shopitem"><div class="prev inkprev" style="--ink:${t.grad ? `linear-gradient(135deg, ${t.grad[0]}, ${t.grad[1]})` : t.c}"><i></i></div>
      <div class="si"><b>${esc(t.cz)}</b><br>${S.ink === t.id ? '<span class="muted">Používáš</span>' : own(t.id) ? `<button class="btn small" data-use="${t.id}">Použít</button>` : buyBtn(t)}</div></div>`).join('');
  } else {
    list = KIKO_ITEMS.map((t) => {
      const on = S.kiko.includes(t.id);
      return `<div class="shopitem"><div class="prev kikoprev">${kiko([t.id])}</div>
      <div class="si"><b>${esc(t.cz)}</b><br>${own(t.id) ? `<button class="btn small ${on ? '' : 'primary'}" data-wear="${t.id}">${on ? 'Sundat' : 'Nasadit'}</button>` : buyBtn(t)}</div></div>`;
    }).join('');
  }
  root.innerHTML = shell(`
    <p class="muted small">Mince dostáváš za lekce, zkoušky, příběhy a pečetě. Kvůli chybám o ně nikdy nepřijdeš.</p>
    <div class="card master ${S.settings.master ? 'on' : ''}">
      <div class="kv"><span>${ic('swords')} <b>Režim Mistr</b><br><span class="small muted">Nápovědy stojí ${HINT_PRICE} mincí, ale za každou lekci dostaneš ×1,5 mincí. Zapnout a vypnout ho můžeš kdykoli.</span></span>
      <input type="checkbox" id="master" ${S.settings.master ? 'checked' : ''}></div>
    </div>
    <div class="segs">${tabs.map(([id, i, t]) => `<button class="${shopTab === id ? 'on' : ''}" data-tab="${id}">${ic(i)} ${t}</button>`).join('')}</div>
    ${shopTab === 'kiko' ? `<div class="center kikobig">${kiko()}</div>` : ''}
    <div class="shop">${list}</div>`, 'shop');
  $$('[data-tab]').forEach((b) => b.onclick = () => { shopTab = b.dataset.tab; renderShop(); });
  $('#master').onchange = (e) => { S.settings.master = e.target.checked; save(); logEvent({ type: 'setting', master: e.target.checked ? 1 : 0 }); toast(e.target.checked ? 'Režim Mistr zapnutý – ×1,5 mincí!' : 'Režim Mistr vypnutý.'); renderShop(); };
  $$('[data-use]').forEach((b) => b.onclick = () => {
    const id = b.dataset.use;
    if (THEMES.find((x) => x.id === id)) S.theme = id; else S.ink = id;
    save(); logEvent({ type: 'theme', theme: id }); renderShop();
  });
  $$('[data-wear]').forEach((b) => b.onclick = () => {
    const id = b.dataset.wear;
    S.kiko = S.kiko.includes(id) ? S.kiko.filter((x) => x !== id) : [...S.kiko, id];
    save(); renderShop();
  });
  $$('[data-buy]').forEach((b) => b.onclick = () => {
    const t = SHOP_ITEMS().find((x) => x.id === b.dataset.buy);
    if (S.coins < t.price) return toast(`Ještě ti chybí ${t.price - S.coins} mincí. Pár lekcí a máš to!`);
    spend(t.price); S.owned.push(t.id);
    if (THEMES.includes(t)) S.theme = t.id; else if (INKS.includes(t)) S.ink = t.id; else S.kiko = [...S.kiko, t.id];
    logEvent({ type: 'buy', theme: t.id, price: t.price });
    save(); confetti(); renderShop();
  });
}

// =====================================================================
//  RODIČOVSKÁ SEKCE
// =====================================================================
let parentOk = false;
function renderParentGate() {
  if (parentOk || !window.ENC_CONFIG) return renderParent();
  pinPad('Pro rodiče', 'Zadej rodinný PIN.', async (pin) => {
    const c = await tryPin(pin);
    if (!c) return false;
    localStorage.setItem(LS_CFG, JSON.stringify(c)); // obnoví i klíč pro odkazy
    parentOk = true; renderParent(); return true;
  }, `<button class="linkbtn" data-go="map">← Zpět</button>`);
}
function renderParent() {
  const sm = buildSummary();
  const cfg = getCfg();
  const q = getQueue();
  root.innerHTML = shell(`
    <h2>${ic('settings')} Nastavení a přehled</h2>
    <div class="card">
      <h3>Přehled</h3>
      <div class="kv"><span>Aktuální lekce</span><b>${sm.currentUnit}. ${esc(sm.currentUnitTitle)} (${sm.currentUnitProgress} %)</b></div>
      <div class="kv"><span>Pásek / pečetě mistra</span><b>${sm.belt || 'zatím žádný'} / ${sm.sealed} z ${UNITS.length}</b></div>
      <div class="kv"><span>Nové věci dnes</span><b>${sm.newToday}${sm.energyLimit ? ` z ${sm.energyLimit}` : ''}</b></div>
      <div class="kv"><span>Mince (vydělané / utracené)</span><b>${sm.earned} / ${sm.spent}${sm.master ? ' · Mistr' : ''}</b></div>
      <div class="kv"><span>Znaky (zavedené / pevně umí)</span><b>${sm.kanaIntroduced} / ${sm.kanaMastered} z ${sm.kanaTotal}</b></div>
      <div class="kv"><span>Slova / věty</span><b>${sm.wordsIntroduced} / ${sm.sentencesIntroduced}</b></div>
      <div class="kv"><span>Lekcí celkem / minut</span><b>${sm.lessons} / ${sm.minutes}</b></div>
      <div class="kv"><span>Úspěšnost (posledních 40)</span><b>${sm.accuracyRecent} %</b></div>
      <div class="kv"><span>Dny tréninku / v řadě</span><b>${sm.trainingDays} / ${sm.streak}</b></div>
    </div>
    <div class="card">
      <h3>Profily</h3>
      <p class="small muted">Odkaz otevře appku rovnou v daném profilu – bez rodinného PINu i bez PINu profilu. Pošli ho jen tomu, komu patří.</p>
      ${getProfiles().map((p) => `
        <div class="profrow">
          <span class="av sm" style="--h:${hue(p.id)}">${esc(p.name.slice(0, 1).toUpperCase())}</span>
          <span class="pn"><b>${esc(p.name)}</b><br><span class="small muted">${p.pin ? 'má PIN' : 'bez PINu'}${p.local ? ' · zatím jen v tomto zařízení' : ''}${P && P.id === p.id ? ' · právě používáš' : ''}</span></span>
          <button class="btn small" data-link="${esc(p.id)}">${ic('link')} Odkaz</button>
          <button class="btn small ghost" data-pin="${esc(p.id)}" aria-label="Změnit PIN">${ic('key-round')}</button>
        </div>`).join('')}
      ${cfg && cfg.linkKey ? '' : '<p class="small err">Odkazy zatím nejdou vytvořit – zavři nastavení a otevři je znovu s rodinným PINem.</p>'}
      <button class="btn wide ghost" data-switch>${ic('users')} Přepnout / přidat profil</button>
      ${serverV() < 2 ? '<p class="small err">Skript v Google tabulce je stará verze – profily kromě Lumíra se zatím ukládají jen v zařízení. Aktualizuj skript podle NAVOD.md.</p>' : ''}
    </div>
    <div class="card">
      <h3>Synchronizace s Google tabulkou</h3>
      <div class="kv"><span>Stav</span><b>${cfg && cfg.endpoint ? ic('circle-check') + ' nastaveno' : ic('triangle-alert') + ' není nastaveno'}</b></div>
      <div class="kv"><span>Poslední odeslání</span><b>${S.lastSync ? new Date(S.lastSync).toLocaleString('cs-CZ') : 'zatím nikdy'}</b></div>
      <div class="kv"><span>Čeká na odeslání</span><b>${q.length} záznamů</b></div>
      ${S.syncError ? `<p class="err small">Poslední chyba: ${esc(S.syncError)}</p>` : ''}
      <button class="btn wide" data-sync>${ic('refresh-cw')} Odeslat teď</button>
      <button class="btn wide ghost" data-restore>${ic('cloud-download')} Obnovit pokrok z tabulky</button>
    </div>
    <div class="card">
      <h3>Nastavení</h3>
      <label class="kv"><span>Nových věcí za den<br><span class="small muted">Kikova energie. Opakování je vždy bez omezení.</span></span>
        <select id="npd">${[[5, '5 (pomalu)'], [8, '8 (doporučeno)'], [12, '12 (rychle)'], [0, 'bez omezení']].map(([v, t]) => `<option value="${v}" ${+S.settings.newPerDay === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="kv"><span>Romaji pod znaky</span>
        <select id="romaji"><option value="auto">Jen u neznámých znaků</option><option value="always">Vždy</option></select></label>
      <label class="kv"><span>Zvuk</span><input type="checkbox" id="sound" ${S.settings.sound ? 'checked' : ''}></label>
      ${JA_VOICES.length || AUDIO_SET.size ? `
      <label class="kv"><span>Japonský hlas</span>
        <select id="voice">${AUDIO_SET.size ? `<option value="${REC}" ${useRec() ? 'selected' : ''}>Nahraný hlas (nejlepší)</option>` : ''}${JA_VOICES.map((v) => `<option value="${esc(v.name)}" ${!useRec() && JA_VOICE && v.name === JA_VOICE.name ? 'selected' : ''}>Telefon: ${esc(v.name)}${FUNNY_VOICE.test(v.name) ? ' (legrační)' : ''}</option>`).join('')}</select></label>
      <button class="btn wide ghost" data-voicetest>${ic('volume-2')} Vyzkoušet hlas</button>` : `<p class="small err">${ic('triangle-alert')} Japonský hlas v tomto zařízení chybí.</p>`}
      ${AUDIO_SET.size ? `<p class="small muted">Nahraný hlas: VOICEVOX:No.7. Zní stejně na každém telefonu a funguje i bez hlasu v telefonu. Hlas telefonu se použije jen tam, kde nahrávka chybí.</p>` : ''}
      <p class="small muted">Pořadí tahů: KanjiVG (kanjivg.tagaini.net), © Ulrich Apel, CC BY-SA 3.0.</p>
      <p class="small muted">Hlas telefonu jde vylepšit stažením kvalitnějšího japonského hlasu.<br>
        <b>iPhone:</b> Nastavení → Zpřístupnění → Mluvený obsah → Hlasy → Japonština → stáhni „Kyoko (vylepšený)“ nebo „O-ren (prémiový)“. Pak appku zavři a otevři znovu a vyber ho tady.<br>
        <b>Android:</b> Nastavení → Systém → Jazyky → Převod textu na řeč → Google → Instalovat hlasová data → japonština.</p>
    </div>
    <div class="card">
      <h3>Začít znovu</h3>
      <p class="small muted">Smaže pokrok profilu <b>${esc(P ? P.name : '')}</b> v tomto zařízení i v tabulce (znaky, mince, karty, nákupy). Nastavení zůstane. Záznamy lekcí v tabulce zůstanou kvůli historii. Nejde vrátit – předtím si můžeš stáhnout zálohu.</p>
      <button class="btn wide ghost danger" data-reset>${ic('rotate-ccw')} Vynulovat pokrok profilu ${esc(P ? P.name : '')}</button>
    </div>
    <div class="card">
      <h3>Záloha</h3>
      <button class="btn wide" data-export>${ic('save')} Stáhnout zálohu (soubor)</button>
      <label class="btn wide ghost filebtn">${ic('folder-open')} Nahrát zálohu<input type="file" id="importf" accept=".json" hidden></label>
    </div>
    <p class="small muted center">Verze ${APP_VERSION} · zařízení ${S.device}</p>
    <button class="btn ghost wide" data-go="map">← Zpět</button>
  `, '');
  $('#romaji').value = S.settings.romaji;
  $('#npd').onchange = (e) => { S.settings.newPerDay = +e.target.value; save(); logEvent({ type: 'setting', newPerDay: +e.target.value }); };
  $('#romaji').onchange = (e) => { S.settings.romaji = e.target.value; save(); logEvent({ type: 'setting', romaji: e.target.value }); };
  $('#sound').onchange = (e) => { S.settings.sound = e.target.checked; save(); };
  const vs = $('#voice');
  if (vs) vs.onchange = () => { if (vs.value === REC) localStorage.removeItem(LS_VMODE); else { localStorage.setItem(LS_VMODE, 'tts'); localStorage.setItem(LS_VOICE, vs.value); } initVoices(); logEvent({ type: 'setting', voice: vs.value }); speak('こんにちは。ありがとう。'); };
  const vt = $('[data-voicetest]');
  if (vt) vt.onclick = () => speak('こんにちは。わたしは キコ です。いっしょに がんばろう!');
  $$('[data-link]').forEach((b) => b.onclick = async () => {
    const p = findProfile(b.dataset.link), link = profileLink(p, getCfg());
    const sheet = modal(`<h2>${ic('link')} Odkaz pro: ${esc(p.name)}</h2>
      <p class="small muted">Otevři ho v Chromu na telefonu, kde má appka běžet. Pak dej ⋮ → Přidat na plochu.</p>
      <textarea class="linkbox" readonly rows="3">${esc(link)}</textarea>
      <button class="btn primary wide" data-copy>${ic('copy')} Zkopírovat</button>
      ${navigator.share ? `<button class="btn wide" data-share>${ic('share-2')} Poslat…</button>` : ''}`);
    $('[data-copy]', sheet).onclick = async () => {
      try { await navigator.clipboard.writeText(link); toast('Zkopírováno'); } catch (e) { $('.linkbox', sheet).select(); document.execCommand('copy'); toast('Zkopírováno'); }
    };
    const sh = $('[data-share]', sheet); if (sh) sh.onclick = () => navigator.share({ title: 'Dojo', url: link }).catch(() => {});
  });
  $$('[data-pin]').forEach((b) => b.onclick = async () => {
    const p = findProfile(b.dataset.pin);
    const pin = prompt(`Nový PIN pro ${p.name} (4 číslice). Nech prázdné = bez PINu.`, '');
    if (pin === null) return;
    if (pin && !/^\d{4}$/.test(pin.trim())) return toast('PIN musí mít přesně 4 číslice.');
    const res = await saveProfile({ ...p, pin: pin.trim() ? await hashPin(p.id, pin.trim()) : '' });
    if (P && P.id === p.id) P = findProfile(p.id);
    toast(res === 'ok' ? 'PIN uložen' : 'PIN uložen v tomto zařízení'); renderParent();
  });
  $('[data-sync]').onclick = async () => { toast('Odesílám…'); const ok = await sync(true); toast(ok ? 'Odesláno' : 'Nepovedlo se – zkus to později.'); renderParent(); };
  $('[data-reset]').onclick = async () => {
    if (canSync() && serverV() < 3) return toast('Nejdřív aktualizuj skript v Google tabulce (verze 3), jinak by se pokrok z tabulky vrátil.');
    const name = P.name;
    const typed = prompt(`Opravdu smazat celý pokrok profilu ${name}? Pro potvrzení napiš jméno profilu:`, '');
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== name.toLowerCase()) return toast('Jméno nesouhlasí – nic jsem nesmazal.');
    const old = S;
    S = freshState();
    S.gen = (old.gen || 0) + 1; S.device = old.device; S.settings = old.settings; S.name = old.name;
    logEvent({ type: 'reset', gen: S.gen });
    save(); applyTheme();
    const ok = await sync(true);
    toast(ok ? 'Pokrok vynulován – začínáme znovu!' : 'Vynulováno v zařízení. Do tabulky se to pošle při příští synchronizaci.');
    renderParent();
  };
  $('[data-restore]').onclick = async () => {
    try {
      const r = await fetchRemoteState();
      if (!r) return toast('V tabulce zatím nic není.');
      const nR = Object.keys(r.items || {}).length, nL = Object.keys(S.items).length;
      if (!confirm(`V tabulce je pokrok s ${nR} naučenými věcmi (tady je ${nL}). Nahradit pokrok v tomto zařízení?`)) return;
      const dev = S.device; S = migrate(r); S.device = dev; save(); toast('Obnoveno'); renderParent();
    } catch (e) { toast('Nepovedlo se načíst.'); }
  };
  $('[data-export]').onclick = () => {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `dojo-zaloha-${today()}.json`; a.click();
  };
  $('#importf').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.items) throw new Error('bad');
      if (!confirm('Nahradit pokrok v tomto zařízení zálohou?')) return;
      const dev = S.device; S = migrate(data); S.device = dev; save(); toast('Záloha nahrána'); renderParent();
    } catch (err) { toast('Tohle není platná záloha.'); }
  };
}

// =====================================================================
//  START
// =====================================================================
window.addEventListener('error', (e) => { if (!e.filename && /^Script error/.test(e.message || '')) return; try { logEvent({ type: 'error', msg: String(e.message).slice(0, 300), src: `${e.filename}:${e.lineno}` }); } catch (x) { /* nic */ } });
let visibleSince = now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    logEvent({ type: 'session', ms: now() - visibleSince, view: L ? 'lesson' : view });
    save(); sync();
  } else { visibleSince = now(); sync(); }
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
logEvent({ type: 'open', app: APP_VERSION, ua: navigator.userAgent.slice(0, 120), voice: useRec() ? 'rec' : JA_VOICE ? JA_VOICE.name : '' });
// odemčené zařízení s uloženou starou konfigurací (např. jiná adresa tabulky) si ji samo obnoví
async function refreshCfg() {
  const c = getCfg(), u = window.ENC_CONFIG && window.ENC_CONFIG.upd;
  if (!c || !c.token || !u) return;
  const fresh = await openCfg(c.token, u);
  if (fresh && (fresh.endpoint !== c.endpoint || fresh.linkKey !== c.linkKey)) {
    localStorage.setItem(LS_CFG, JSON.stringify(fresh));
    localStorage.removeItem(LS_SV);
    logEvent({ type: 'config_update' });
  }
}
(async function boot() {
  migrateLegacyStorage();
  await refreshCfg();
  applyTheme();
  let trusted = false;
  if (URL_K) {
    const c = await tryLink(URL_K);
    if (c) { localStorage.setItem(LS_CFG, JSON.stringify(c)); trusted = true; logEvent({ type: 'unlock', via: 'link' }); }
  }
  if (!isUnlocked()) return renderLock();
  await afterUnlock(trusted);
})();
setTimeout(() => sync(), 2000);
