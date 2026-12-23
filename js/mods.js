// mods.js — MODIFICADORES DE PARTIDA y RETO SEMANAL
//   Los modificadores no son niveles de dificultad: cambian las reglas y cada uno multiplica los puntos
//   (los que ayudan bajan el multiplicador, los que complican lo suben). Se eligen antes de jugar.
//   El reto semanal usa 2 modificadores y las mismas oleadas (mismos enemigos en el mismo orden, eventos, clima y jefes)
//   para todos durante la semana; su tabla se guarda solo en este dispositivo.

export const MODS = [
  { id: 'bighead', name: 'CABEZONES', desc: 'Las máquinas llevan una cabeza enorme: es mucho más fácil acertar críticos.', x: 0.85 },
  { id: 'shotgun', name: 'SOLO ESCOPETA', desc: 'Solo tienes la escopeta, en las dos manos y con munición sin límite.', x: 1.3 },
  { id: 'fast', name: 'ENEMIGOS RÁPIDOS', desc: 'Todas las máquinas se mueven y atacan 35% más rápido.', x: 1.4 },
  { id: 'nohud', name: 'SIN HUD', desc: 'Sin vida, puntaje, radar ni calor en pantalla (la mira se queda).', x: 1.25 },
  { id: 'lowgrav', name: 'GRAVEDAD BAJA', desc: 'Toda la partida con gravedad baja: objetos, granadas y botín flotan.', x: 1.1 },
  { id: 'glass', name: 'CAÑÓN DE CRISTAL', desc: 'Haces 50% más daño, pero recibes el doble.', x: 1.35 },
  { id: 'armored', name: 'BLINDADOS', desc: 'Las máquinas tienen 60% más vida (los jefes, 30%).', x: 1.4 },
  { id: 'nomed', name: 'SIN BOTIQUINES', desc: 'Nadie suelta vida y no hay botiquines en el escenario.', x: 1.3 },
  // 5.3
  { id: 'elites', name: 'ÉLITES', desc: 'Desde la oleada 3 muchos más élites (hasta 4 a la vez).', x: 1.35 },
  { id: 'storm', name: 'TORMENTA', desc: 'Caen rayos cerca de ti: sal de los círculos (también les pegan a las máquinas).', x: 1.2 },
  { id: 'giants', name: 'GIGANTES', desc: 'Todas las máquinas son un 25% más grandes y aguantan 30% más.', x: 1.25 },
  { id: 'precise', name: 'PUNTERÍA', desc: 'Solo los puntos débiles hacen daño completo: un tiro al cuerpo hace menos de la mitad.', x: 1.3 },
  { id: 'chain', name: 'REACCIÓN EN CADENA', desc: 'Toda máquina estalla al morir: la explosión daña a las de al lado… y a ti si estás cerca.', x: 1.15 },
  { id: 'dark', name: 'OSCURIDAD', desc: 'Apagón toda la partida: solo tu linterna y los ojos de las máquinas.', x: 1.2 },
];
export const MOD_BY = Object.fromEntries(MODS.map((m) => [m.id, m]));
export const modMult = (ids) => Math.round([...ids].reduce((k, id) => k * (MOD_BY[id] ? MOD_BY[id].x : 1), 1) * 100) / 100;
export const modNames = (ids) => [...ids].map((id) => (MOD_BY[id] ? MOD_BY[id].name : id)).join(' · ');

// azar con semilla (mulberry32)
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// ejecuta fn con Math.random sustituido por un azar con semilla (así R.*, que usa Math.random, también queda fijo)
export function withSeed(seed, fn) {
  const old = Math.random; Math.random = seeded(seed);
  try { return fn(); } finally { Math.random = old; }
}

// semana ISO (lunes a domingo) en la hora local del jugador
export function isoWeek(d = new Date()) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()), day = (t.getDay() + 6) % 7; t.setDate(t.getDate() - day + 3);
  const y = t.getFullYear(), f = new Date(y, 0, 4), w = 1 + Math.round(((t - f) / 864e5 - 3 + ((f.getDay() + 6) % 7)) / 7);
  return { y, w, id: y + '-S' + String(w).padStart(2, '0') };
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// el reto de esta semana: semilla y 2 modificadores (sin repetir; nunca dos que ayuden)
export function weekly(d = new Date()) {
  const wk = isoWeek(d), seed = hash('patio-urbano-' + wk.id), rnd = seeded(seed), pool = MODS.map((m) => m.id), mods = [];
  while (mods.length < 2) { const id = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; if (MOD_BY[id].x < 1 && mods.some((m) => MOD_BY[m].x < 1)) continue; mods.push(id); }
  // lunes y domingo de esta semana, para mostrarlos
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()), day = (t.getDay() + 6) % 7, mon = new Date(t); mon.setDate(t.getDate() - day); const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  const f = (x) => x.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  return { id: wk.id, week: wk.w, seed, mods, range: f(mon) + ' – ' + f(sun) };
}

// tabla del reto semanal: solo en este dispositivo, se vacía cuando cambia la semana
const WKEY = 'patioUrbano.weekly';
export function weeklyBoard(id) {
  let b = null; try { b = JSON.parse(localStorage.getItem(WKEY)); } catch (e) { /* sin datos */ }
  return b && b.id === id && Array.isArray(b.list) ? b : { id, list: [] };
}
export function weeklySubmit(id, entry) {
  const b = weeklyBoard(id); b.list.push(entry); b.list.sort((p, q) => q.s - p.s); b.list = b.list.slice(0, 10);
  try { localStorage.setItem(WKEY, JSON.stringify(b)); } catch (e) { /* sin almacenamiento */ }
  const i = b.list.indexOf(entry); return i >= 0 ? i + 1 : 0;
}
