// Vygeneruje nahrávky výslovnosti pomocí lokálního VOICEVOX enginu.
//   1) spusť engine:  <složka-enginu>/run --host 127.0.0.1 --port 50021
//   2) node tools/make-audio.mjs            (jen chybějící nahrávky)
//      node tools/make-audio.mjs --all      (přegenerovat všechno)
// Výstup: audio/<hash>.m4a a js/audio.js (seznam hashů, které appka zná).
// Hash = FNV-1a z textu bez mezer – stejná funkce je v app.js (audioKey).
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const ENGINE = process.env.VOICEVOX || 'http://127.0.0.1:50021';
const SPEAKER = Number(process.env.SPEAKER || 31); // 31 = No.7 (読み聞かせ) – klidný dospělý hlas
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = path.join(ROOT, 'audio');
// Kredit vyžadovaný podmínkami VOICEVOX: v appce je „VOICEVOX:No.7“ (Nastavení → Japonský hlas).
const ALL = process.argv.includes('--all');

const src = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.D={KANA,WORDS,SENTENCES,CARDS,WORKSHOP,STORIES};', ctx);
const { KANA, WORDS, SENTENCES, CARDS, WORKSHOP, STORIES } = ctx.D;

export const norm = (t) => String(t).replace(/[\s　]/g, '');
export function audioKey(t) {
  let h = 0x811c9dc5;
  for (const ch of norm(t)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

// Všechno, co appka může vyslovit.
const texts = new Set();
Object.keys(KANA).forEach((k) => texts.add(k));
WORDS.forEach((w) => texts.add(w.jp));
SENTENCES.forEach((s) => texts.add(s.p.join('')));
CARDS.forEach((c) => c.j && texts.add(c.j));
STORIES.forEach((st) => st.panels.forEach((pn) => texts.add(pn.p.join(''))));
for (const t of WORKSHOP) {
  for (const w of WORDS) {
    if (!t.cats.includes(w.c) || (t.needKam && !w.kam)) continue;
    texts.add(t.p.map((p) => (p === '[X]' ? w.jp : p)).join(''));
  }
}
['こんにちは。わたしは キコ です。いっしょに がんばろう!', 'こんにちは。ありがとう。'].forEach((t) => texts.add(t));

const list = [...texts].map(norm).filter(Boolean);
const keys = new Map();
for (const t of list) {
  const k = audioKey(t);
  if (keys.has(k) && keys.get(k) !== t) throw new Error(`Kolize hashe: ${t} / ${keys.get(k)}`);
  keys.set(k, t);
}
if (process.argv.includes('--list')) { console.log(`${keys.size} textů`); process.exit(0); }

// Ruční výslovnost tam, kde engine čte špatně (zápis AquesTalk: ' = přízvuk, / = hranice slov).
// Kontrola: porovnej napsané s q.kana (viz tools/make-audio.mjs --check).
const OVERRIDE = {
  'ぼくはたたかう': "ボ'クワ/タタカ'ウ", // engine čte „tatakaa“
};
const KATA = (s) => s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
async function synth(text) {
  const single = !!KANA[text];
  // Samotný znak posíláme jako katakanu, jinak engine čte は jako „wa“ a へ jako „e“ (jako částice).
  const q = await fetch(`${ENGINE}/audio_query?speaker=${SPEAKER}&text=${encodeURIComponent(single ? KATA(text) : text)}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query ${q.status} pro ${text}`);
  const query = await q.json();
  if (OVERRIDE[text]) {
    const a = await fetch(`${ENGINE}/accent_phrases?speaker=${SPEAKER}&is_kana=true&text=${encodeURIComponent(OVERRIDE[text])}`, { method: 'POST' });
    if (!a.ok) throw new Error(`accent_phrases ${a.status} pro ${text}`);
    query.accent_phrases = await a.json();
  }
  query.speedScale = single ? 0.85 : 0.92;
  query.prePhonemeLength = 0.08;
  query.postPhonemeLength = 0.12;
  query.outputSamplingRate = 24000;
  query.outputStereo = false;
  const s = await fetch(`${ENGINE}/synthesis?speaker=${SPEAKER}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query),
  });
  if (!s.ok) throw new Error(`synthesis ${s.status} pro ${text}`);
  return Buffer.from(await s.arrayBuffer());
}

try { await fetch(`${ENGINE}/version`); } catch (e) {
  console.error(`VOICEVOX engine neběží na ${ENGINE}. Spusť ho:  <složka-enginu>/run --port 50021`);
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dojo-audio-'));
let made = 0;
for (const [k, t] of keys) {
  const file = path.join(OUT, `${k}.m4a`);
  if (!ALL && fs.existsSync(file)) continue;
  const wav = path.join(tmp, `${k}.wav`);
  fs.writeFileSync(wav, await synth(t));
  // Každou nahrávku zesílíme na stejnou špičku (−3 dB): samotné znaky i věty jsou stejně hlasité.
  let peak = 0;
  try { peak = Number(/max_volume: (-?[\d.]+) dB/.exec(execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "${wav}" -af volumedetect -f null - 2>&1`], { encoding: 'utf8' }))[1]); } catch (e) { peak = -3; }
  const norm = path.join(tmp, `${k}.n.wav`);
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-af', `volume=${(-3 - peak).toFixed(1)}dB`, norm]);
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '40000', norm, file]);
  made++;
  if (made % 25 === 0) console.log(`… ${made}`);
}
// smazat nahrávky, které už nic nepoužívá
for (const f of fs.readdirSync(OUT)) {
  if (f.endsWith('.m4a') && !keys.has(f.slice(0, -4))) fs.unlinkSync(path.join(OUT, f));
}
fs.writeFileSync(path.join(ROOT, 'js/audio.js'),
  `// Generováno: node tools/make-audio.mjs (VOICEVOX:No.7). Needitovat ručně.\nconst AUDIO_KEYS = ${JSON.stringify([...keys.keys()].sort())};\n`);
const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`Hotovo: ${keys.size} nahrávek (${made} nových), ${(size / 1e6).toFixed(1)} MB.`);
