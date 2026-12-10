/**
 * Dojo – příjem dat do Google tabulky (verze 2: více profilů).
 * Vlož do Rozšíření → Apps Script v tabulce a nasaď jako webovou aplikaci
 * (Spustit jako: Já, Přístup: Kdokoli). Při aktualizaci: Nasadit → Spravovat nasazení
 * → tužka → Verze: Nová verze (adresa zůstane stejná). Návod je v NAVOD.md.
 *
 * Listy:
 *   Přehled   – srozumitelný přehled pro rodiče (všechny profily, přepisuje se)
 *   Lekce     – jedna řádka = jedna lekce
 *   Odpovědi  – každá odpověď (pro analýzu)
 *   Deník     – vzkazy, nálada, otevření appky, karty, chyby…
 *   Znalosti  – aktuální stav každého znaku / slova / věty
 *   Stav      – kompletní záloha pokroku (JSON) pro každý profil
 * Poslední sloupec „Profil“ říká, čí řádek to je. Prázdný = lumir (data z doby před profily).
 */
const TOKEN = 'SEM_VLOZ_TOKEN';
const SERVER_VERSION = 3; // 3 = umí „začít znovu“ (gen) a mince nikdy pod nulou
const LEGACY = 'lumir';

const SHEETS = {
  lessons: ['Lekce', ['Začátek', 'Datum', 'Režim', 'Lekce č.', 'Minut', 'Otázek', 'Správně', 'Chyb', 'Úspěšnost %', 'Nové věci', 'Dokončeno', 'Ukončeno u', 'Chyby v', 'ID lekce', 'Profil']],
  answers: ['Odpovědi', ['Čas', 'Datum', 'ID lekce', 'Režim', 'Lekce č.', 'Položka', 'Cvičení', 'Správně', 'Sekund', 'Nápověda', 'Opakování', 'Odpověděl', 'Mělo být', 'Profil']],
  journal: ['Deník', ['Čas', 'Datum', 'Typ', 'Text', 'Detail (JSON)', 'Profil']],
  knowledge: ['Znalosti', ['ID', 'Typ', 'Japonsky', 'Romaji', 'Česky', 'Lekce', 'Úroveň (0–7)', 'Správně', 'Chyb', 'Naposledy', 'Další opakování', 'Profil']],
  state: ['Stav', ['Aktualizováno', 'Část', 'JSON', 'Profil']],
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== TOKEN) return json({ ok: false, error: 'bad token' });
    if (body.op === 'profile') return json({ ok: true, v: SERVER_VERSION, profiles: upsertProfile(body.profile) });
    const pid = cleanId(body.profile) || LEGACY;
    const props = PropertiesService.getScriptProperties();
    const seen = JSON.parse(props.getProperty('batches') || '[]');
    if (body.batchId && seen.indexOf(body.batchId) === -1) {
      writeEvents(body.events || [], pid);
      seen.push(body.batchId);
      props.setProperty('batches', JSON.stringify(seen.slice(-200)));
    }
    const behind = body.state ? saveState(body.state, pid) : false;
    if (body.summary) {
      const lite = Object.assign({}, body.summary); delete lite.items;
      props.setProperty('summary:' + pid, JSON.stringify(lite).slice(0, 8500));
      writeKnowledge(body.summary.items || [], pid);
      writeDashboard();
    }
    return json({ ok: true, v: SERVER_VERSION, behind: behind });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.token !== TOKEN) return json({ ok: false, error: 'bad token' });
  if (p.action === 'profiles') return json({ ok: true, v: SERVER_VERSION, profiles: listProfiles() });
  if (p.action === 'state') return json({ ok: true, v: SERVER_VERSION, state: loadState(cleanId(p.profile) || LEGACY) });
  if (p.action === 'report') return json(buildReport(Number(p.days || 30), cleanId(p.profile)));
  return json({ ok: true, v: SERVER_VERSION, pong: new Date().toISOString() });
}

// ---------------------------------------------------------------------
function cleanId(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30); }
function rowPid(v) { return String(v || '') || LEGACY; }

function listProfiles() {
  const raw = PropertiesService.getScriptProperties().getProperty('profiles');
  const list = raw ? JSON.parse(raw) : [];
  if (!list.some(function (p) { return p.id === LEGACY; })) list.unshift({ id: LEGACY, name: 'Lumír', pin: '', created: '' });
  return list;
}
function upsertProfile(p) {
  const id = cleanId(p && p.id);
  if (!id) throw new Error('chybí id profilu');
  const list = listProfiles();
  const cur = list.filter(function (x) { return x.id === id; })[0];
  const rec = { id: id, name: String(p.name || id).slice(0, 40), pin: String(p.pin || '').slice(0, 64), created: (cur && cur.created) || new Date().toISOString() };
  if (cur) list[list.indexOf(cur)] = rec; else list.push(rec);
  PropertiesService.getScriptProperties().setProperty('profiles', JSON.stringify(list));
  return list;
}

function sheet(key) {
  const [name, header] = SHEETS[key];
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.setFrozenRows(1);
  }
  if (sh.getLastColumn() < header.length || sh.getRange(1, header.length).getValue() !== header[header.length - 1]) {
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#F6E7D8');
  }
  return sh;
}
function append(key, rows) {
  if (!rows.length) return;
  const sh = sheet(key);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// apostrof = Tabulky nechají hodnotu jako text (jinak by z data udělaly datum a rozbilo by se porovnávání)
function txt(v) { return "'" + String(v == null ? '' : v); }

function writeEvents(events, pid) {
  const L = [], A = [], J = [];
  events.forEach(function (ev) {
    if (ev.type === 'answer') {
      A.push([txt(ev.ts), txt(ev.date), ev.lesson, ev.mode, ev.unit, ev.item, ev.ex, ev.ok, Math.round((ev.ms || 0) / 100) / 10, ev.hint, ev.retry, txt(ev.given), txt(ev.expected), pid]);
    } else if (ev.type === 'lesson') {
      L.push([txt(ev.start), txt(ev.date), modeName(ev.mode), ev.unit, Math.round((ev.ms || 0) / 6000) / 10, ev.total, ev.correct, ev.wrong, ev.accuracy, ev.newItems, ev.completed ? 'ano' : 'NE', txt(ev.quitAt), ev.mistakes, ev.lesson, pid]);
    } else {
      J.push([txt(ev.ts), txt(ev.date), ev.type, txt(journalText(ev)), txt(JSON.stringify(ev).slice(0, 2000)), pid]);
    }
  });
  append('answers', A);
  append('lessons', L);
  append('journal', J);
}
function modeName(m) { return { unit: 'lekce', review: 'trénink', boss: 'zkouška', warmup: 'rozcvička', examwarm: 'rozcvička před zkouškou', twins: 'dvojčata' }[m] || m; }
function journalText(ev) {
  switch (ev.type) {
    case 'feedback': return 'nálada: ' + (['', 'nic moc', 'dobré', 'super'][ev.mood || 0] || '–') + (ev.text ? ' – ' + ev.text : '');
    case 'wish': return 'vzkaz: ' + ev.text;
    case 'workshop': return 'vlastní věta: ' + ev.jp + ' = ' + ev.cz;
    case 'card': return 'nová karta: ' + ev.card;
    case 'unit_done': return 'dokončena lekce ' + ev.unit;
    case 'trace': return 'obtahování ' + ev.kana + ' – ' + ev.score + ' %';
    case 'draw': return 'kreslení: ' + ev.guesses;
    case 'open': return 'otevřel(a) appku';
    case 'session': return Math.round((ev.ms || 0) / 60000) + ' min v appce';
    case 'error': return 'chyba: ' + ev.msg;
    case 'buy': return 'koupil(a) ' + ev.theme + ' za ' + ev.price;
    case 'exam': return 'zkouška ' + ev.belt + ': ' + ev.stars + ' hvězdy (' + ev.acc + ' %)';
    case 'seal': return 'pečeť mistra: lekce ' + ev.unit;
    case 'story': return 'příběh ' + ev.story + ': ' + ev.good + '/' + ev.total;
    case 'week': return 'týdenní bonus (+' + ev.coins + ')';
    case 'badge': return 'odznak: ' + ev.badge + ' (+' + ev.coins + ')';
    case 'reset': return 'ZAČÁTEK ZNOVU – pokrok vynulován (gen ' + ev.gen + ')';
    case 'hint_buy': return 'nápověda za ' + ev.cost + ' mincí';
    case 'setting': return 'nastavení: ' + JSON.stringify(ev).replace(/"(id|ts|date|type)":"[^"]*",?/g, '');
    default: return ev.type;
  }
}

// Pojistka: uložený pokrok se nikdy jen nepřepíše – sloučí se s tím, co přišlo.
// U každé položky vyhrává ta s víc pokusy (n), mince/XP/statistiky = maximum, seznamy = sjednocení.
function mergeState(old, inc) {
  if (!old || !old.items) return inc;
  if (!inc || !inc.items) return old;
  // po „začít znovu“ vyhrává novější začátek celý
  if ((inc.gen || 0) > (old.gen || 0)) return inc;
  if ((old.gen || 0) > (inc.gen || 0)) return old;
  const m = JSON.parse(JSON.stringify(inc));
  Object.keys(old.items).forEach(function (id) {
    const x = old.items[id], y = m.items[id];
    if (!y || (x.n || 0) > (y.n || 0)) m.items[id] = x;
  });
  ['tips', 'cards', 'unitDone'].forEach(function (k) { m[k] = Object.assign({}, old[k] || {}, m[k] || {}); });
  m.bossDone = !!(m.bossDone || old.bossDone);
  // mince: účetní kniha (v1.4) – vydělané i utracené jen rostou, zůstatek = rozdíl
  if (m.earned !== undefined || old.earned !== undefined) {
    m.earned = Math.max(m.earned || 0, old.earned || 0);
    m.spent = Math.max(m.spent || 0, old.spent || 0);
    if (m.earned < m.spent) m.earned = m.spent;
    m.coins = m.earned - m.spent;
  } else m.coins = Math.max(m.coins || 0, old.coins || 0);
  m.badges = Object.assign({}, old.badges || {}, m.badges || {});
  if ((old.chest || '') > (m.chest || '')) m.chest = old.chest;
  m.weeks = Object.assign({}, old.weeks || {}, m.weeks || {});
  ['sealed', 'stories'].forEach(function (k) { m[k] = Object.assign({}, old[k] || {}, m[k] || {}); });
  m.exams = Object.assign({}, old.exams || {}, m.exams || {});
  Object.keys(old.exams || {}).forEach(function (k) { if (((old.exams[k] || {}).stars || 0) > ((m.exams[k] || {}).stars || 0)) m.exams[k] = old.exams[k]; });
  m.xp = Math.max(m.xp || 0, old.xp || 0);
  const uni = function (a, b) { const s = {}; (a || []).concat(b || []).forEach(function (v) { s[v] = 1; }); return Object.keys(s); };
  m.days = uni(old.days, m.days).sort();
  m.owned = uni(old.owned, m.owned);
  m.stats = m.stats || {};
  Object.keys(old.stats || {}).forEach(function (k) { m.stats[k] = Math.max(m.stats[k] || 0, old.stats[k] || 0); });
  const seen = {}; (m.workshop || []).forEach(function (w) { seen[w.jp + '|' + w.d] = 1; });
  m.workshop = (m.workshop || []).concat((old.workshop || []).filter(function (w) { return !seen[w.jp + '|' + w.d]; }));
  if ((old.recent || []).length > (m.recent || []).length) m.recent = old.recent;
  return m;
}

function saveState(state, pid) {
  const incoming = Object.keys(state.items || {}).length;
  state = mergeState(loadState(pid), state);
  const behind = Object.keys(state.items || {}).length > incoming; // zařízení něco nemá → stáhne si to
  const sh = sheet('state');
  const n = sh.getLastRow();
  let keep = [];
  if (n > 1) {
    keep = sh.getRange(2, 1, n - 1, 4).getValues().filter(function (r) { return r[2] && rowPid(r[3]) !== pid; });
    sh.getRange(2, 1, n - 1, 4).clearContent();
  }
  const s = JSON.stringify(state);
  const now = new Date().toISOString();
  const rows = keep.slice();
  for (let i = 0, k = 1; i < s.length; i += 45000, k++) rows.push([now, k, s.slice(i, i + 45000), pid]);
  sh.getRange(2, 1, rows.length, 4).setValues(rows);
  return behind;
}
function loadState(pid) {
  const sh = sheet('state');
  if (sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().filter(function (r) { return r[2] && rowPid(r[3]) === pid; });
  if (!rows.length) return null;
  rows.sort(function (a, b) { return a[1] - b[1]; });
  try { return JSON.parse(rows.map(function (r) { return r[2]; }).join('')); } catch (e) { return null; }
}

function writeKnowledge(items, pid) {
  const sh = sheet('knowledge');
  const W = 12;
  let rows = [];
  if (sh.getLastRow() > 1) {
    rows = sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues().filter(function (r) { return r[0] && rowPid(r[11]) !== pid; });
    sh.getRange(2, 1, sh.getLastRow() - 1, W).clearContent();
  }
  const typ = { k: 'znak', w: 'slovo', s: 'věta' };
  items.forEach(function (r) { const x = r.slice(0, 11); x[1] = typ[x[1]] || x[1]; x.push(pid); rows.push(x); });
  if (!rows.length) return;
  rows.sort(function (a, b) { return String(a[11]).localeCompare(String(b[11])) || a[5] - b[5] || a[6] - b[6]; });
  sh.getRange(2, 1, rows.length, W).setValues(rows);
}

// ---------------------------------------------------------------------
//  Přehled pro rodiče (všechny profily)
// ---------------------------------------------------------------------
function summaries() {
  const props = PropertiesService.getScriptProperties();
  const res = {};
  listProfiles().forEach(function (p) {
    const raw = props.getProperty('summary:' + p.id) || (p.id === LEGACY ? props.getProperty('summary') : null);
    if (raw) res[p.id] = JSON.parse(raw);
  });
  return res;
}

function writeDashboard() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName('Přehled');
  if (!sh) { sh = ss.insertSheet('Přehled', 0); }
  sh.clear();
  sh.setColumnWidth(1, 300); sh.setColumnWidths(2, 6, 110);

  const profiles = listProfiles();
  const sms = summaries();
  const active = profiles.filter(function (p) { return sms[p.id]; });
  const daysBy = lessonDays(14);
  const W = 5;
  const out = [];
  const title = [], sub = [];
  const row = function (a) { const r = a.slice(); while (r.length < W) r.push(''); out.push(r); return out.length; };
  const sum = function (arr, f) { return arr.reduce(function (a, d) { return a + d[f]; }, 0); };

  title.push(row(['Dojo – přehled']));
  row(['Aktualizováno: ' + Utilities.formatDate(new Date(), 'Europe/Prague', 'd. M. yyyy H:mm')]);
  row(['']);
  sub.push(row(['Tento týden', 'Dní s tréninkem', 'Minut', 'Lekcí', 'Úspěšnost']));
  active.forEach(function (p) {
    const wk = daysBy(p.id).slice(-7), q = sum(wk, 'q');
    row([p.name, wk.filter(function (d) { return d.lessons > 0; }).length + ' z 7', Math.round(sum(wk, 'min')), sum(wk, 'lessons'), q ? Math.round(sum(wk, 'ok') / q * 100) + ' %' : '–']);
  });
  if (!active.length) row(['Zatím nikdo netrénoval.']);

  active.forEach(function (p) {
    const sm = sms[p.id], days = daysBy(p.id);
    row(['']);
    title.push(row([p.name]));
    sub.push(row(['Kde je']));
    row(['Aktuální lekce', sm.currentUnit + '. ' + sm.currentUnitTitle + ' (' + sm.currentUnitProgress + ' %)']);
    row(['Dokončené lekce', sm.unitsDone + ' z ' + sm.unitsTotal + (sm.bossDone ? ' + závěrečná zkouška' : '')]);
    row(['Znaky hiragany (zná / pevně umí)', sm.kanaIntroduced + ' / ' + sm.kanaMastered + ' z ' + sm.kanaTotal]);
    row(['Slovíčka (zná / pevně umí)', sm.wordsIntroduced + ' / ' + sm.wordsMastered + ' z ' + sm.wordsTotal]);
    row(['Věty', sm.sentencesIntroduced + ' z ' + sm.sentencesTotal]);
    row(['Hodnost / XP / mince', sm.rank + ' / ' + sm.xp + ' / ' + sm.coins]);
    row(['Dní v řadě / karet ve sbírce', sm.streak + ' / ' + sm.cards + ' z ' + sm.cardsTotal]);
    row(['Celkem: lekcí / minut / tréninkových dní', sm.lessons + ' / ' + sm.minutes + ' / ' + sm.trainingDays]);
    row(['Čeká na zopakování', sm.dueNow]);
    row(['Naposledy synchronizováno', Utilities.formatDate(new Date(sm.updated), 'Europe/Prague', 'd. M. H:mm')]);
    sub.push(row(['Posledních 14 dní', 'Lekcí', 'Minut', 'Otázek', 'Úspěšnost']));
    days.slice().reverse().forEach(function (d) {
      if (d.lessons) row([d.label, d.lessons, Math.round(d.min * 10) / 10, d.q, d.q ? Math.round(d.ok / d.q * 100) + ' %' : '']);
    });
    if (!days.some(function (d) { return d.lessons; })) row(['Žádná lekce za posledních 14 dní']);
    sub.push(row(['Co dělá potíže', 'Romaji', 'Česky', 'Správně', 'Chyb']));
    (sm.weak || []).slice(0, 8).forEach(function (w) { row([w.jp, w.r, w.cz, w.ok, w.bad]); });
    if (!(sm.weak || []).length) row(['Zatím nic – paráda!']);
    sub.push(row(['Vzkazy, nálada a vlastní věty']));
    const jr = recentJournal(['feedback', 'wish', 'workshop'], 8, p.id);
    jr.forEach(function (r) { row([r[0], r[1]]); });
    if (!jr.length) row(['–']);
  });

  sh.getRange(1, 1, out.length, W).setValues(out);
  title.forEach(function (r) {
    sh.getRange(r, 1, 1, W).setFontWeight('bold').setFontSize(r === 1 ? 16 : 13).setBackground('#D9412B').setFontColor('#ffffff');
  });
  sub.forEach(function (r) { sh.getRange(r, 1, 1, W).setFontWeight('bold').setBackground('#F6E7D8').setFontColor('#1F2A44'); });
  sh.getRange(1, 2, out.length, W - 1).setHorizontalAlignment('left');
}

// vrátí funkci pid → posledních n dní (lekce, minuty, otázky, správně)
function lessonDays(n) {
  const tz = 'Europe/Prague';
  const dn = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
  const tmpl = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    tmpl.push({ key: Utilities.formatDate(d, tz, 'yyyy-MM-dd'), label: dn[Number(Utilities.formatDate(d, tz, 'u')) % 7] + ' ' + Utilities.formatDate(d, tz, 'd. M.') });
  }
  const by = {};
  const get = function (pid) {
    if (!by[pid]) {
      const res = tmpl.map(function (t) { return { key: t.key, label: t.label, lessons: 0, min: 0, q: 0, ok: 0 }; });
      const map = {}; res.forEach(function (o) { map[o.key] = o; });
      by[pid] = { res: res, map: map };
    }
    return by[pid];
  };
  const ls = sheet('lessons');
  if (ls.getLastRow() > 1) {
    const start = Math.max(2, ls.getLastRow() - 1500);
    ls.getRange(start, 1, ls.getLastRow() - start + 1, 15).getDisplayValues().forEach(function (r) {
      const o = get(rowPid(r[14])).map[r[1]]; if (!o) return;
      o.lessons++; o.min += Number(r[4]) || 0; o.q += (Number(r[6]) || 0) + (Number(r[7]) || 0); o.ok += Number(r[6]) || 0;
    });
  }
  return function (pid) { return get(pid).res; };
}
function recentJournal(types, n, pid) {
  const sh = sheet('journal');
  if (sh.getLastRow() < 2) return [];
  const start = Math.max(2, sh.getLastRow() - 1500);
  const rows = sh.getRange(start, 1, sh.getLastRow() - start + 1, 6).getDisplayValues()
    .filter(function (r) { return types.indexOf(r[2]) !== -1 && rowPid(r[5]) === pid; });
  return rows.slice(-n).reverse().map(function (r) {
    return [Utilities.formatDate(new Date(r[0]), 'Europe/Prague', 'd. M. H:mm'), r[3]];
  });
}

// ---------------------------------------------------------------------
//  Report pro Clauda (JSON) – GET ?action=report&token=…&days=30[&profile=lumir]
// ---------------------------------------------------------------------
function rowsSince(key, cols, days, dateCol, pid) {
  const sh = sheet(key);
  if (sh.getLastRow() < 2) return [];
  const cutoff = Utilities.formatDate(new Date(Date.now() - days * 864e5), 'Europe/Prague', 'yyyy-MM-dd');
  const start = Math.max(2, sh.getLastRow() - 8000);
  return sh.getRange(start, 1, sh.getLastRow() - start + 1, cols).getDisplayValues()
    .filter(function (r) { return String(r[dateCol]) >= cutoff; })
    .map(function (r) { r[cols - 1] = rowPid(r[cols - 1]); return r; })
    .filter(function (r) { return !pid || r[cols - 1] === pid; });
}
function buildReport(days, pid) {
  const kn = sheet('knowledge');
  const sms = summaries();
  const knowledge = kn.getLastRow() > 1 ? kn.getRange(2, 1, kn.getLastRow() - 1, 12).getDisplayValues()
    .map(function (r) { r[11] = rowPid(r[11]); return r; }).filter(function (r) { return r[0] && (!pid || r[11] === pid); }) : [];
  return {
    ok: true,
    v: SERVER_VERSION,
    generated: new Date().toISOString(),
    days: days,
    profile: pid || 'všichni',
    profiles: listProfiles().map(function (p) { return { id: p.id, name: p.name, hasPin: !!p.pin, created: p.created }; }),
    summaries: sms,
    summary: sms[pid || LEGACY] || {},
    lessonsHeader: SHEETS.lessons[1],
    lessons: rowsSince('lessons', 15, days, 1, pid),
    answersHeader: SHEETS.answers[1],
    answers: rowsSince('answers', 14, days, 1, pid),
    journalHeader: ['Čas', 'Datum', 'Typ', 'Text', 'Detail (JSON)', 'Profil'],
    journal: rowsSince('journal', 6, days, 1, pid).map(function (r) { return r; }),
    knowledgeHeader: SHEETS.knowledge[1],
    knowledge: knowledge,
  };
}
