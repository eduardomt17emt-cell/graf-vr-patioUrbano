// defenses.js — DEFENSAS DEL TALLER: se compran con chatarra entre oleadas y se colocan solas cerca de ti.
//   TORRETA  dispara sola al enemigo más cercano que pueda ver (dura 3 oleadas, hasta 3 a la vez)
//   BARRERA  muro de chatarra que frena a las máquinas y para sus disparos (dura 3 oleadas, hasta 4 a la vez)
// Se ponen del lado de las compuertas más cercanas. En realidad mixta las barreras no se ven ni chocan (tu cuarto manda).
import * as THREE from 'three';
import { CFG } from './config.js';
import { R, TAU, clamp } from './util.js';

export const DEFS = {
  turret: { name: 'TORRETA AUTOMÁTICA', short: 'TORRETA', cost: 120, max: 3, waves: 3, desc: 'Dispara sola al enemigo más cercano que vea. Dura 3 oleadas.' },
  barrier: { name: 'BARRERA DE CHATARRA', short: 'BARRERA', cost: 50, max: 4, waves: 3, desc: 'Muro de 3 m que frena a las máquinas y detiene sus disparos. Dura 3 oleadas.' },
  repair: { name: 'REFORZAR DEFENSAS', short: 'REFORZAR', cost: 40, desc: 'Todas tus defensas duran 2 oleadas más.' },
};
const RANGE = 24, FIRE_CD = 0.42, COLOR = [0.35, 1, 0.85];
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3();

export class Defenses {
  constructor(G) {
    this.G = G; this.list = []; this.group = new THREE.Group(); this.group.name = 'defensas'; G.scene.add(this.group);
    const M = (c, m = 0.6, r = 0.45, e = 0) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, emissive: e ? c : 0x000000, emissiveIntensity: e });
    this.mat = { dark: M(0x2a2f38), mid: M(0x5d6672), rust: M(0x7a5a43, 0.5, 0.7), stripe: M(0xf2b632, 0.2, 0.6), glow: M(0x55ffd8, 0, 0.4, 2.2), black: M(0x15171b, 0.3, 0.7) };
    this.geo = {
      base: new THREE.CylinderGeometry(0.42, 0.55, 0.5, 12).translate(0, 0.25, 0), post: new THREE.CylinderGeometry(0.12, 0.16, 0.7, 8).translate(0, 0.85, 0),
      head: new THREE.BoxGeometry(0.5, 0.32, 0.55), barrel: new THREE.CylinderGeometry(0.05, 0.06, 0.6, 8).rotateX(Math.PI / 2).translate(0, 0, -0.45), eye: new THREE.SphereGeometry(0.07, 10, 8).translate(0, 0.04, -0.28),
      wall: new THREE.BoxGeometry(3, 1.1, 0.35).translate(0, 0.55, 0), cap: new THREE.BoxGeometry(3.1, 0.12, 0.45).translate(0, 1.16, 0), band: new THREE.BoxGeometry(3.02, 0.14, 0.37).translate(0, 0.55, 0),
      leg: new THREE.BoxGeometry(0.16, 0.5, 0.8).translate(0, 0.25, 0),
    };
  }

  count(kind) { return this.list.filter((d) => d.kind === kind).length; }
  minCost() { return Math.min(...['turret', 'barrier'].map((k) => (this.count(k) < DEFS[k].max ? DEFS[k].cost : Infinity)), this.list.length ? DEFS.repair.cost : Infinity); }
  canBuy(kind) { const D = DEFS[kind]; if (kind === 'repair') return this.list.length > 0; return this.count(kind) < D.max; }
  buy(kind) {
    const G = this.G, D = DEFS[kind]; if (!this.canBuy(kind) || !(G.scrap >= D.cost)) return false;
    if (kind === 'repair') { for (const d of this.list) d.waves += 2; G.scrap -= D.cost; return true; }
    const spot = this.spot(kind); if (!spot) return false;
    G.scrap -= D.cost; this.add(kind, spot.x, spot.z, spot.rot); return true;
  }

  /* lugar libre a unos metros, del lado de las compuertas más cercanas y lejos de otras defensas */
  spot(kind) {
    const G = this.G, W = G.world, hx = G.head.x, hz = G.head.z, d0 = kind === 'turret' ? 3.2 : 4.6, rad = kind === 'turret' ? 0.9 : 1.7;
    let best = null, bs = -Infinity;
    for (let k = 0; k < 24; k++) for (const d of [d0, d0 + 1.6, d0 + 3.2]) {
      const a = k * TAU / 24, x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d; if (Math.hypot(x, z) > CFG.ARENA_R - 3) continue;
      if (!W.mr && !W.isFree(x, z, rad)) continue; if (this.list.some((o) => Math.hypot(o.x - x, o.z - z) < (o.kind === 'barrier' || kind === 'barrier' ? 3.4 : 2.2))) continue;
      let g = 0; for (const gt of W.gates) { const gx = gt.x - hx, gz = gt.z - hz, gl = Math.hypot(gx, gz) || 1; g = Math.max(g, (Math.cos(a) * gx + Math.sin(a) * gz) / gl * (1 / (1 + gl / 25))); }
      const s = g * 3 - (d - d0) * 0.3 + Math.random() * 0.3; if (s > bs) { bs = s; best = { x, z, rot: Math.atan2(-(x - hx), -(z - hz)) }; }      // la barrera queda de frente a ti (ancho de lado)
    }
    return best;
  }

  add(kind, x, z, rot) {
    const G = this.G, g = new THREE.Group(), m = this.mat, geo = this.geo, mk = (gg, mm) => { const o = new THREE.Mesh(gg, mm); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const d = { kind, x, z, rot, waves: DEFS[kind].waves, g, t: 0, cd: R.range(0, FIRE_CD), shots: 0, yaw: rot, col: null };
    if (kind === 'turret') {
      mk(geo.base, m.dark); mk(geo.post, m.mid); const head = new THREE.Group(); head.position.y = 1.3; g.add(head); d.head = head;
      const hm = new THREE.Mesh(geo.head, m.mid); hm.castShadow = true; head.add(hm); head.add(new THREE.Mesh(geo.barrel, m.dark)); head.add(new THREE.Mesh(geo.eye, m.glow));
      const st = new THREE.Mesh(geo.band, m.stripe); st.scale.set(0.3, 1, 1.5); st.position.y = -0.3; g.add(st);
    } else {
      mk(geo.wall, m.rust); mk(geo.cap, m.dark); mk(geo.band, m.stripe); for (const s of [-1.2, 1.2]) { const l = mk(geo.leg, m.black); l.position.x = s; }
      d.col = { k: 'b', x, z, hx: 1.5, hz: 0.2, rot, h: 1.2, defense: true, onHit: (dmg, p) => { G.fx.sparks(p, 5, { speed: 3, color: [1, 0.75, 0.4], life: 0.3, size: 0.05 }); } };
      G.world.colliders.push(d.col);
    }
    g.position.set(x, -1.4, z); g.rotation.y = rot; this.group.add(g); this.list.push(d);
    G.fx.shockwave(x, z, 2.2, COLOR, 0.5); G.fx.puff(_v.set(x, 0.3, z), 1, 1.2, [0.4, 0.42, 0.45], 0.6); G.audio.play('deploy', { pos: _v, vol: 0.8 });
    return d;
  }
  remove(d, fx = true) {
    const G = this.G; this.group.remove(d.g); const i = this.list.indexOf(d); if (i >= 0) this.list.splice(i, 1);
    if (d.col) { const j = G.world.colliders.indexOf(d.col); if (j >= 0) G.world.colliders.splice(j, 1); }
    if (fx) { G.fx.puff(_v.set(d.x, 0.6, d.z), 1.4, 1.4, [0.35, 0.36, 0.4], 0.8); G.fx.sparks(_v, 14, { speed: 5, color: [1, 0.7, 0.3], life: 0.5, size: 0.06 }); G.audio.play('propHit', { pos: _v, vol: 0.6 }); }
  }
  // al terminar cada oleada se gasta una; cuando llegan a cero se desarman
  waveDone() {
    let gone = 0; for (const d of [...this.list]) { d.waves--; if (d.waves <= 0) { this.remove(d); gone++; } }
    if (gone) this.G.ui.toast('DEFENSAS DESARMADAS', 1.4, gone + (gone === 1 ? ' se acabó' : ' se acabaron') + ' · cómpralas otra vez en el taller');
  }
  reset() { for (const d of [...this.list]) this.remove(d, false); }

  update(dt) {
    const G = this.G, E = G.enemies, playing = G.state === 'playing';
    for (const d of this.list) {
      d.t += dt; const k = clamp(d.t / 0.6, 0, 1); d.g.position.y = -1.4 * (1 - k) * (1 - k);              // sale del piso
      if (d.kind === 'barrier') { d.g.visible = !G.mr; continue; }
      if (!d.head) continue; d.cd -= dt;
      _v.set(d.x, 1.34, d.z);
      const tgt = playing ? E.nearest(_v, RANGE, (e) => e.hittable && !e.dead && !e.isOrb, true) : null;
      if (tgt) { tgt.center(_c); const want = Math.atan2(-(_c.x - d.x), -(_c.z - d.z)); let df = want - d.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); d.yaw += df * Math.min(1, dt * 8); d.head.rotation.y = d.yaw - d.rot;
        if (d.cd <= 0 && Math.abs(df) < 0.25) {
          d.cd = FIRE_CD; d.shots++; const muz = _v.set(d.x - Math.sin(d.yaw) * 0.75, 1.34, d.z - Math.cos(d.yaw) * 0.75); _d.copy(_c).sub(muz).normalize();
          G.bolts.fire(muz, _d, muz.clone(), COLOR, 1, 1, { wid: 'turret', dmg: 12 + 1.1 * Math.min(G.wave, 30), speed: 70, range: RANGE + 4, pierce: 0, noAssist: true, small: true, auto: true });
          G.fx.flare(muz, 0.7, COLOR, 0.06); G.audio.play('turret', { pos: muz, vol: 0.35, pitch: 1.5 });
        }
      } else { d.yaw += dt * 0.6; d.head.rotation.y = d.yaw - d.rot; }                                         // vigila girando despacio (y sigue de ahí al ver un blanco)
    }
  }
}
