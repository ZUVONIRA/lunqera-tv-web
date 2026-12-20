// Playlist per Website – gemeinsame Verschlüsselung für App und Website.
// Die Website verwendet eine Kopie dieser Datei (website/webupload.js) – bei Änderungen beide anpassen.

export const UPLOAD_API = 'https://lunqera-upload.lunqera.workers.dev';

const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

export const normMac = (m) => String(m || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 12).replace(/(..)(?=.)/g, '$1:');

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (buf) => {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function sha256Hex(text) {
  return hex(await subtle().digest('SHA-256', enc.encode(text)));
}

/** Anmelde-Hash aus MAC + Geräteschlüssel (der Schlüssel selbst verlässt nie das Gerät/den Browser). */
export function authHash(mac, key) {
  return sha256Hex(`lq|${normMac(mac)}|${String(key).replace(/\D/g, '')}`);
}

// Inhalte: Jedes Gerät hat ein eigenes RSA-Schlüsselpaar. Der private Teil bleibt nicht exportierbar in der App,
// der Server kennt nur den öffentlichen. Die Website verschlüsselt jede Playlist mit einem neuen AES-256-Schlüssel und
// verpackt diesen für das Gerät. Der sechsstellige Geräteschlüssel dient nur der Anmeldung, nicht der Verschlüsselung.
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
const aad = (mac) => enc.encode(`lunqera-upload-v2|${normMac(mac)}`);

/** Schlüsselpaar des Geräts erzeugen. pub = öffentlicher Teil (SPKI, Base64). */
export async function createDeviceKeys() {
  const pair = await subtle().generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, false, ['encrypt', 'decrypt']);
  return { priv: pair.privateKey, pub: b64(await subtle().exportKey('spki', pair.publicKey)) };
}

/** Kurzer Prüfwert des öffentlichen Schlüssels – steht im QR-Code der App, damit ihn niemand unterwegs austauschen kann. */
export async function fingerprint(pub) {
  return (await sha256Hex(`lq-pub|${pub}`)).slice(0, 32);
}

export async function encryptPayload(mac, pub, obj) {
  const g = globalThis.crypto;
  const raw = g.getRandomValues(new Uint8Array(32));
  const iv = g.getRandomValues(new Uint8Array(12));
  const key = await subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: aad(mac) }, key, enc.encode(JSON.stringify(obj)));
  const k = await subtle().encrypt(RSA, await subtle().importKey('spki', unb64(pub), RSA, false, ['encrypt']), raw);
  return { v: 2, iv: b64(iv), ct: b64(ct), k: b64(k) };
}

export async function decryptPayload(mac, priv, data) {
  const raw = await subtle().decrypt(RSA, priv, unb64(data.k));
  const key = await subtle().importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: unb64(data.iv), additionalData: aad(mac) }, key, unb64(data.ct));
  return JSON.parse(dec.decode(pt));
}

export function randomKey() {
  const n = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(n).padStart(6, '0');
}

export function randomSecret() {
  return hex(globalThis.crypto.getRandomValues(new Uint8Array(32)));
}

/**
 * Grosse Dateien (M3U): mit eigenem AES-256-Schlüssel verschlüsseln, ohne Umweg über Base64.
 * data = 12 Bytes IV + Geheimtext; fk reist im verschlüsselten Eintrag (encryptPayload) mit.
 */
export async function encryptBytes(data) {
  const raw = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, await subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt']), data));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return { data: out, fk: b64(raw) };
}

export async function decryptBytes(fk, data) {
  const key = await subtle().importKey('raw', unb64(fk), 'AES-GCM', false, ['decrypt']);
  return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12)));
}

/** Text → gzip (falls der Browser es kann). */
export async function packText(text) {
  const raw = enc.encode(text);
  if (typeof CompressionStream === 'undefined') return { data: raw, gz: false };
  const s = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
  return { data: new Uint8Array(await new Response(s).arrayBuffer()), gz: true };
}

export async function unpackText(data, gz) {
  if (!gz) return dec.decode(data);
  if (typeof DecompressionStream === 'undefined') throw new Error('gzip not supported');
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** Grösste M3U-Datei: entpackt 50 MB (Schutz für den Speicher am TV), verschlüsselt 4 MB (kostenloser Zwischenspeicher). */
export const MAX_M3U_TEXT = 50 * 1024 * 1024;
export const MAX_M3U_BLOB = 4 * 1024 * 1024;

/** Bytes einer Datei lesen: UTF-8, sonst westeuropäisch. Gibt '' zurück, wenn es keine Senderliste ist. */
export function readM3U(data) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(data); } catch { text = new TextDecoder('windows-1252').decode(data); }
  // Einzelner HLS-Stream statt Senderliste
  if (/^#EXT-X-(TARGETDURATION|STREAM-INF)/m.test(text)) return '';
  return /^\s*#EXTINF:/m.test(text) && /^\s*[a-z][a-z0-9+.-]*:\/\//im.test(text) ? text : '';
}
