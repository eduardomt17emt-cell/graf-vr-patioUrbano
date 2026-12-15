// share.js — CÓDIGO DE RETO para compartir una partida
//   Cada partida normal (o infinita) usa una semilla: con ella salen las mismas oleadas, eventos y clima.
//   Al terminar se arma un código de 14 caracteres con la arena, los modificadores, los jefes, la semilla,
//   la oleada y el puntaje. Quien lo escribe juega exactamente esas oleadas y al final ve si superó tu puntaje.
//   Alfabeto sin letras que se confunden (sin I, L, O ni U): al escribir, O cuenta como 0 e I o L como 1.
import { ARENAS } from './config.js';
import { MODS } from './mods.js';

const A32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', VER = 1n;
// [versión 2][arena 3][modificadores 8][jefes 4][semilla 20][oleada 7][puntaje/100 18][comprobación 8] = 70 bits = 14 caracteres
const F = [['ver', 2], ['arena', 3], ['mods', 8], ['bp', 4], ['seed', 20], ['wave', 7], ['score', 18]];
const PAY = F.reduce((n, f) => n + f[1], 0), CHK = 8, LEN = (PAY + CHK) / 5;
export const SEED_BITS = 20;
const check = (v) => { let h = 2166136261; for (let i = 0; i < PAY; i += 8) { h ^= Number((v >> BigInt(i)) & 255n); h = Math.imul(h, 16777619); } return BigInt((h >>> 0) & 255); };

export function encodeRun({ arena, mods, bp, seed, wave, score }) {
  const ai = Math.max(0, ARENAS.findIndex((a) => a.id === arena)), mb = MODS.reduce((m, md, i) => (mods.includes(md.id) ? m | (1 << i) : m), 0);
  const bpb = (bp || [0, 0, 0, 0]).reduce((m, b, i) => (b ? m | (1 << i) : m), 0);
  const val = { ver: VER, arena: BigInt(ai), mods: BigInt(mb), bp: BigInt(bpb), seed: BigInt((seed >>> 0) & ((1 << SEED_BITS) - 1)), wave: BigInt(Math.max(0, Math.min(127, wave | 0))), score: BigInt(Math.max(0, Math.min((1 << 18) - 1, Math.floor((score || 0) / 100)))) };
  let v = 0n, sh = 0n; for (const [k, b] of F) { v |= (val[k] & ((1n << BigInt(b)) - 1n)) << sh; sh += BigInt(b); }
  v |= check(v) << BigInt(PAY);
  let s = ''; for (let i = 0; i < LEN; i++) { s += A32[Number(v & 31n)]; v >>= 5n; }
  return s;
}
export const pretty = (c) => (c || '').replace(/(.{4})(?=.)/g, '$1-');
export const clean = (t) => String(t || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '').split('').filter((ch) => A32.includes(ch)).join('').slice(0, LEN);
export const CODE_LEN = LEN, ALPHABET = A32;

// devuelve los datos del código o null si no es válido
export function decodeRun(text) {
  const c = clean(text); if (c.length !== LEN) return null;
  let v = 0n; for (let i = LEN - 1; i >= 0; i--) v = (v << 5n) | BigInt(A32.indexOf(c[i]));
  const pay = v & ((1n << BigInt(PAY)) - 1n); if (check(pay) !== (v >> BigInt(PAY))) return null;
  const o = {}; let sh = 0n; for (const [k, b] of F) { o[k] = Number((pay >> sh) & ((1n << BigInt(b)) - 1n)); sh += BigInt(b); }
  if (BigInt(o.ver) !== VER || !ARENAS[o.arena]) return null;
  return { code: c, arena: ARENAS[o.arena].id, arenaName: ARENAS[o.arena].name, mods: MODS.filter((m, i) => o.mods & (1 << i)).map((m) => m.id), bp: [0, 1, 2, 3].map((i) => (o.bp >> i) & 1), seed: o.seed, wave: o.wave, score: o.score * 100 };
}

// el último código propio y los resultados de retos jugados (solo en este navegador)
const KEY = 'patioUrbano.codigos';
export function codeStore() { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* sin datos */ } return s && typeof s === 'object' ? { mine: s.mine || null, typed: s.typed || '', played: Array.isArray(s.played) ? s.played : [] } : { mine: null, typed: '', played: [] }; }
export function codeSave(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } }
export const newSeed = () => Math.floor(Math.random() * (1 << SEED_BITS));
