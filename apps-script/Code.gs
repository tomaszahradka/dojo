/**
 * Lumírovo dojo – příjem dat do Google tabulky.
 * Vlož do Rozšíření → Apps Script v tabulce, nahraď TOKEN a nasaď jako webovou aplikaci
 * (Spustit jako: Já, Přístup: Kdokoli). Návod je v NAVOD.md.
 *
 * Listy:
 *   Přehled   – srozumitelný přehled pro rodiče (přepisuje se při každé synchronizaci)
 *   Lekce     – jedna řádka = jedna lekce
 *   Odpovědi  – každá odpověď (pro analýzu)
 *   Deník     – vzkazy, nálada, otevření appky, karty, chyby…
 *   Znalosti  – aktuální stav každého znaku / slova / věty
 *   Stav      – kompletní záloha pokroku (JSON)
 */
const TOKEN = 'SEM_VLOZ_TOKEN';

const SHEETS = {
  lessons: ['Lekce', ['Začátek', 'Datum', 'Režim', 'Lekce č.', 'Minut', 'Otázek', 'Správně', 'Chyb', 'Úspěšnost %', 'Nové věci', 'Dokončeno', 'Ukončeno u', 'Chyby v', 'ID lekce']],
  answers: ['Odpovědi', ['Čas', 'Datum', 'ID lekce', 'Režim', 'Lekce č.', 'Položka', 'Cvičení', 'Správně', 'Sekund', 'Nápověda', 'Opakování', 'Odpověděl', 'Mělo být']],
  journal: ['Deník', ['Čas', 'Datum', 'Typ', 'Text', 'Detail (JSON)']],
  knowledge: ['Znalosti', ['ID', 'Typ', 'Japonsky', 'Romaji', 'Česky', 'Lekce', 'Úroveň (0–7)', 'Správně', 'Chyb', 'Naposledy', 'Další opakování']],
  state: ['Stav', ['Aktualizováno', 'Část', 'JSON']],
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== TOKEN) return json({ ok: false, error: 'bad token' });
    const props = PropertiesService.getScriptProperties();
    const seen = JSON.parse(props.getProperty('batches') || '[]');
    if (seen.indexOf(body.batchId) === -1) {
      writeEvents(body.events || []);
      seen.push(body.batchId);
      props.setProperty('batches', JSON.stringify(seen.slice(-200)));
    }
    if (body.state) saveState(body.state);
    if (body.summary) {
      const lite = Object.assign({}, body.summary); delete lite.items;
      props.setProperty('summary', JSON.stringify(lite).slice(0, 8500));
      writeKnowledge(body.summary.items || []);
      writeDashboard(body.summary);
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.token !== TOKEN) return json({ ok: false, error: 'bad token' });
  if (p.action === 'state') return json({ ok: true, state: loadState() });
  if (p.action === 'report') return json(buildReport(Number(p.days || 30)));
  return json({ ok: true, pong: new Date().toISOString() });
}

// ---------------------------------------------------------------------
function sheet(key) {
  const [name, header] = SHEETS[key];
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#F6E7D8');
    sh.setFrozenRows(1);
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

function writeEvents(events) {
  const L = [], A = [], J = [];
  events.forEach(function (ev) {
    if (ev.type === 'answer') {
      A.push([txt(ev.ts), txt(ev.date), ev.lesson, ev.mode, ev.unit, ev.item, ev.ex, ev.ok, Math.round((ev.ms || 0) / 100) / 10, ev.hint, ev.retry, txt(ev.given), txt(ev.expected)]);
    } else if (ev.type === 'lesson') {
      L.push([txt(ev.start), txt(ev.date), modeName(ev.mode), ev.unit, Math.round((ev.ms || 0) / 6000) / 10, ev.total, ev.correct, ev.wrong, ev.accuracy, ev.newItems, ev.completed ? 'ano' : 'NE', txt(ev.quitAt), ev.mistakes, ev.lesson]);
    } else {
      J.push([txt(ev.ts), txt(ev.date), ev.type, txt(journalText(ev)), txt(JSON.stringify(ev).slice(0, 2000))]);
    }
  });
  append('answers', A);
  append('lessons', L);
  append('journal', J);
}
function modeName(m) { return { unit: 'lekce', review: 'trénink', boss: 'zkouška' }[m] || m; }
function journalText(ev) {
  switch (ev.type) {
    case 'feedback': return ['', '😕', '🙂', '😃'][ev.mood || 0] + ' ' + (ev.text || '');
    case 'wish': return '💬 ' + ev.text;
    case 'workshop': return '🧩 ' + ev.jp + ' = ' + ev.cz;
    case 'card': return '🎴 nová karta: ' + ev.card;
    case 'unit_done': return '✅ dokončena lekce ' + ev.unit;
    case 'trace': return '✍️ obtahování ' + ev.kana + ' – ' + ev.score + ' %';
    case 'draw': return '🎨 kreslení: ' + ev.guesses;
    case 'open': return '📱 otevřel appku';
    case 'session': return '⏱️ ' + Math.round((ev.ms || 0) / 60000) + ' min v appce';
    case 'error': return '⚠️ chyba: ' + ev.msg;
    case 'buy': return '🏮 koupil vzhled ' + ev.theme;
    default: return ev.type;
  }
}

function saveState(state) {
  const sh = sheet('state');
  const s = JSON.stringify(state);
  const parts = [];
  for (let i = 0; i < s.length; i += 45000) parts.push(s.slice(i, i + 45000));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
  const now = new Date().toISOString();
  sh.getRange(2, 1, parts.length, 3).setValues(parts.map(function (p, i) { return [now, i + 1, p]; }));
}
function loadState() {
  const sh = sheet('state');
  if (sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().filter(function (r) { return r[2]; });
  rows.sort(function (a, b) { return a[1] - b[1]; });
  try { return JSON.parse(rows.map(function (r) { return r[2]; }).join('')); } catch (e) { return null; }
}

function writeKnowledge(items) {
  const sh = sheet('knowledge');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 11).clearContent();
  if (!items.length) return;
  const typ = { k: 'znak', w: 'slovo', s: 'věta' };
  const rows = items.map(function (r) { const x = r.slice(); x[1] = typ[x[1]] || x[1]; return x; });
  rows.sort(function (a, b) { return a[5] - b[5] || a[6] - b[6]; });
  sh.getRange(2, 1, rows.length, 11).setValues(rows);
}

// ---------------------------------------------------------------------
//  Přehled pro rodiče
// ---------------------------------------------------------------------
function writeDashboard(sm) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName('Přehled');
  if (!sh) { sh = ss.insertSheet('Přehled', 0); }
  sh.clear();
  sh.setColumnWidth(1, 300); sh.setColumnWidths(2, 6, 110);

  const days = lastDays(14);
  const week = days.slice(-7);
  const sum = function (arr, f) { return arr.reduce(function (a, d) { return a + d[f]; }, 0); };
  const wkQ = sum(week, 'q'), wkOk = sum(week, 'ok');
  const W = 5;
  const out = [];
  const title = [];
  const row = function (a) { const r = a.slice(); while (r.length < W) r.push(''); out.push(r); return out.length; };
  title.push(row(['🏯 ' + (sm.name || 'Lumír') + 'ovo dojo – přehled']));
  row(['Aktualizováno: ' + Utilities.formatDate(new Date(sm.updated), 'Europe/Prague', 'd. M. yyyy H:mm')]);
  row(['']);
  title.push(row(['📅 Tento týden (posledních 7 dní)']));
  row(['Dní s tréninkem', week.filter(function (d) { return d.lessons > 0; }).length + ' z 7']);
  row(['Minut učení', Math.round(sum(week, 'min'))]);
  row(['Lekcí', sum(week, 'lessons')]);
  row(['Úspěšnost odpovědí', wkQ ? Math.round(wkOk / wkQ * 100) + ' %' : '–']);
  row(['Dní v řadě (aktuálně)', sm.streak]);
  row(['']);
  title.push(row(['🧭 Kde je']));
  row(['Aktuální lekce', sm.currentUnit + '. ' + sm.currentUnitTitle + ' (' + sm.currentUnitProgress + ' %)']);
  row(['Dokončené lekce', sm.unitsDone + ' z ' + sm.unitsTotal + (sm.bossDone ? ' + závěrečná zkouška ✅' : '')]);
  row(['Znaky hiragany (zná / pevně umí)', sm.kanaIntroduced + ' / ' + sm.kanaMastered + ' z ' + sm.kanaTotal]);
  row(['Slovíčka (zná / pevně umí)', sm.wordsIntroduced + ' / ' + sm.wordsMastered + ' z ' + sm.wordsTotal]);
  row(['Věty', sm.sentencesIntroduced + ' z ' + sm.sentencesTotal]);
  row(['Hodnost / XP / mince', sm.rank + ' / ' + sm.xp + ' / ' + sm.coins]);
  row(['Karet ve sbírce', sm.cards + ' z ' + sm.cardsTotal]);
  row(['Celkem: lekcí / minut / tréninkových dní', sm.lessons + ' / ' + sm.minutes + ' / ' + sm.trainingDays]);
  row(['Čeká na zopakování', sm.dueNow]);
  row(['']);
  title.push(row(['📊 Posledních 14 dní', 'Lekcí', 'Minut', 'Otázek', 'Úspěšnost']));
  days.slice().reverse().forEach(function (d) {
    row([d.label, d.lessons, Math.round(d.min * 10) / 10, d.q, d.q ? Math.round(d.ok / d.q * 100) + ' %' : '']);
  });
  row(['']);
  title.push(row(['🤔 Co mu dělá potíže', 'Romaji', 'Česky', 'Správně', 'Chyb']));
  (sm.weak || []).slice(0, 8).forEach(function (w) { row([w.jp, w.r, w.cz, w.ok, w.bad]); });
  if (!(sm.weak || []).length) row(['Zatím nic – paráda!']);
  row(['']);
  title.push(row(['💬 Poslední vzkazy, nálada a vlastní věty']));
  recentJournal(['feedback', 'wish', 'workshop'], 12).forEach(function (r) { row([r[0], r[1]]); });

  sh.getRange(1, 1, out.length, W).setValues(out);
  sh.getRange(1, 1).setFontSize(16);
  title.forEach(function (r) {
    sh.getRange(r, 1, 1, W).setFontWeight('bold').setBackground(r === 1 ? '#D9412B' : '#F6E7D8').setFontColor(r === 1 ? '#ffffff' : '#1F2A44');
  });
  sh.getRange(1, 2, out.length, W - 1).setHorizontalAlignment('left');
}

function lastDays(n) {
  const tz = 'Europe/Prague';
  const map = {};
  const res = [];
  const dn = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const key = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    const wd = Number(Utilities.formatDate(d, tz, 'u')) % 7;
    const o = { key: key, label: dn[wd] + ' ' + Utilities.formatDate(d, tz, 'd. M.'), lessons: 0, min: 0, q: 0, ok: 0 };
    map[key] = o; res.push(o);
  }
  const ls = sheet('lessons');
  if (ls.getLastRow() > 1) {
    const start = Math.max(2, ls.getLastRow() - 400);
    ls.getRange(start, 1, ls.getLastRow() - start + 1, 9).getDisplayValues().forEach(function (r) {
      const o = map[r[1]]; if (!o) return;
      o.lessons++; o.min += Number(r[4]) || 0; o.q += (Number(r[6]) || 0) + (Number(r[7]) || 0); o.ok += Number(r[6]) || 0;
    });
  }
  return res;
}
function recentJournal(types, n) {
  const sh = sheet('journal');
  if (sh.getLastRow() < 2) return [];
  const start = Math.max(2, sh.getLastRow() - 500);
  const rows = sh.getRange(start, 1, sh.getLastRow() - start + 1, 4).getDisplayValues()
    .filter(function (r) { return types.indexOf(r[2]) !== -1; });
  return rows.slice(-n).reverse().map(function (r) {
    return [Utilities.formatDate(new Date(r[0]), 'Europe/Prague', 'd. M. H:mm'), r[3]];
  });
}

// ---------------------------------------------------------------------
//  Report pro Clauda (JSON) – GET ?action=report&token=…&days=30
// ---------------------------------------------------------------------
function rowsSince(key, cols, days, dateCol) {
  const sh = sheet(key);
  if (sh.getLastRow() < 2) return [];
  const cutoff = Utilities.formatDate(new Date(Date.now() - days * 864e5), 'Europe/Prague', 'yyyy-MM-dd');
  const start = Math.max(2, sh.getLastRow() - 5000);
  return sh.getRange(start, 1, sh.getLastRow() - start + 1, cols).getDisplayValues()
    .filter(function (r) { return String(r[dateCol]) >= cutoff; });
}
function buildReport(days) {
  const props = PropertiesService.getScriptProperties();
  const kn = sheet('knowledge');
  return {
    ok: true,
    generated: new Date().toISOString(),
    days: days,
    summary: JSON.parse(props.getProperty('summary') || '{}'),
    lessonsHeader: SHEETS.lessons[1],
    lessons: rowsSince('lessons', 14, days, 1),
    answersHeader: SHEETS.answers[1],
    answers: rowsSince('answers', 13, days, 1),
    journalHeader: SHEETS.journal[1],
    journal: rowsSince('journal', 4, days, 1),
    knowledgeHeader: SHEETS.knowledge[1],
    knowledge: kn.getLastRow() > 1 ? kn.getRange(2, 1, kn.getLastRow() - 1, 11).getDisplayValues() : [],
  };
}
