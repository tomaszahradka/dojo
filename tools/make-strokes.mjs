// Vygeneruje js/strokes.js: pořadí a směr tahů pro každý znak z KANA.
// Zdroj: KanjiVG (https://kanjivg.tagaini.net), © Ulrich Apel, licence CC BY-SA 3.0.
//   node tools/make-strokes.mjs
// Každý tah = lomená čára bodů [x, y] v rozsahu 0–109 (souřadnice KanjiVG), od začátku ke konci tahu.
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const CACHE = path.join(os.tmpdir(), 'dojo-kanjivg');
fs.mkdirSync(CACHE, { recursive: true });

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8') + '\n;globalThis.K=Object.keys(KANA);', ctx);
const chars = ctx.K;

async function svgOf(ch) {
  const hex = ch.codePointAt(0).toString(16).padStart(5, '0');
  const file = path.join(CACHE, `${hex}.svg`);
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  const r = await fetch(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex}.svg`);
  if (!r.ok) throw new Error(`KanjiVG ${r.status} pro ${ch}`);
  const t = await r.text();
  fs.writeFileSync(file, t);
  return t;
}

// Jednoduchý převod SVG cesty (M, L, C, S, Z – velká i malá) na body.
function pathPoints(d) {
  const toks = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g);
  const pts = [];
  let i = 0, cmd = '', x = 0, y = 0, cx2 = 0, cy2 = 0, sx = 0, sy = 0;
  const num = () => Number(toks[i++]);
  const cubic = (x1, y1, x2, y2, x3, y3) => {
    const n = 16;
    for (let k = 1; k <= n; k++) {
      const t = k / n, u = 1 - t;
      pts.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    cx2 = x2; cy2 = y2; x = x3; y = y3;
  };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': x = ox + num(); y = oy + num(); sx = x; sy = y; pts.push([x, y]); cx2 = x; cy2 = y; cmd = rel ? 'l' : 'L'; break;
      case 'L': x = ox + num(); y = oy + num(); pts.push([x, y]); cx2 = x; cy2 = y; break;
      case 'C': { const a = [num(), num(), num(), num(), num(), num()]; cubic(ox + a[0], oy + a[1], ox + a[2], oy + a[3], ox + a[4], oy + a[5]); break; }
      case 'S': { const a = [num(), num(), num(), num()]; cubic(2 * x - cx2, 2 * y - cy2, ox + a[0], oy + a[1], ox + a[2], oy + a[3]); break; }
      case 'Z': x = sx; y = sy; pts.push([x, y]); break;
      default: throw new Error(`Neznámý příkaz ${cmd} v ${d}`);
    }
  }
  return pts;
}

// Převzorkovat na body po ~2,5 jednotkách, ať jsou tahy lehké a animace plynulá.
function resample(pts, step = 2.5) {
  const out = [pts[0]];
  let carry = 0;
  for (let k = 1; k < pts.length; k++) {
    let [ax, ay] = pts[k - 1];
    const [bx, by] = pts[k];
    let seg = Math.hypot(bx - ax, by - ay);
    while (carry + seg >= step) {
      const t = (step - carry) / seg;
      ax += (bx - ax) * t; ay += (by - ay) * t;
      out.push([ax, ay]);
      seg = Math.hypot(bx - ax, by - ay); carry = 0;
    }
    carry += seg;
  }
  const last = pts[pts.length - 1], end = out[out.length - 1];
  if (Math.hypot(last[0] - end[0], last[1] - end[1]) > 0.5) out.push(last);
  return out.map(([a, b]) => [Math.round(a * 10) / 10, Math.round(b * 10) / 10]);
}

const data = {};
for (const ch of chars) {
  const svg = await svgOf(ch);
  // tahy jsou <path id="kvg:XXXXX-sN" d="..."> v pořadí psaní
  const strokes = [...svg.matchAll(/<path[^>]*id="kvg:[0-9a-f]+-s(\d+)"[^>]*d="([^"]+)"/g)]
    .sort((a, b) => a[1] - b[1]).map((m) => resample(pathPoints(m[2])));
  if (!strokes.length) throw new Error(`Žádné tahy pro ${ch}`);
  data[ch] = strokes;
}
fs.writeFileSync(path.join(ROOT, 'js/strokes.js'),
  `// Generováno: node tools/make-strokes.mjs. Needitovat ručně.\n// Tahy znaků z KanjiVG (https://kanjivg.tagaini.net), © Ulrich Apel, CC BY-SA 3.0. Souřadnice 0–109.\nconst KANA_STROKES = ${JSON.stringify(data)};\n`);
const size = fs.statSync(path.join(ROOT, 'js/strokes.js')).size;
console.log(`Hotovo: ${Object.keys(data).length} znaků, ${(size / 1024).toFixed(0)} kB.`);
console.log(Object.entries(data).map(([k, v]) => `${k}${v.length}`).join(' '));
