// Kontrola obsahu: node tools/validate.mjs
// – každé slovo smí obsahovat jen znaky z lekcí <= jeho lekce
// – každá věta se skládá jen ze slov z lekcí <= její lekce a z částic
// – ID jsou unikátní
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../js/data.js', import.meta.url), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.D={KANA,UNITS,WORDS,SENTENCES,PARTICLES,TIPS,CARDS,WORKSHOP,WORLD,BELTS,STORIES};', ctx);
const { KANA, UNITS, WORDS, SENTENCES, PARTICLES, TIPS, CARDS, WORKSHOP, WORLD, BELTS, STORIES } = ctx.D;

let errors = 0;
const err = (m) => { errors++; console.log('✗ ' + m); };

const kanaUnit = {};
for (const u of UNITS) for (const k of u.kana) {
  if (!KANA[k]) err(`Lekce ${u.n}: znak ${k} chybí v KANA`);
  if (kanaUnit[k]) err(`Znak ${k} je ve dvou lekcích`);
  kanaUnit[k] = u.n;
}
const ids = new Set();
const byJp = {};
for (const w of WORDS) {
  if (ids.has(w.id)) err(`Duplicitní id slova ${w.id}`);
  ids.add(w.id);
  if (byJp[w.jp]) err(`Duplicitní slovo ${w.jp}`);
  byJp[w.jp] = w;
  for (const ch of w.jp) {
    if (!kanaUnit[ch]) err(`Slovo ${w.jp}: znak ${ch} není v žádné lekci`);
    else if (kanaUnit[ch] > w.u) err(`Slovo ${w.jp} (lekce ${w.u}) používá ${ch} z lekce ${kanaUnit[ch]}`);
  }
}
const sids = new Set();
for (const s of SENTENCES) {
  if (sids.has(s.id)) err(`Duplicitní id věty ${s.id}`);
  sids.add(s.id);
  if (s.tip && !TIPS[s.tip]) err(`Věta ${s.id}: neznámý tip ${s.tip}`);
  for (const p of s.p) {
    if (PARTICLES[p]) continue;
    const w = byJp[p];
    if (!w) err(`Věta ${s.id}: část ${p} není ve slovníku`);
    else if (w.u > s.u) err(`Věta ${s.id} (lekce ${s.u}) používá ${p} z lekce ${w.u}`);
  }
}
const cardIds = new Set(CARDS.map((c) => c.id));
for (const u of UNITS) if (!cardIds.has(u.card)) err(`Lekce ${u.n}: neznámá karta ${u.card}`);
if (!cardIds.has(WORLD.boss)) err('Neznámá karta bosse');
for (const t of WORKSHOP) if (!WORDS.find((w) => w.id === t.need)) err(`Dílna ${t.id}: neznámé slovo ${t.need}`);
// příběhy: jen slova z lekcí <= u + částice; pásky: existující karta, příběh a lekce
const storyIds = new Set();
for (const st of STORIES) {
  if (storyIds.has(st.id)) err(`Duplicitní příběh ${st.id}`);
  storyIds.add(st.id);
  if (!st.panels.length || !st.q.length) err(`Příběh ${st.id}: chybí panely nebo otázky`);
  st.panels.forEach((pn, i) => {
    if (!pn.cz) err(`Příběh ${st.id}, panel ${i + 1}: chybí překlad`);
    for (const p of pn.p) {
      if (PARTICLES[p]) continue;
      const w = byJp[p];
      if (!w) err(`Příběh ${st.id}, panel ${i + 1}: ${p} není ve slovníku`);
      else if (w.u > st.u) err(`Příběh ${st.id} (po lekci ${st.u}) používá ${p} z lekce ${w.u}`);
    }
  });
  st.q.forEach((q, i) => { if (!q.o || q.o.length < 2) err(`Příběh ${st.id}, otázka ${i + 1}: málo možností`); });
}
for (const b of BELTS) {
  if (!cardIds.has(b.card)) err(`Pásek ${b.id}: neznámá karta ${b.card}`);
  if (b.story && !storyIds.has(b.story)) err(`Pásek ${b.id}: neznámý příběh ${b.story}`);
  if (!UNITS.find((u) => u.n === b.n)) err(`Pásek ${b.id}: neznámá lekce ${b.n}`);
}

console.log(`Znaků: ${Object.keys(kanaUnit).length}, slov: ${WORDS.length}, vět: ${SENTENCES.length}, karet: ${CARDS.length}, příběhů: ${STORIES.length}, pásků: ${BELTS.length}`);
for (const u of UNITS) {
  console.log(`  Lekce ${u.n}: ${u.kana.length} znaků, ${WORDS.filter((w) => w.u === u.n).length} slov, ${SENTENCES.filter((s) => s.u === u.n).length} vět`);
}
console.log(errors ? `\n${errors} chyb` : '\nVše v pořádku ✓');
process.exit(errors ? 1 : 0);
