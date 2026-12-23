// bossmoves.js — ataques especiales de los jefes. Cada jefe tiene un gestor de "peligros" (Hazards) que mantiene:
//   · zonas en el piso que dañan por segundos (ácido, fuego, plasma, telaraña que además frena),
//   · ondas en anillo que se expanden y que se esquivan por el hueco (o con la esquiva),
//   · rayos giratorios (faro) y rayos del cielo con aviso,
//   · pozos de gravedad que te jalan y explotan.
// Todos avisan antes de dañar (marca roja en el piso, línea fina o carga de luz), así que siempre se pueden evitar.
import * as THREE from 'three';
import { clamp, R, TAU } from './util.js';
import { CFG } from './config.js';

export const AR = CFG.ARENA_R;                                           // radio útil de la arena
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
export const ringClamp = (x, z, r) => { const d = Math.hypot(x, z); return d > r ? [x * r / d, z * r / d] : [x, z]; };
// distancia (en el plano XZ) de un punto a un segmento
function segDistXZ(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); }

/* Anillo de esferas con huecos que se expande a la altura del torso: hay que pasar por un hueco, esquivar o saltar el hueco con el impulso. */
export function orbRing(boss, origin, { n = 28, y = 1.15, sp = 8.5, dmg = 10, color = [0.85, 0.4, 1], r = 0.26, gaps = [], phase = 0, life = 9, tilt = 0, style = 'shard' } = {}) {
  const M = boss.M; let k = 0;
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * TAU; if (gaps.some(([ga, gw]) => Math.abs(angDiff(a, ga)) < gw / 2)) continue;
    _a.set(origin.x, y, origin.z); _b.set(Math.cos(a), tilt, Math.sin(a)).normalize(); if (M.orb(_a, _b, sp, dmg * boss.dm, color, r, { life, style, nofx: true })) k++;
  }
  return k;
}
/* Abanico/ráfaga de esferas teledirigidas: giran hacia ti (se pueden destruir a tiros) */
export function seekers(boss, from, n, { sp = 8, dmg = 11, color = [0.4, 0.85, 1], seek = 1.9, r = 0.3, up = 0.9, spread = 1.4 } = {}) {
  const M = boss.M;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R.range(-0.2, 0.2); _b.set(Math.cos(a) * spread, up + R.range(-0.2, 0.3), Math.sin(a) * spread).normalize();
    M.orb(from, _b, sp, dmg * boss.dm, color, r, { seek, life: 8.5, style: 'rocket', nofx: true });
  }
}

export class Hazards {
  constructor(G, boss) { this.G = G; this.boss = boss; this.list = []; this.mkT = 0; }
  clear() { this.list.length = 0; }
  get busy() { return this.list.length > 0; }

  /* zona persistente en el piso: kind = acid | fire | plasma | web */
  zone(x, z, r, { warn = 0.9, dur = 6, dps = 12, color = [0.55, 1, 0.2], kind = 'acid', slow = false } = {}) {
    this.list.push({ t: 'zone', x, z, r, warn, dur, dps, color, kind, slow, age: 0, tick: 0.25, mk: 0 }); this.G.fx.mark(x, z, r, warn, color);
  }
  /* onda en anillo: daña al cruzarte (salvo por el hueco gap = [ángulo, ancho]); se marca el hueco con una columna verde */
  wave(x, z, { speed = 10, max = 40, dmg = 20, color = [1, 0.6, 0.25], gap = null, width = 1.0, shock = true } = {}) {
    this.list.push({ t: 'wave', x, z, r: 0.5, speed, max, dmg, color, gap, width, hit: false });
    if (shock) this.G.fx.shockwave(x, z, max, color, max / speed);
  }
  /* rayos giratorios (faro). src(out) da el punto de origen; los rayos van horizontales a la altura del torso */
  rays(src, { n = 2, ang0 = 0, spin = 0.8, len = AR * 0.9, warn = 1.2, dur = 4, dmg = 14, color = [1, 0.4, 0.3], hw = 0.22, y = 1.05 } = {}) {
    this.list.push({ t: 'rays', src, n, ang: ang0, spin, len, warn, dur, dmg, color, hw, y, age: 0, hit: 0 });
  }
  /* rayo del cielo: marca roja ahora y golpe tras delay */
  strike(x, z, r, delay, { dmg = 30, color = [0.8, 0.4, 1], mark = [1, 0.25, 0.4] } = {}) {
    this.list.push({ t: 'strike', x, z, r, delay, dmg, color, age: 0 }); this.G.fx.mark(x, z, r, delay, mark);
  }
  /* pozo de gravedad: te jala durante dur segundos y explota (dmg) si sigues cerca */
  well(x, z, r, { dur = 3.2, pull = 8, dmg = 34, color = [0.7, 0.3, 1] } = {}) {
    this.list.push({ t: 'well', x, z, r, dur, pull, dmg, color, age: 0 }); this.G.fx.mark(x, z, r, dur, [0.7, 0.3, 1]);
  }

  update(dt) {
    if (!this.list.length) return; const G = this.G, hd = G.head, dm = this.boss.dm || 1, playing = G.state === 'playing' && G.player.alive;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i]; let done = false;
      if (h.t === 'zone') {
        h.age += dt; const active = h.age >= h.warn, c = h.color;
        if (active) {
          // brillo del piso (se refresca la marca) y partículas según el tipo
          h.mk -= dt; if (h.mk <= 0) { h.mk = 0.45; G.fx.mark(h.x, h.z, h.r, 0.55, c); }
          const n = Math.max(1, Math.round(h.r * dt * 14 + Math.random()));
          for (let k = 0; k < n; k++) {
            const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * h.r * 0.92, px = h.x + Math.cos(a) * d, pz = h.z + Math.sin(a) * d;
            if (h.kind === 'fire') G.fx.add.emit(px, 0.15, pz, R.range(-0.2, 0.2), R.range(1.8, 3.4), R.range(-0.2, 0.2), R.range(0.45, 0.8), 0.55, 0.05, 1, R.range(0.35, 0.6), 0.1, 0.85, -0.5, 1, 1);
            else if (h.kind === 'plasma') G.fx.add.emit(px, 0.15, pz, R.range(-0.4, 0.4), R.range(1.2, 3.0), R.range(-0.4, 0.4), R.range(0.4, 0.8), 0.4, 0.04, 0.55, 0.85, 1, 0.9, -0.3, 1, 1);
            else if (h.kind === 'web') G.fx.add.emit(px, 0.12, pz, 0, 0.3, 0, 0.7, 0.35, 0.1, 0.9, 0.95, 0.9, 0.5, 0, 1, 1);
            else G.fx.add.emit(px, 0.12, pz, R.range(-0.2, 0.2), R.range(0.8, 1.8), R.range(-0.2, 0.2), R.range(0.6, 1.0), 0.32, 0.06, 0.45, 1, 0.15, 0.8, -0.2, 1, 1);
          }
          if (Math.random() < dt * 4) G.fx.puff(_a.set(h.x + R.range(-h.r, h.r) * 0.6, 0.2, h.z + R.range(-h.r, h.r) * 0.6), 0.9, 1.1, h.kind === 'fire' ? [0.25, 0.12, 0.05] : [0.1, 0.25, 0.08], 1.0);
          if (playing && Math.hypot(hd.x - h.x, hd.z - h.z) < h.r) {
            if (h.slow) G.player.mire = Math.max(G.player.mire || 0, 0.45);
            h.tick -= dt; if (h.tick <= 0 && h.dps > 0) { h.tick = 0.5; G.player.hurt(h.dps * 0.5 * dm, _a.set(h.x, 0.3, h.z)); }
          }
        } else if (Math.random() < dt * 14) G.fx.add.emit(h.x + R.range(-h.r, h.r) * 0.7, 0.2, h.z + R.range(-h.r, h.r) * 0.7, 0, 1.2, 0, 0.4, 0.2, 0.02, c[0], c[1], c[2], 0.7, 0, 1, 1);
        if (h.age > h.warn + h.dur) done = true;
      } else if (h.t === 'wave') {
        h.r += h.speed * dt; const c = h.color, a = Math.random() * TAU;
        G.fx.add.emit(h.x + Math.cos(a) * h.r, 0.35, h.z + Math.sin(a) * h.r, 0, 2.4, 0, 0.35, 0.55, 0.04, c[0], c[1], c[2], 0.85, 0, 1, 1);
        if (h.gap) { const ga = h.gap[0], gx = h.x + Math.cos(ga) * h.r, gz = h.z + Math.sin(ga) * h.r; G.fx.streaks.add(gx, 0.05, gz, gx, 5.5, gz, 0.1, 0.35, 1, 0.5, 0.7, 1, 1); }
        if (!h.hit && playing) {
          const d = Math.hypot(hd.x - h.x, hd.z - h.z);
          if (Math.abs(d - h.r) < h.width) {
            h.hit = true; const ang = Math.atan2(hd.z - h.z, hd.x - h.x);
            if (!(h.gap && Math.abs(angDiff(ang, h.gap[0])) < h.gap[1] / 2)) { G.player.hurt(h.dmg * dm, _a.set(h.x + Math.cos(ang) * h.r, 0.3, h.z + Math.sin(ang) * h.r)); G.rig.position.x += Math.cos(ang) * 1.4; G.rig.position.z += Math.sin(ang) * 1.4; }
          }
        }
        if (h.r > h.max) done = true;
      } else if (h.t === 'rays') {
        h.age += dt; const live = h.age >= h.warn, c = h.color; if (live) h.ang += h.spin * dt; h.src(_a); const ox = _a.x, oy = _a.y, oz = _a.z;
        for (let k = 0; k < h.n; k++) {
          const a = h.ang + (k * TAU) / h.n, ex = ox + Math.cos(a) * h.len, ez = oz + Math.sin(a) * h.len;
          if (!live) G.fx.streaks.add(ox, h.y, oz, ex, h.y, ez, 0.03, 1, 0.3, 0.3, 0.55, 1, 1);
          else {
            G.fx.streaks.add(ox, h.y, oz, ex, h.y, ez, h.hw * 1.7, c[0], c[1], c[2], 0.35, 1, 1); G.fx.streaks.add(ox, h.y, oz, ex, h.y, ez, h.hw * 0.55, 1, 1, 1, 0.95, 1, 1);
            if (Math.random() < dt * 22) { const t = Math.random() * h.len; G.fx.sparks(_b.set(ox + Math.cos(a) * t, h.y, oz + Math.sin(a) * t), 3, { speed: 3, color: c, size: 0.06, life: 0.35, grav: 4 }); }
            if (playing && segDistXZ(hd.x, hd.z, ox, oz, ex, ez) < h.hw + 0.55 && h.age - h.hit > 0.4) { h.hit = h.age; G.player.hurt(h.dmg * dm, _b.set(ox, 1, oz)); }
          }
        }
        if (live) G.fx.flare(_a.set(ox, h.y, oz), 2.2, c, 0.05, 3);
        if (h.age > h.warn + h.dur) done = true;
      } else if (h.t === 'strike') {
        h.age += dt; if (h.age >= h.delay) {
          const x = h.x, z = h.z, c = h.color, kd = clamp(Math.hypot(hd.x - x, hd.z - z) / 6, 0.3, 1); _a.set(x, 0.3, z); G.fx.explosion(_a, 0.9, { color: c, shake: 0.4 }); G.audio.play('strike', { pos: _a, vol: 0.9 });   // 5.4: kd: si cae junto a ti, menos destello (no blanquea la vista)
          G.fx.streaks.add(x, 0.1, z, x + R.range(-0.6, 0.6), 70, z + R.range(-0.6, 0.6), 0.55 * kd, c[0], c[1], c[2], 0.5, 1, 1); G.fx.streaks.add(x, 0.1, z, x, 70, z, 0.18 * kd, 1, 1, 1, 0.8, 1, 1); G.fx.flare(_b.set(x, 3, z), 7 * kd, c, 0.18, 3);
          if (playing && Math.hypot(hd.x - x, hd.z - z) < h.r + 0.25) G.player.hurt(h.dmg * dm, _a); G.physics.shove(_a, 4, 8); done = true;
        }
      } else if (h.t === 'well') {
        h.age += dt; const k = h.age / h.dur, c = h.color, d = Math.hypot(hd.x - h.x, hd.z - h.z);
        // espiral de partículas que cae al centro
        for (let j = 0; j < 3; j++) { const a = Math.random() * TAU + h.age * 3, rr = h.r * (0.5 + 0.5 * Math.random()); G.fx.add.emit(h.x + Math.cos(a) * rr, 0.4 + Math.random() * 1.6, h.z + Math.sin(a) * rr, -Math.cos(a) * rr * 1.3 - Math.sin(a) * 3.4, 0, -Math.sin(a) * rr * 1.3 + Math.cos(a) * 3.4, 0.55, 0.35, 0.05, c[0], c[1], c[2], 0.9, 0, 1, 1); }
        G.fx.flare(_a.set(h.x, 1.4, h.z), 1.2 + 4 * k, c, 0.06, 3); G.fx.streaks.add(h.x, 0.1, h.z, h.x, 9 * k + 2, h.z, 0.12 + 0.2 * k, c[0], c[1], c[2], 0.55, 1, 1);
        if (playing && d < h.r * 1.6 && d > 0.8) { const ps = h.pull * 0.5 * (0.4 + 0.6 * k) * dt / d; G.rig.position.x -= (hd.x - h.x) * ps; G.rig.position.z -= (hd.z - h.z) * ps; }
        if (h.age >= h.dur) {
          _a.set(h.x, 0.6, h.z); G.fx.explosion(_a, 1.7, { color: c, shake: 0.7 }); G.fx.shockwave(h.x, h.z, h.r * 1.15, c, 0.5); G.audio.play('bigBoom', { pos: _a, vol: 1 });
          if (playing && d < h.r) { G.player.hurt(h.dmg * dm * clamp(1.15 - d / (h.r * 1.2), 0.45, 1), _a); G.rig.position.x += (hd.x - h.x) / (d || 1) * 1.8; G.rig.position.z += (hd.z - h.z) / (d || 1) * 1.8; } G.physics.shove(_a, h.r, 9); done = true;
        }
      }
      if (done) this.list.splice(i, 1);
    }
  }
}
