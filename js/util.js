// util.js — utilidades matemáticas y de azar compartidas por todos los módulos
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const deg = (d) => d * Math.PI / 180;

// Generador pseudoaleatorio con semilla (mulberry32): mismo escenario en cada partida
export function seeded(seed) {
  let a = seed >>> 0;
  const f = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

// Gravedad del momento (el evento GRAVEDAD BAJA la baja): la leen chispas, escombros, granadas, objetos y botín
export const GRAV = { k: 1 };

// Azar "de partida" (no determinista)
export const R = {
  f: () => Math.random(),
  range: (lo, hi) => lo + (hi - lo) * Math.random(),
  int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * Math.random()),
  pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
  chance: (p) => Math.random() < p,
  sign: () => (Math.random() < 0.5 ? -1 : 1),
};

// Punto de la circunferencia: ángulo 0 = norte (-Z), positivo hacia el este (+X)
export function polar(angDeg, radius) {
  const a = deg(angDeg);
  return [Math.sin(a) * radius, -Math.cos(a) * radius];
}

// Pool genérico de objetos reutilizables (evita crear basura en cada disparo)
export class Pool {
  constructor(factory, size) {
    this.items = []; this.free = [];
    for (let i = 0; i < size; i++) { const o = factory(i); o._pi = i; this.items.push(o); this.free.push(i); }
  }
  get() { const i = this.free.pop(); return i === undefined ? null : this.items[i]; }
  release(o) { this.free.push(o._pi); }
}

// Pequeño emisor de eventos
export class Emitter {
  constructor() { this.m = new Map(); }
  on(n, f) { (this.m.get(n) || this.m.set(n, []).get(n)).push(f); return this; }
  emit(n, ...a) { const l = this.m.get(n); if (l) for (const f of l) f(...a); }
}

// Solapamiento de huellas 2D del escenario: círculo {k:'c',x,z,r} o caja {k:'b',x,z,hx,hz,rot}. Devuelve > 0 si se tocan (con margen).
export function shapeOverlap(a, b, margin = 0) {
  if (a.k === 'c' && b.k === 'c') return a.r + b.r + margin - Math.hypot(a.x - b.x, a.z - b.z);
  if (a.k === 'c' || b.k === 'c') {
    const ci = a.k === 'c' ? a : b, bx = a.k === 'c' ? b : a, cs = Math.cos(bx.rot), sn = Math.sin(bx.rot), dx = ci.x - bx.x, dz = ci.z - bx.z;
    const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, cx = Math.max(-bx.hx, Math.min(bx.hx, lx)), cz = Math.max(-bx.hz, Math.min(bx.hz, lz));
    return ci.r + margin - Math.hypot(lx - cx, lz - cz);
  }
  const corners = (c) => { const cs = Math.cos(c.rot), sn = Math.sin(c.rot); return [[-c.hx, -c.hz], [c.hx, -c.hz], [c.hx, c.hz], [-c.hx, c.hz]].map(([lx, lz]) => [c.x + lx * cs + lz * sn, c.z - lx * sn + lz * cs]); };
  const axes = (c) => { const cs = Math.cos(c.rot), sn = Math.sin(c.rot); return [[cs, -sn], [sn, cs]]; };
  const proj = (pts, ax) => { let lo = 1e9, hi = -1e9; for (const p of pts) { const d = p[0] * ax[0] + p[1] * ax[1]; if (d < lo) lo = d; if (d > hi) hi = d; } return [lo, hi]; };
  const pa = corners(a), pb = corners(b); let pen = 1e9;
  for (const ax of [...axes(a), ...axes(b)]) { const [a0, a1] = proj(pa, ax), [b0, b1] = proj(pb, ax); const o = Math.min(a1, b1 + margin) - Math.max(a0, b0 - margin); if (o <= 0) return -1; pen = Math.min(pen, o); }
  return pen;
}

// "TITÁN" -> "Titán" (para que la voz no deletree las mayúsculas)
export const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1).toLowerCase() : '');
