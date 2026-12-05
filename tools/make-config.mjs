// Vytvoří js/config.js – adresa Google skriptu + tajný token zašifrované PINem.
// Použití:  node tools/make-config.mjs
//  – čte private/config.local.json  { "pin": "1234", "endpoint": "https://script.google.com/...", "token": "..." }
//  – bez PINu se appka neodemkne a adresu tabulky nikdo nezjistí.
import fs from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const cfgPath = new URL('../private/config.local.json', import.meta.url);
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
if (!/^\d{4}$/.test(cfg.pin)) throw new Error('PIN musí mít 4 číslice');

const iter = 150000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(cfg.pin), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const plain = JSON.stringify({ endpoint: cfg.endpoint || '', token: cfg.token || '' });
const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)));
const b64 = (u) => Buffer.from(u).toString('base64');

const out = `// Vygenerováno: node tools/make-config.mjs – NEUPRAVUJ ručně.\nwindow.ENC_CONFIG = ${JSON.stringify({ iter, salt: b64(salt), iv: b64(iv), data: b64(data) })};\n`;
fs.writeFileSync(new URL('../js/config.js', import.meta.url), out);
console.log('js/config.js vytvořen' + (cfg.endpoint ? ' (se synchronizací)' : ' (zatím bez synchronizace)'));
