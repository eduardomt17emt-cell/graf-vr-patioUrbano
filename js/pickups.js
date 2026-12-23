// pickups.js — recolectables que sueltan los enemigos: vida, refrigerante, escudo y energía de tiempo bala.
// Un InstancedMesh por tipo + halos con billboards (muy pocas llamadas de dibujo). Se atraen hacia el jugador.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { Billboards } from './billboards.js';
import { clamp, R, TAU, GRAV } from './util.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _h = new THREE.Vector3();

const TYPES = {
  health:  { glow: [0.25, 1, 0.45], label: '+VIDA', col: '#6dff8d' },
  coolant: { glow: [0.3, 0.9, 1], label: 'REFRIGERANTE', col: '#7fe9ff' },
  shield:  { glow: [0.35, 0.55, 1], label: '+ESCUDO', col: '#7aa2ff' },
  energy:  { glow: [0.8, 0.4, 1], label: '+TIEMPO BALA', col: '#cf8dff' },
  scrap:   { glow: [1, 0.72, 0.25], label: 'CHATARRA', col: '#ffcf6a', cap: 40, small: true },      // se gasta en el TALLER entre oleadas
  ammo:    { glow: [1, 0.85, 0.3], label: '+MUNICIÓN', col: '#ffd84a' },
  core:    { glow: [1, 0.3, 0.62], label: '¡SOBRECARGA!', col: '#ff6aa8', cap: 4 },       // 5.4: núcleo de élite: +30 % de daño y menos calor 8 s
};
const CAP = 10;
// chatarra que suelta cada enemigo
const SCRAP = { medusa: 3, mine: 2, turret: 6, brute: 9, leaper: 4, medic: 6, guardian: 9, sniper: 6, artillery: 9, boss: 60, swarm: 6, phantom: 7, thief: 6 };

function mk(parts) {
  const gs = parts.map(([geo, pal, x = 0, y = 0, z = 0]) => { let g = geo.clone(); g.translate(x, y, z); TX.paint(g, pal); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; });
  return mergeGeometries(gs, false);
}
function geometry(kind) {
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  if (kind === 'health') return mk([[B(0.34, 0.34, 0.14), 'white'], [B(0.1, 0.26, 0.16), 'green'], [B(0.26, 0.1, 0.16), 'green']]);
  if (kind === 'coolant') return mk([[new THREE.CylinderGeometry(0.1, 0.1, 0.3, 12), 'eyeCyan'], [new THREE.CylinderGeometry(0.115, 0.115, 0.05, 12), 'metalLight', 0, 0.16, 0], [new THREE.CylinderGeometry(0.115, 0.115, 0.05, 12), 'metalLight', 0, -0.16, 0], [new THREE.TorusGeometry(0.17, 0.012, 6, 20).rotateX(Math.PI / 2), 'neon']]);
  if (kind === 'shield') return mk([[new THREE.OctahedronGeometry(0.2, 0), 'blue'], [new THREE.TorusGeometry(0.26, 0.014, 6, 24).rotateX(Math.PI / 2), 'neon']]);
  if (kind === 'scrap') { const teeth = []; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; teeth.push([new THREE.BoxGeometry(0.05, 0.05, 0.06).rotateZ(a), 'metalLight', Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0]); } return mk([[new THREE.TorusGeometry(0.1, 0.035, 6, 16), 'metalLight'], [new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8).rotateX(Math.PI / 2), 'yellow'], ...teeth]); }
  if (kind === 'core') return mk([[new THREE.OctahedronGeometry(0.19, 0), 'pink'], [new THREE.TorusGeometry(0.26, 0.02, 6, 24), 'gold'], [new THREE.TorusGeometry(0.26, 0.02, 6, 24).rotateY(Math.PI / 2), 'gold']]);
  if (kind === 'ammo') return mk([[B(0.3, 0.2, 0.2), 'green'], [B(0.32, 0.05, 0.21), 'yellow'], [new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), 'yellow', -0.07, 0.17, 0], [new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), 'yellow', 0.07, 0.17, 0]]);
  return mk([[new THREE.IcosahedronGeometry(0.17, 0), 'purple'], [new THREE.TorusGeometry(0.25, 0.012, 6, 24), 'pink']]);
}

export class Pickups {
  constructor(G) {
    this.G = G; this.items = []; this.kinds = {};
    const tot = Object.values(TYPES).reduce((s, t) => s + (t.cap || CAP), 0); this.glow = new Billboards(tot + 4, { renderOrder: 12 }); G.scene.add(this.glow.mesh);
    for (const k of Object.keys(TYPES)) {
      const im = new THREE.InstancedMesh(geometry(k), G.world.palMat, TYPES[k].cap || CAP); im.castShadow = !TYPES[k].small; im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.scene.add(im);
      this.kinds[k] = { im, n: 0, glowBase: -1 };
    }
    this.pool = []; let gi = 0;
    for (const k of Object.keys(TYPES)) for (let i = 0; i < (TYPES[k].cap || CAP); i++) { const g = this.glow.add(0, -200, 0, 0, 0, 0, 0, 0, 0); this.pool.push({ k, idx: i, g, on: false }); gi++; }
    this.clear();
  }

  clear() { for (const it of this.items) this._hide(it); this.items.length = 0; this._rebuild(); }
  _hide(it) { this.glow.set(it.slot.g, 0, -200, 0, 0, 0, 0, 0, 0, 0); it.slot.on = false; }

  // Suelta objetos al morir un enemigo
  drop(e, p) {
    const G = this.G, hpLow = 1 - G.player.hp / G.player.hpMax;
    // chatarra (siempre): repartida en 1–6 piezas
    let sc = (SCRAP[e.type] || 2) * (e.elite ? 2 : 1) * (e.weak ? 0.34 : 1) * (e.mini ? 8 : 1) * (G.scrapMult || 1); sc = Math.max(1, Math.round(sc)); const pieces = Math.min(6, Math.max(1, Math.round(sc / 4)));
    for (let k = 0; k < pieces; k++) this.spawn('scrap', p, Math.round(sc / pieces) || 1);
    if (e.type === 'boss') { for (const k of ['health', 'health', 'shield', 'coolant', 'energy', 'ammo']) this.spawn(k, p); return; }
    if (e.mini) { for (const k of ['health', 'shield', 'energy', 'coolant']) this.spawn(k, p); if (G.weapons.hasAmmoWeapons()) this.spawn('ammo', p); return; }          // MINI JEFE: premio asegurado
    if (e.weak) return;
    if (G.weapons.hasAmmoWeapons() && Math.random() < 0.05 * ({ brute: 3, guardian: 3, artillery: 3, turret: 2, sniper: 2 }[e.type] || 1) * G.perks.luck) this.spawn('ammo', p);
    let pr = { health: 0.07 + hpLow * 0.2, coolant: 0.08, shield: 0.05 + (G.player.shield < 20 ? 0.03 : 0), energy: 0.08 };
    const mul = { brute: 3.2, guardian: 3.4, artillery: 3.2, turret: 2.2, sniper: 2.4, medic: 2.2, leaper: 1.3, mine: 0.8, swarm: 1.8, phantom: 2.2, thief: 2.6 }[e.type] || 1;
    for (const k of Object.keys(pr)) if (R.f() < pr[k] * mul * G.perks.luck) this.spawn(k, p);
  }

  spawn(kind, p, value = 1) {
    if (kind === 'health' && this.G.mods && this.G.mods.has('nomed')) { kind = 'scrap'; value = 6; }             // modificador SIN BOTIQUINES: chatarra en su lugar
    const slots = this.pool.filter((s) => s.k === kind && !s.on);
    if (!slots.length) { if (kind === 'scrap') { this.G.scrap += value; this.G.scrapEarned = (this.G.scrapEarned || 0) + value; } return; }                       // sin espacio: la chatarra se suma directo
    const slot = slots[0]; slot.on = true;
    const it = { kind, slot, value, x: p.x, y: Math.max(0.5, p.y), z: p.z, vx: R.range(-1.6, 1.6), vy: R.range(2.2, 4), vz: R.range(-1.6, 1.6), age: 0, life: kind === 'scrap' ? 24 : 16, spin: R.range(0, TAU) };
    this.items.push(it); this._rebuild();
  }

  _rebuild() { for (const k in this.kinds) this.kinds[k].n = 0; for (const it of this.items) { const K = this.kinds[it.kind]; it.i = K.n++; } for (const k in this.kinds) this.kinds[k].im.count = this.kinds[k].n; }

  collect(it) {
    const G = this.G, t = TYPES[it.kind], P = G.player; _h.set(it.x, it.y + 0.2, it.z);
    if (it.kind === 'health') { P.heal(28); G.audio.play('heal', { vol: 0.9 }); }
    else if (it.kind === 'coolant') { G.weapons.coolDown(); G.audio.play('vent', { vol: 0.7 }); }
    else if (it.kind === 'shield') { P.addShield(45); G.audio.play('pickup', { vol: 0.9 }); }
    else if (it.kind === 'scrap') { G.scrap += it.value; G.scrapEarned = (G.scrapEarned || 0) + it.value; G.audio.play('scrap', { vol: 0.6 }); G.fx.popup('+' + it.value, _h, t.col, 0.6); this._hide(it); it.dead = true; G.input.hapticBoth(0.15, 25); return; }
    else if (it.kind === 'core') { P.overT = 8; G.audio.play('pickup', { vol: 1, pitch: 0.8 }); G.ui.flash('#ff4f9a', 0.18); G.ui.toast('¡SOBRECARGA!', 1.4, '+30% de daño y menos calor durante 8 s'); }
    else if (it.kind === 'ammo') { const got = G.weapons.ammoBox(); G.audio.play('equip', { vol: 0.8 }); if (!got) G.weapons.coolDown(); }
    else { P.energy = Math.min(100, P.energy + 55); G.audio.play('pickup', { vol: 0.9, pitch: 1.3 }); }
    G.fx.popup(t.label, _h, t.col, 0.85); G.fx.ring(_h, 0.2, 1.6, t.glow, 0.4); G.fx.sparks(_h, 10, { speed: 3, color: t.glow, size: 0.05, life: 0.5, grav: 0 });
    G.input.hapticBoth(0.35, 60); this._hide(it); it.dead = true;
  }

  // al terminar la oleada, la chatarra que quedó en el piso vuela hacia ti
  vacuum() { for (const it of this.items) if (it.kind === 'scrap') it.vac = true; }
  update(dt, time) {
    const G = this.G, head = G.head, hands = G.input.vr ? G.input.hands : null; let changed = false;
    for (const it of this.items) {
      if (it.vac && !it.dead) { const dx = head.x - it.x, dy = head.y - 0.5 - it.y, dz = head.z - it.z, d = Math.hypot(dx, dy, dz) || 1, sp = Math.min(d, 28 * dt); it.x += dx / d * sp; it.y += dy / d * sp; it.z += dz / d * sp; it.age = Math.max(it.age, 1); }
      it.age += dt; it.life -= dt;
      if (it.age < 0.9 || it.y > 0.62) {                                    // caída con rebote
        it.vy -= 9.8 * GRAV.k * dt; it.x += it.vx * dt; it.z += it.vz * dt; it.y += it.vy * dt;
        if (it.y < 0.55) { it.y = 0.55; it.vy = Math.abs(it.vy) * 0.35; it.vx *= 0.6; it.vz *= 0.6; if (it.vy < 0.6) it.vy = 0; }
      }
      const base = it.y + (it.age > 0.9 ? Math.sin(time * 2.4 + it.spin) * 0.08 : 0);
      // atracción hacia el jugador
      const dx = head.x - it.x, dz = head.z - it.z, dy = (head.y - 0.5) - it.y, d = Math.hypot(dx, dy, dz);
      const MR = 4.2 * G.perks.magnet; if (it.age > 0.6 && d < MR && G.player.alive) { const sp = (1 - d / MR) * 9 + 1 + (G.perks.magnet > 1 ? 4 : 0); it.x += dx / d * sp * dt; it.z += dz / d * sp * dt; it.y += dy / d * sp * dt * 0.8; }
      let take = d < 0.85 && it.age > 0.45;
      if (!take && hands) for (const H of hands) if (H.present && Math.hypot(H.pos.x - it.x, H.pos.y - it.y, H.pos.z - it.z) < 0.4) take = true;
      if (take && G.player.alive) { this.collect(it); changed = true; continue; }
      if (it.life <= 0) { this._hide(it); it.dead = true; changed = true; continue; }
      const K = this.kinds[it.kind], blink = it.life < 3.2 && Math.sin(time * 22) > 0 ? 0.0 : 1.0, sc = (blink ? 1 : 0.0) * clamp(it.age * 5, 0, 1) * (it.kind === 'scrap' ? 0.8 + 0.08 * Math.min(4, it.value) : 1);
      _e.set(Math.sin(time * 1.3 + it.spin) * 0.25, time * 1.8 + it.spin, 0); _q.setFromEuler(_e); _p.set(it.x, base, it.z); _s.set(sc, sc, sc); _m.compose(_p, _q, _s);
      K.im.setMatrixAt(it.i, _m); const c = TYPES[it.kind].glow;
      this.glow.set(it.slot.g, it.x, base, it.z, (it.kind === 'scrap' ? 0.4 : 0.62) * sc, c[0], c[1], c[2], 0.75 + 0.2 * Math.sin(time * 5 + it.spin), 0);
    }
    if (changed) { this.items = this.items.filter((i) => !i.dead); this._rebuild(); }
    for (const k in this.kinds) this.kinds[k].im.instanceMatrix.needsUpdate = true;
    this.glow.update(time);
  }
}
