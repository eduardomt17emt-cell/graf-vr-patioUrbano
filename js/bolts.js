// bolts.js — proyectiles del jugador que VUELAN: balas de plasma (pistola), perdigones (escopeta), trazadoras (rifle) y
// granadas con arco (lanzagranadas). Cada uno se mueve en cada cuadro (con "tiempo bala" incluido: se ven avanzar despacio)
// y revisa su tramo contra el escenario, los enemigos y los objetos. Ayuda de puntería: si la mira pasa cerca de un enemigo
// en movimiento, la bala "lleva ventaja" y apunta a donde estará cuando llegue.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { CFG } from './config.js';
import { Billboards } from './billboards.js';
import { grenadeGeometry } from './arsenal.js';
import { R, TAU, clamp, GRAV } from './util.js';

const MAX = 150, TRAIL = 9.0, GRACE = 0.9, FADE = 0.11, NGREN = 16;
const dmgOk = (e) => !e.dead;
const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _r = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();

export class Bolts {
  constructor(G) {
    this.G = G; this.pool = []; this._wo = {}; this._so = {}; this.later = [];
    for (let i = 0; i < MAX; i++) this.pool.push({ i, live: false, dying: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(), vel: new THREE.Vector3(), ignore: new Set(), color: [1, 1, 1], speed: 0, travel: 0, grace: 0, pierce: 0, dmg: 0, hand: 0, dust: 0, fresh: false });
    this.bb = new Billboards(MAX * 2 + 4, { renderOrder: 18 }); G.scene.add(this.bb.mesh);
    for (let i = 0; i < MAX * 2 + 4; i++) this.bb.add(0, -200, 0, 0, 0, 0, 0, 0, i & 1);
    this.gm = new THREE.InstancedMesh(grenadeGeometry(), G.world.palMat, NGREN); this.gm.count = 0; this.gm.frustumCulled = false; this.gm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.scene.add(this.gm);
    this.flying = 0;
  }

  clear() {
    for (const b of this.pool) { b.live = false; b.dying = 0; this.hide(b); }
    this.flying = 0; this.later.length = 0; this.gm.count = 0; this.G.fx.streaks.clear(); this.G.fx.streaks.flush();
  }
  hide(b) { this.bb.set(b.i * 2, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.bb.set(b.i * 2 + 1, 0, -200, 0, 0, 0, 0, 0, 0, 1); }

  /* ───────── disparo ─────────
     o, d : rayo de la mira (cámara en PC, mano en VR) con la dispersión ya aplicada; muz : boca del arma; color: [r,g,b]
     op   : { wid, speed, range, pierce, dmg, falloff, burn, noAssist, small, grav, boom, boomDmg, cluster, big, grenade, arrow, bounce, home, disc }
     disc: rebota 'bounce' veces en paredes/piso y salta de un enemigo al siguiente; 'home' lo jala un poco hacia el enemigo más cercano */
  fire(o, d, muz, color, hand, dmgScale = 1, op = {}) {
    const G = this.G, W = G.weapons, vr = G.renderer.xr.isPresenting, E = G.enemies, speed = op.speed || CFG.BULLET_SPEED, range = op.range || CFG.RANGE;
    let b = this.pool.find((x) => !x.live && x.dying <= 0); if (!b) b = this.pool.find((x) => !x.live); if (!b) return false;
    // 1) qué hay en la mira
    let tw = G.world.raycast(o, d, range, this._so); if (tw < 0) tw = -1;
    const he = op.noAssist ? null : E.raycast(o, d, tw >= 0 ? tw : range, null, vr ? 0.26 : 0.15);
    // 2) punto al que viaja la bala
    if (he) {
      const c = he.c, e = he.e, mag = vr ? 0.55 : 0.78;
      _r.copy(o).addScaledVector(d, he.t).sub(c).multiplyScalar(mag);                  // desvío de la mira respecto al centro (se acerca un poco: ayuda)
      _t.copy(c).add(_r); let T = _t.distanceTo(muz) / speed;                           // punto con ventaja (2 iteraciones)
      if (e.vw) for (let k = 0; k < 2; k++) { _t.copy(c).add(_r).addScaledVector(e.vw, T); T = _t.distanceTo(muz) / speed; }
      _d.copy(_t).sub(muz);
    } else if (vr || op.grenade) _d.copy(d);
    else { const T = tw >= 0 ? Math.max(tw, 3.5) : Math.min(70, range); _t.copy(o).addScaledVector(d, T); _d.copy(_t).sub(muz); }       // PC: converge en la mira
    if (_d.lengthSq() < 1e-6) _d.copy(d); _d.normalize();
    // 3) despega
    b.live = true; b.dying = 0; b.fresh = true; b.pos.copy(muz); b.dir.copy(_d); b.ignore.clear(); b.color = color; b.speed = speed; b.range = range; b.travel = 0; b.dust = 0; b.age = 0;
    b.pierce = op.pierce !== undefined ? op.pierce : W.pierce; b.dmg = (op.dmg || CFG.DMG * W.dmgMult) * dmgScale; b.hand = hand; b.wid = op.wid || 'pistol';
    b.big = !!op.big || b.pierce > 0 || W.explosive > 0; b.small = !!op.small; b.falloff = op.falloff || null; b.burn = op.burn || 0; b.boom = op.boom || 0; b.boomDmg = op.boomDmg || 0; b.cluster = op.cluster || 0;
    b.auto = !!op.auto; b.bounce = op.bounce || 0; b.home = op.home || 0; b.disc = !!op.disc; b.spin = 0;
    b.grav = op.grav || 0; b.arrow = !!op.arrow; if (b.grav) b.vel.copy(_d).multiplyScalar(speed).add(_t.set(G.player.vel.x * 0.5, 0, G.player.vel.z * 0.5));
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
    const G = this.G; let n = 0, ng = 0;
    for (let i = this.later.length - 1; i >= 0; i--) { const L = this.later[i]; L.t -= gdt; if (L.t <= 0) { this.later.splice(i, 1); L.fn(); } }
    for (const b of this.pool) {
      if (!b.live) continue;
      if (b.dying > 0) {                                                               // la estela se acorta contra el punto de impacto
        b.dying -= gdt; const k = Math.max(0, b.dying / FADE);
        if (b.dying <= 0) { b.live = false; this.hide(b); this.flying--; continue; }
        if (!b.grav || b.arrow) this.draw(b, TRAIL * k * 0.55, k, true); n++; continue;
      }
      b.age += gdt;
      if (b.fresh) b.fresh = false;                                                    // primer cuadro: se dibuja en la boca del arma
      else if (gdt > 0) {
        let alive;
        if (b.grav) { b.vel.y -= b.grav * GRAV.k * gdt; const sp = b.vel.length(); b.dir.copy(b.vel).divideScalar(sp || 1); alive = this.step(b, sp * gdt); if (alive && b.age > 3) { if (b.arrow) b.dying = 0.001; else this.explodeAt(b, b.pos); alive = false; } }
        else { if (b.home > 0) this.steer(b, gdt); alive = this.step(b, b.speed * gdt); }
        if (!alive && b.dying <= 0) { b.live = false; this.hide(b); this.flying--; continue; }
      }
      if (b.grav && !b.arrow) { if (b.dying <= 0 && ng < NGREN) this.drawGrenade(b, ng++); }
      else this.draw(b, Math.min(b.small ? 3.2 : TRAIL, b.travel + 0.4), 1, false);
      n++;
    }
    this.gm.count = ng; if (ng) this.gm.instanceMatrix.needsUpdate = true;
    return n;
  }

  draw(b, trail, k, ending) {
    const G = this.G, S = G.fx.streaks, c = b.color, p = b.pos, d = b.dir, big = b.big ? 1.25 : b.small ? 0.55 : 1;
    S.add(p.x - d.x * trail, p.y - d.y * trail, p.z - d.z * trail, p.x, p.y, p.z, 0.078 * big, c[0], c[1], c[2], k, 0, 2.0);
    S.add(p.x - d.x * trail * 0.45, p.y - d.y * trail * 0.45, p.z - d.z * trail * 0.45, p.x, p.y, p.z, 0.02 * big, 1, 1, 1, 0.7 * k, 0, 1.5);   // hilo blanco al centro
    const dist = G.head.distanceTo(p), gl = Math.max(0.34 * big, 0.021 * dist * (b.small ? 0.6 : 1));                // la cabeza crece con la distancia para que se siga viendo
    this.bb.set(b.i * 2, p.x, p.y, p.z, gl * (ending ? k : 1), c[0], c[1], c[2], 0.85 * k, 0);
    this.bb.set(b.i * 2 + 1, p.x, p.y, p.z, Math.max(0.1 * big, 0.0065 * dist), 1, 1, 1, k, 1);
    if (!ending && !b.small && b.dust > 0.8) {                                         // polvo de plasma que se queda atrás
      b.dust -= 0.8; const q = G.fx.add;
      q.emit(p.x - d.x * b.dust, p.y - d.y * b.dust, p.z - d.z * b.dust, R.range(-0.5, 0.5), R.range(-0.2, 0.5), R.range(-0.5, 0.5), 0.34, 0.07, 0.0, c[0], c[1], c[2], 0.7, 0.4, 2.5, 1);
    }
  }
  // granada: modelo que gira, luz parpadeante y estela de humo
  drawGrenade(b, k) {
    const G = this.G, p = b.pos, c = b.color; _e.set(b.age * 9, b.age * 4, 0); _q.setFromEuler(_e); _m.compose(p, _q, _s); this.gm.setMatrixAt(k, _m);
    const bl = Math.sin(b.age * 18) > 0 ? 1 : 0.3; this.bb.set(b.i * 2, p.x, p.y, p.z, 0.5 * bl + 0.2, c[0], c[1] * 0.8, c[2] * 0.6, 0.8, 0); this.bb.set(b.i * 2 + 1, 0, -200, 0, 0, 0, 0, 0, 0, 1);
    G.fx.streaks.add(p.x - b.dir.x * 1.2, p.y - b.dir.y * 1.2, p.z - b.dir.z * 1.2, p.x, p.y, p.z, 0.05, 1, 0.55, 0.2, 0.5, 0, 1.5);
    if (b.dust > 0.6) { b.dust = 0; G.fx.puff(p, 0.35, 0.8, [0.35, 0.35, 0.38], 0.2); }
  }

  // disco con imán: gira la dirección hacia el enemigo más cercano que tenga enfrente
  steer(b, gdt) {
    const E = this.G.enemies, t = E.nearest(b.pos, 9, (e) => !e.dead && e.hittable && !b.ignore.has(e) && e.center(_r).sub(b.pos).normalize().dot(b.dir) > 0.5);
    if (!t) return; t.center(_r).sub(b.pos).normalize(); b.dir.lerp(_r, Math.min(1, b.home * gdt)).normalize();
  }
  // el disco rebota: refleja la dirección con la normal de lo que tocó
  bounceOff(b, nx, ny, nz) {
    const G = this.G, d = b.dir, k = 2 * (d.x * nx + d.y * ny + d.z * nz);
    d.set(d.x - k * nx, d.y - k * ny, d.z - k * nz); if (ny > 0.5) d.y = Math.max(d.y, 0.08);        // del piso sale un poco hacia arriba
    d.normalize(); b.bounce--; b.pos.x += nx * 0.05; b.pos.y += ny * 0.05; b.pos.z += nz * 0.05; b.travel = Math.min(b.travel, b.range * 0.5);
    G.audio.play('discBounce', { pos: b.pos, vol: 0.7 }); G.fx.sparks(b.pos, 8, { speed: 4, color: b.color, life: 0.3, size: 0.05 });
  }

  /* avanza L metros revisando choques; devuelve true si sigue en vuelo */
  step(b, L) {
    const G = this.G, W = G.weapons;
    for (let k = 0; k < 6 && L > 1e-4; k++) {
      const tw = b.travel < b.grace ? -1 : G.world.raycast(b.pos, b.dir, L + 0.001, this._wo), lim = tw >= 0 ? tw : L;
      const he = G.enemies.raycast(b.pos, b.dir, lim, b.ignore, b.grav && !b.arrow ? 0.06 : undefined), hp = G.physics.rayProps(b.pos, b.dir, Math.min(lim, he ? he.t : 1e9));
      let kind = 0, t = L;
      if (he && (!hp || he.t <= hp.dist)) { kind = 1; t = he.t; } else if (hp) { kind = 2; t = hp.dist; } else if (tw >= 0) { kind = 3; t = tw; }
      if (kind === 0) { b.pos.addScaledVector(b.dir, L); b.travel += L; b.dust += L; if (b.travel > b.range || b.pos.y > 80 || b.pos.y < -1) { b.dying = 0.001; return false; } return true; }
      b.pos.addScaledVector(b.dir, t); b.travel += t; b.dust += t; L -= t;
      if (b.grav && !b.arrow) { this.explodeAt(b, b.pos, kind === 3 ? _n.set(this._wo.nx, this._wo.ny, this._wo.nz) : null, kind === 3 ? this._wo.c : null); return false; }   // granada: explota con lo primero que toque
      if (kind === 1) {
        let dmg = b.dmg; if (b.falloff) { const [f0, f1, f2] = b.falloff; if (b.travel > f0) dmg *= 1 - (1 - f2) * clamp((b.travel - f0) / (f1 - f0), 0, 1); }
        if (!he.e.isOrb && !b.auto) { G.player.stats.hits++; G.stats.hit(b.wid); }
        if (b.auto) G.fx.sparks(b.pos, 4, { speed: 3, color: b.color, life: 0.25, size: 0.05 });          // torreta: sin marca de impacto ni vibración en tus manos
        G.enemies.damage(he.e, dmg, b.pos, { kind: b.auto ? 'turret' : 'bullet', zone: he.zone, mult: he.mult, part: he.part, dir: b.dir, hand: b.hand, wid: b.wid });
        if (b.burn && !he.e.dead && !he.e.isOrb && Math.random() < b.burn) { he.e.burn = 3; he.e.burnDps = Math.max(he.e.burnDps || 0, 7); }
        if (b.boom) G.physics.explode(b.pos, b.boom, b.boomDmg, { big: false, playerScale: 0, wid: b.wid });
        else if (W.explosive && !b.auto) G.physics.explode(b.pos, 2.4, 22 * W.explosive, { big: false, playerScale: 0, wid: b.wid });
        if (G.perks.arc && !b.auto && dmgOk(he.e)) G.abilities.onBulletHit(b, he.e);
        if (b.disc && b.bounce > 0) {                                                     // el disco salta al siguiente enemigo (o rebota de vuelta)
          b.ignore.add(he.e); const nx = G.enemies.nearest(b.pos, 14, (e) => !e.dead && e.hittable && !b.ignore.has(e));
          if (nx) { nx.center(_r).sub(b.pos).normalize(); b.dir.copy(_r); } else b.dir.negate();
          b.bounce--; b.travel = Math.min(b.travel, b.range * 0.5); G.audio.play('discBounce', { pos: b.pos, vol: 0.8 }); continue;
        }
        if (b.pierce > 0) { b.pierce--; b.ignore.add(he.e); b.pos.addScaledVector(b.dir, 0.06); L -= 0.06; continue; }
        this.end(b, null); return false;
      }
      if (kind === 2) {
        G.physics.damageProp(hp.prop, b.dmg * 1.4, b.pos); hp.prop.body.wakeUp(); hp.prop.body.applyImpulse(new CANNON.Vec3(b.dir.x * 2.2, b.dir.y * 2.2, b.dir.z * 2.2));
        G.fx.sparks(b.pos, 6, { speed: 3, color: [1, 0.8, 0.4], life: 0.3, size: 0.05 }); G.audio.play('propHit', { pos: b.pos, vol: 0.4 });
        if (b.disc && b.bounce > 0) { b.dir.negate(); b.bounce--; b.pos.addScaledVector(b.dir, 0.1); continue; }
        this.end(b, null); return false;
      }
      const c = this._wo.c; if (c && c.onHit) c.onHit(b.dmg, b.pos, b.wid);                         // autos y vidrios del escenario
      if (b.disc && b.bounce > 0) { this.bounceOff(b, this._wo.nx, this._wo.ny, this._wo.nz); continue; }
      _n.set(this._wo.nx, this._wo.ny, this._wo.nz); if (b.boom) G.physics.explode(b.pos, b.boom, b.boomDmg, { big: false, playerScale: 0, wid: b.wid }); this.end(b, _n); return false;
    }
    return true;
  }

  // granada: explosión (con racimo de mini bombas si tiene la mejora)
  explodeAt(b, p, n = null, col = null) {
    const G = this.G, pos = p.clone(); if (n) pos.addScaledVector(n, 0.25); pos.y = Math.max(0.3, pos.y);
    G.physics.explode(pos, b.boom, b.boomDmg, { big: b.boom > 3.5, playerScale: 0.25, wid: b.wid }); G.fx.shockwave(pos.x, pos.z, b.boom * 1.1, [1, 0.55, 0.2], 0.4);
    if (col && col.onHit) col.onHit(b.boomDmg, pos, b.wid);
    for (let k = 0; k < b.cluster; k++) { const a = R.range(0, TAU), r = R.range(1.6, 3.2), q = new THREE.Vector3(pos.x + Math.cos(a) * r, 0.4, pos.z + Math.sin(a) * r), dmg = b.boomDmg * 0.35, wid = b.wid; G.fx.sparks(pos, 2, { speed: 6, color: [1, 0.6, 0.2], size: 0.06, life: 0.4, grav: 9 }); this.later.push({ t: 0.25 + k * 0.12, fn: () => G.physics.explode(q, 1.8, dmg, { big: false, playerScale: 0, wid }) }); }
    b.dying = 0.001; this.hide(b);
  }

  // la bala termina: pequeña llamarada y la estela se acorta
  end(b, normal) {
    const c = b.color;
    if (normal) this.impact(b.pos, normal, c);
    b.dying = FADE;
  }

  impact(p, n, color) {
    const G = this.G; G.fx.sparks(p, 7, { speed: 3.6, color: [1, 0.85, 0.5], dir: n, spread: 0.7, life: 0.35, size: 0.05 });
    G.fx.flare(p, 0.22, [color[0], color[1], color[2]], 0.07, 0);
  }
}
