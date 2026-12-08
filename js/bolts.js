// bolts.js — balas de plasma que VUELAN: cada disparo es un proyectil con cabeza luminosa y estela.
// Se mueve en cada cuadro (con "tiempo bala" incluido: se ven avanzar despacio) y revisa su tramo contra el escenario,
// los enemigos y los objetos. Ayuda de puntería: si la mira pasa cerca de un enemigo en movimiento, la bala "lleva ventaja"
// y apunta a donde estará cuando llegue (así se siente justo aunque ya no sea un rayo instantáneo).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { CFG } from './config.js';
import { Billboards } from './billboards.js';
import { R } from './util.js';

const MAX = 56, TRAIL = 9.0, GRACE = 0.9, FADE = 0.11;
const dmgOk = (e) => !e.dead;
const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _r = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

export class Bolts {
  constructor(G) {
    this.G = G; this.pool = []; this._wo = {}; this._so = {};
    for (let i = 0; i < MAX; i++) this.pool.push({ i, live: false, dying: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(), ignore: new Set(), color: [1, 1, 1], speed: 0, travel: 0, grace: 0, pierce: 0, dmg: 0, hand: 0, dust: 0, fresh: false });
    this.bb = new Billboards(MAX * 2 + 4, { renderOrder: 18 }); G.scene.add(this.bb.mesh);
    for (let i = 0; i < MAX * 2 + 4; i++) this.bb.add(0, -200, 0, 0, 0, 0, 0, 0, i & 1);
    this.flying = 0;
  }

  clear() {
    for (const b of this.pool) { b.live = false; b.dying = 0; this.hide(b); }
    this.flying = 0; this.G.fx.streaks.clear(); this.G.fx.streaks.flush();
  }
  hide(b) { this.bb.set(b.i * 2, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.bb.set(b.i * 2 + 1, 0, -200, 0, 0, 0, 0, 0, 0, 1); }

  /* ───────── disparo ─────────
     o, d : rayo de la mira (cámara en PC, mano en VR) con la dispersión ya aplicada; muz : boca del arma; color: [r,g,b] */
  fire(o, d, muz, color, hand, dmgScale = 1) {
    const G = this.G, W = G.weapons, vr = G.renderer.xr.isPresenting, E = G.enemies, speed = CFG.BULLET_SPEED;
    let b = this.pool.find((x) => !x.live && x.dying <= 0); if (!b) b = this.pool.find((x) => !x.live); if (!b) return false;
    // 1) qué hay en la mira
    let tw = G.world.raycast(o, d, CFG.RANGE, this._so); if (tw < 0) tw = -1;
    const cone = (vr ? 0.26 : 0.15), he = E.raycast(o, d, tw >= 0 ? tw : CFG.RANGE, null, cone);
    // 2) punto al que viaja la bala
    if (he) {
      const c = he.c, e = he.e, mag = vr ? 0.55 : 0.78;
      _r.copy(o).addScaledVector(d, he.t).sub(c).multiplyScalar(mag);                  // desvío de la mira respecto al centro (se acerca un poco: ayuda)
      _t.copy(c).add(_r); let T = _t.distanceTo(muz) / speed;                           // punto con ventaja (2 iteraciones)
      if (e.vw) for (let k = 0; k < 2; k++) { _t.copy(c).add(_r).addScaledVector(e.vw, T); T = _t.distanceTo(muz) / speed; }
      _d.copy(_t).sub(muz);
    } else if (vr) _d.copy(d);
    else { const T = tw >= 0 ? Math.max(tw, 3.5) : 70; _t.copy(o).addScaledVector(d, T); _d.copy(_t).sub(muz); }       // PC: converge en la mira
    if (_d.lengthSq() < 1e-6) _d.copy(d); _d.normalize();
    // 3) despega
    b.live = true; b.dying = 0; b.fresh = true; b.pos.copy(muz); b.dir.copy(_d); b.ignore.clear(); b.color = color; b.speed = speed; b.travel = 0; b.dust = 0;
    b.pierce = W.pierce; b.dmg = CFG.DMG * W.dmgMult * dmgScale; b.hand = hand; b.big = W.pierce > 0 || W.explosive > 0; b.wid = 'pistol';
    b.grace = (tw < 0 || tw > GRACE + 0.6) ? GRACE : 0;                                 // el primer tramo no choca con lo que esté pegado al jugador
    this.flying++;
    return true;
  }

  /* ───────── mira láser (VR): una línea tenue desde la boca del arma hasta lo primero que toque, con un punto ───────── */
  sight(i, o, d, color, k = 1) {
    const G = this.G; let t = G.world.raycast(o, d, 45, this._so); if (t < 0) t = 45;
    const he = G.enemies.raycast(o, d, t, null, 0); if (he) t = Math.min(t, he.t);
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, a = (he ? 0.5 : 0.3) * k;
    G.fx.streaks.add(o.x, o.y, o.z, x, y, z, 0.0032, color[0], color[1], color[2], a, 1, 1);
    const j = MAX * 2 + i * 2; this.bb.set(j, x, y, z, 0.035 + 0.006 * t, color[0], color[1], color[2], 0.75 * k, 0); this.bb.set(j + 1, x, y, z, 0.012 + 0.0025 * t, 1, 1, 1, 0.9 * k, 1);
  }
  hideSight(i) { const j = MAX * 2 + i * 2; this.bb.set(j, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.bb.set(j + 1, 0, -200, 0, 0, 0, 0, 0, 0, 1); }

  /* ───────── cada cuadro ───────── */
  update(gdt) {
    const G = this.G, S = G.fx.streaks; let n = 0;
    for (const b of this.pool) {
      if (!b.live) continue;
      if (b.dying > 0) {                                                               // la estela se acorta contra el punto de impacto
        b.dying -= gdt; const k = Math.max(0, b.dying / FADE);
        if (b.dying <= 0) { b.live = false; this.hide(b); this.flying--; continue; }
        this.draw(b, TRAIL * k * 0.55, k, true); n++; continue;
      }
      if (b.fresh) b.fresh = false;                                                    // primer cuadro: se dibuja en la boca del arma
      else if (gdt > 0 && !this.step(b, b.speed * gdt)) { if (b.dying <= 0) { b.live = false; this.hide(b); this.flying--; continue; } }
      this.draw(b, Math.min(TRAIL, b.travel + 0.4), 1, false); n++;
    }
    return n;
  }

  draw(b, trail, k, ending) {
    const G = this.G, S = G.fx.streaks, c = b.color, p = b.pos, d = b.dir, big = b.big ? 1.25 : 1;
    S.add(p.x - d.x * trail, p.y - d.y * trail, p.z - d.z * trail, p.x, p.y, p.z, 0.078 * big, c[0], c[1], c[2], k, 0, 2.0);
    S.add(p.x - d.x * trail * 0.45, p.y - d.y * trail * 0.45, p.z - d.z * trail * 0.45, p.x, p.y, p.z, 0.02 * big, 1, 1, 1, 0.7 * k, 0, 1.5);   // hilo blanco al centro
    const dist = G.head.distanceTo(p), gl = Math.max(0.34 * big, 0.021 * dist);                // la cabeza crece con la distancia para que se siga viendo
    this.bb.set(b.i * 2, p.x, p.y, p.z, gl * (ending ? k : 1), c[0], c[1], c[2], 0.85 * k, 0);
    this.bb.set(b.i * 2 + 1, p.x, p.y, p.z, Math.max(0.1 * big, 0.0065 * dist), 1, 1, 1, k, 1);
    if (!ending && b.dust > 0.8) {                                                      // polvo de plasma que se queda atrás
      b.dust -= 0.8; const q = G.fx.add;
      q.emit(p.x - d.x * b.dust, p.y - d.y * b.dust, p.z - d.z * b.dust, R.range(-0.5, 0.5), R.range(-0.2, 0.5), R.range(-0.5, 0.5), 0.34, 0.07, 0.0, c[0], c[1], c[2], 0.7, 0.4, 2.5, 1);
    }
  }

  /* avanza L metros revisando choques; devuelve true si sigue en vuelo */
  step(b, L) {
    const G = this.G, W = G.weapons;
    for (let k = 0; k < 6 && L > 1e-4; k++) {
      const tw = b.travel < b.grace ? -1 : G.world.raycast(b.pos, b.dir, L + 0.001, this._wo), lim = tw >= 0 ? tw : L;
      const he = G.enemies.raycast(b.pos, b.dir, lim, b.ignore), hp = G.physics.rayProps(b.pos, b.dir, Math.min(lim, he ? he.t : 1e9));
      let kind = 0, t = L;
      if (he && (!hp || he.t <= hp.dist)) { kind = 1; t = he.t; } else if (hp) { kind = 2; t = hp.dist; } else if (tw >= 0) { kind = 3; t = tw; }
      if (kind === 0) { b.pos.addScaledVector(b.dir, L); b.travel += L; b.dust += L; if (b.travel > CFG.RANGE || b.pos.y > 80) { b.dying = 0.001; return false; } return true; }
      b.pos.addScaledVector(b.dir, t); b.travel += t; b.dust += t; L -= t;
      if (kind === 1) {
        G.player.stats.hits++; if (!he.e.isOrb) G.stats.hit(b.wid);
        G.enemies.damage(he.e, b.dmg, b.pos, { kind: 'bullet', zone: he.zone, mult: he.mult, part: he.part, dir: b.dir, hand: b.hand, wid: b.wid });
        if (W.explosive) G.physics.explode(b.pos, 2.4, 22 * W.explosive, { big: false, playerScale: 0 });
        if (G.perks.arc && dmgOk(he.e)) G.abilities.onBulletHit(b, he.e);
        if (b.pierce > 0) { b.pierce--; b.ignore.add(he.e); b.pos.addScaledVector(b.dir, 0.06); L -= 0.06; continue; }
        this.end(b, null); return false;
      }
      if (kind === 2) {
        G.physics.damageProp(hp.prop, b.dmg * 1.4, b.pos); hp.prop.body.wakeUp(); hp.prop.body.applyImpulse(new CANNON.Vec3(b.dir.x * 2.2, b.dir.y * 2.2, b.dir.z * 2.2));
        G.fx.sparks(b.pos, 6, { speed: 3, color: [1, 0.8, 0.4], life: 0.3, size: 0.05 }); G.audio.play('propHit', { pos: b.pos, vol: 0.4 });
        this.end(b, null); return false;
      }
      _n.set(this._wo.nx, this._wo.ny, this._wo.nz); this.end(b, _n); return false;
    }
    return true;
  }

  // la bala termina: pequeña llamarada y la estela se acorta
  end(b, normal) {
    const G = this.G, c = b.color;
    if (normal) this.impact(b.pos, normal, c);
    b.dying = FADE;
  }

  impact(p, n, color) {
    const G = this.G; G.fx.sparks(p, 7, { speed: 3.6, color: [1, 0.85, 0.5], dir: n, spread: 0.7, life: 0.35, size: 0.05 });
    G.fx.flare(p, 0.22, [color[0], color[1], color[2]], 0.07, 0);
  }
}
