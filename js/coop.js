// coop.js — 113 · COOPERATIVO LOCAL EN LA MISMA PC: un segundo jugador maneja un dron de combate en la misma pantalla.
//  · Teclado (jugador 2): flechas para moverse, ENTER o CTRL DER. para disparar, SHIFT DER. para el impulso.
//  · Mando: si hay un segundo mando (o el jugador 1 usa ratón o está en VR), ese mando es del jugador 2:
//    palanca izq. moverse · palanca der. apuntar · RT/R2 disparar · A/✕ impulso. START en un mando libre une al jugador 2.
//  · El dron apunta solo al enemigo más cercano hacia donde mira; si lo derriban, vuelve junto al jugador 1 a los 6 s.
//  · En VR también sirve: alguien en la computadora (con Quest Link) acompaña al que está en el visor.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp } from './util.js';

const COL = [1.0, 0.62, 0.18], SPEED = 7.5, FIRE_T = 0.15, HPMAX = 120, RESPAWN = 6;
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _c = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
const dz = (v, d = 0.18) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

export class Coop {
  constructor(G) {
    this.G = G; this.on = false; this.padIdx = -1; this.padPrev = []; this.hp = HPMAX; this.down = 0; this.fireT = 0; this.boostT = 0; this.boostCd = 0;
    this.yaw = 0; this.aimYaw = 0; this.aimPitch = 0; this.stats = { hits: 0, shots: 0, downs: 0 }; this.vel = new THREE.Vector3(); this.built = false;
  }

  build() {
    if (this.built) return; this.built = true; const G = this.G;
    const g = this.group = new THREE.Group(); g.name = 'dron-j2'; g.visible = false; G.scene.add(g);
    const body = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.75, roughness: 0.35 });
    const glow = this.glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(...COL).multiplyScalar(2.2), toneMapped: false });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), body); core.scale.set(1, 0.62, 1.15); g.add(core);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), glow); eye.position.set(0, 0.0, -0.22); g.add(eye); this.eye = eye;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 6, 32), glow); ring.rotation.x = Math.PI / 2; g.add(ring); this.ring = ring;
    this.rotors = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4, arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.04), body); arm.position.set(Math.cos(a) * 0.22, 0.03, Math.sin(a) * 0.22); arm.rotation.y = -a; g.add(arm);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 14), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.35, depthWrite: false }));
      r.position.set(Math.cos(a) * 0.37, 0.07, Math.sin(a) * 0.37); g.add(r); this.rotors.push(r);
    }
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.26, 8).rotateX(Math.PI / 2), body); gun.position.set(0, -0.1, -0.2); g.add(gun); this.gun = gun;
    const light = new THREE.PointLight(new THREE.Color(...COL), 1.6, 5, 2); light.position.y = -0.1; g.add(light);
    // etiqueta J2 con su vida (también se ve en VR)
    const cv = this.lc = document.createElement('canvas'); cv.width = 256; cv.height = 64; this.lt = new THREE.CanvasTexture(cv); this.lt.colorSpace = THREE.SRGBColorSpace;
    const sp = this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.lt, depthTest: false, transparent: true })); sp.scale.set(0.8, 0.2, 1); sp.position.y = 0.5; sp.renderOrder = 990; g.add(sp);
    // barra de vida en la pantalla (computadora)
    const el = this.el = document.createElement('div'); el.id = 'coopHud'; el.hidden = true; el.innerHTML = '<b>J2 · DRON</b><i><s></s></i><span></span>'; document.body.appendChild(el);
    this.drawLabel();
  }

  drawLabel() {
    const c = this.lc.getContext('2d'), k = this.hp / HPMAX; c.clearRect(0, 0, 256, 64);
    c.fillStyle = 'rgba(6,14,30,.75)'; c.fillRect(0, 0, 256, 64); c.font = '900 26px "Segoe UI", system-ui, sans-serif'; c.fillStyle = '#ffb04a'; c.textAlign = 'left'; c.fillText('J2', 12, 30);
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(60, 14, 182, 18); c.fillStyle = this.down > 0 ? '#ff3d4a' : k < 0.35 ? '#ff7a3a' : '#3ee88a'; c.fillRect(60, 14, 182 * (this.down > 0 ? 0 : k), 18);
    c.font = '700 16px "Segoe UI", system-ui, sans-serif'; c.fillStyle = '#dce8ff'; c.fillText(this.down > 0 ? 'DERRIBADO · vuelve en ' + Math.ceil(this.down) + ' s' : 'aciertos ' + this.stats.hits, 12, 56);
    this.lt.needsUpdate = true;
    if (this.el) { this.el.querySelector('s').style.width = (this.down > 0 ? 0 : k * 100) + '%'; this.el.querySelector('span').textContent = this.down > 0 ? 'DERRIBADO · ' + Math.ceil(this.down) + ' s' : Math.ceil(this.hp) + ' · aciertos ' + this.stats.hits; this.el.classList.toggle('dn', this.down > 0); }
  }

  /* encender / apagar (desde el menú o con START en un mando libre) */
  set(on, quiet) {
    const G = this.G; on = !!on && !G.touch; if (on === this.on) return; this.on = on; this.build();
    if (on) { this.spawn(); if (!quiet) { G.audio.play('equip'); G.ui.toast('JUGADOR 2 SE UNIÓ', 1.6, 'Flechas: moverse · ENTER: disparar · SHIFT DER.: impulso · o un segundo mando'); } }
    else { this.group.visible = false; this.el.hidden = true; this.padIdx = -1; if (!quiet) G.ui.toast('JUGADOR 2 SALIÓ', 1.2); }
    G.settings.coop = on; if (G.saveSettings) G.saveSettings();
  }
  reset() { this.stats = { hits: 0, shots: 0, downs: 0 }; this.hp = HPMAX; this.down = 0; this.needSpawn = true; }   // aparece en el primer cuadro de la partida (ya con el jugador 1 en su lugar)
  spawn() {
    const G = this.G, H = G.head; G.camera.getWorldDirection(_d); _d.y = 0; if (_d.lengthSq() < 1e-4) _d.set(0, 0, -1); _d.normalize();
    this.group.position.set(H.x + _d.x * 1.6 - _d.z * 1.2, 1.7, H.z + _d.z * 1.6 + _d.x * 1.2); if (G.world.resolve) G.world.resolve(this.group.position, 0.45);
    this.yaw = Math.atan2(-_d.x, -_d.z); this.aimYaw = this.yaw; this.hp = HPMAX; this.down = 0; this.vel.set(0, 0, 0); this.group.visible = true; this.drawLabel();
  }

  /* mando del jugador 2: uno que no esté usando el jugador 1 */
  pickPad() {
    if (!navigator.getGamepads) return null; const pads = [...navigator.getGamepads()].filter((p) => p && p.connected && p.buttons.length >= 12), inp = this.G.input, vr = this.G.renderer.xr.isPresenting;
    if (this.padIdx >= 0) { const p = pads.find((x) => x.index === this.padIdx); if (p) return p; this.padIdx = -1; }
    const p1 = !vr && inp.padActive ? inp.padIdx : -1, free = pads.filter((p) => p.index !== p1);
    if (!free.length) return null;
    const usedByP1Soon = !vr && pads.length === 1 && inp.lastDevice === 'pad';
    if (usedByP1Soon) return null; return free[free.length - 1];
  }
  // START en un mando libre une al jugador 2 aunque el cooperativo esté apagado
  watchJoin() {
    const G = this.G; if (this.on || G.touch || !navigator.getGamepads || !(G.state === 'playing' || G.state === 'paused')) return;
    const vr = G.renderer.xr.isPresenting, inp = G.input, pads = [...navigator.getGamepads()].filter((p) => p && p.connected);
    for (const p of pads) { if (!vr && inp.padActive && p.index === inp.padIdx && pads.length === 1) continue; if (!vr && p.index === inp.padIdx) continue; const b = p.buttons[9];
      const pr = !!(b && b.pressed), was = !!this.joinPrev[p.index]; this.joinPrev[p.index] = pr; if (pr && !was) { this.padIdx = p.index; this.set(true); return; } }
  }

  readInput() {
    const G = this.G, K = G.input.keys, o = { mx: 0, mz: 0, ax: 0, ay: 0, fire: false, boost: false };
    o.mx = (K.has('ArrowRight') ? 1 : 0) - (K.has('ArrowLeft') ? 1 : 0); o.mz = (K.has('ArrowDown') ? 1 : 0) - (K.has('ArrowUp') ? 1 : 0);
    o.fire = K.has('Enter') || K.has('NumpadEnter') || K.has('ControlRight'); o.boost = K.has('ShiftRight');
    const gp = this.pickPad();
    if (gp) {
      this.padIdx = gp.index; const ax = gp.axes, bt = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5)), pv = this.padPrev;
      const lx = dz(ax[0] || 0), ly = dz(ax[1] || 0); if (lx || ly) { o.mx = clamp(o.mx + lx, -1, 1); o.mz = clamp(o.mz + ly, -1, 1); }
      o.ax = dz(ax[2] || 0, 0.25); o.ay = dz(ax[3] || 0, 0.25);
      if ((gp.buttons[7] ? gp.buttons[7].value : 0) > 0.35 || bt(5)) o.fire = true; if (bt(0) && !pv[0]) o.boost = true;
      if (bt(8) && !pv[8]) this.set(false);                                      // SELECT / SHARE: el jugador 2 sale
      this.padPrev = gp.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5)));
    }
    return o;
  }

  hurt(n, force) {
    const G = this.G; if (this.down > 0 || (G.godMode && !force)) return; this.hp -= n; if (this.padIdx >= 0) this.rumble(0.5, 80);
    if (this.hp <= 0) {
      this.hp = 0; this.down = RESPAWN; this.stats.downs++; this.group.visible = true; G.audio.play('boom', { pos: this.group.position, vol: 0.7 });
      try { G.fx.sparks(this.group.position, 30, { speed: 6, color: COL }); G.fx.flare(this.group.position, 2.2, COL, 0.25); } catch (e) { /* */ }
      G.ui.toast('¡DERRIBARON AL DRON!', 1.4, 'Vuelve en ' + RESPAWN + ' s');
    }
  }
  rumble(v, ms) { try { const gp = navigator.getGamepads()[this.padIdx], a = gp && gp.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: v, weakMagnitude: v }); } catch (e) { /* */ } }

  // enemigo más cercano dentro de un cono hacia donde mira el dron
  target(yaw, cone) {
    const E = this.G.enemies, list = E && E.list, p = this.group.position; if (!list) return null; let best = null, bs = 1e9;
    for (const e of list) {
      if (e.dead || e.hidden || !e.group || !e.group.visible) continue; e.center(_c); const dx = _c.x - p.x, dzz = _c.z - p.z, d = Math.hypot(dx, dzz); if (d > 28 || d < 0.3) continue;
      let da = Math.atan2(-dx, -dzz) - yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > cone) continue;
      const sc = d * (1 + 2.2 * Math.abs(da)); if (sc < bs) { bs = sc; best = { x: _c.x, y: _c.y, z: _c.z, d }; }
    }
    return best;
  }

  update(gdt, rdt) {
    const G = this.G; if (!this.joinPrev) this.joinPrev = {};
    if (G.touch) { if (this.on) this.set(false, true); return; }
    if (!this.on && G.settings.coop && !this.boot) { this.boot = true; this.set(true, true); }
    this.watchJoin(); if (!this.on || !this.group) return;
    const live = G.state === 'playing' || G.state === 'dying', g = this.group, p = g.position; this.el.hidden = G.renderer.xr.isPresenting || !(live || G.state === 'paused' || G.state === 'upgrade');
    g.visible = live || G.state === 'paused' || G.state === 'upgrade'; if (!live) return;
    if (this.needSpawn) { this.needSpawn = false; this.spawn(); }
    this.t = (this.t || 0) + rdt; for (const r of this.rotors) r.rotation.y += rdt * 40;
    this.ring.rotation.z += rdt * 2; this.ring.scale.setScalar(1 + 0.06 * Math.sin(this.t * 6));
    if ((this.lblT = (this.lblT || 0) - rdt) <= 0) { this.lblT = 0.25; this.drawLabel(); }
    if (this.down > 0) {                                                       // derribado: cae y vuelve junto al jugador 1
      this.down -= gdt; p.y = Math.max(0.25, p.y - gdt * 3); g.rotation.z += gdt * 4;
      if (this.down <= 0) { g.rotation.set(0, 0, 0); this.spawn(); G.audio.play('equip', { pos: p }); G.ui.toast('DRON DE VUELTA', 1.1); }
      return;
    }
    const inp = this.readInput();
    // movimiento relativo a la cámara (pantalla compartida: "arriba" es hacia donde mira el jugador 1)
    G.camera.getWorldDirection(_d); _d.y = 0; if (_d.lengthSq() < 1e-4) _d.set(0, 0, -1); _d.normalize();
    const fx = _d.x, fz = _d.z, rx = -fz, rz = fx, mx = inp.mx, mz = -inp.mz, ml = Math.min(1, Math.hypot(mx, mz));
    this.boostCd -= gdt; if (inp.boost && this.boostCd <= 0 && ml > 0.1) { this.boostT = 0.22; this.boostCd = 1.1; G.audio.play('dash', { pos: p, vol: 0.6 }); }
    const sp = SPEED * (this.boostT > 0 ? 3 : 1); this.boostT -= gdt;
    _v.set(rx * mx + fx * mz, 0, rz * mx + fz * mz); if (ml > 0) _v.normalize().multiplyScalar(sp * ml);
    this.vel.lerp(_v, clamp(gdt * 8, 0, 1)); p.addScaledVector(this.vel, gdt);
    // correa: no se aleja más de 24 m del jugador 1
    const H = G.head, lx = p.x - H.x, lz = p.z - H.z, ld = Math.hypot(lx, lz); if (ld > 24) { p.x = H.x + lx / ld * 24; p.z = H.z + lz / ld * 24; }
    if (G.world.resolve) G.world.resolve(p, 0.45); p.y += (1.7 + 0.12 * Math.sin(this.t * 2.3) - p.y) * clamp(gdt * 4, 0, 1);
    if (this.vel.lengthSq() > 0.3) this.yaw = Math.atan2(-this.vel.x, -this.vel.z);
    // puntería: palanca derecha manda; si no, la del movimiento; y se acerca sola al enemigo
    let want = this.yaw; if (Math.hypot(inp.ax, inp.ay) > 0.3) { const ax = inp.ax, ay = -inp.ay; want = Math.atan2(-(rx * ax + fx * ay), -(rz * ax + fz * ay)); }
    const tg = this.target(want, inp.ax || inp.ay ? 0.45 : 0.9);
    if (tg) { want = Math.atan2(-(tg.x - p.x), -(tg.z - p.z)); this.aimPitch = Math.atan2(tg.y - p.y, tg.d); } else this.aimPitch *= 0.9;
    let da = want - this.aimYaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.aimYaw += da * clamp(gdt * 10, 0, 1);
    g.rotation.y = this.aimYaw; g.rotation.x = clamp(-this.vel.length() * 0.025, -0.25, 0.25); this.gun.rotation.x = this.aimPitch;
    // disparo
    this.fireT -= gdt;
    if (inp.fire && this.fireT <= 0) {
      this.fireT = FIRE_T; this.stats.shots++;
      _d.set(-Math.sin(this.aimYaw) * Math.cos(this.aimPitch), Math.sin(this.aimPitch), -Math.cos(this.aimYaw) * Math.cos(this.aimPitch)).normalize();
      const muz = this.gun.getWorldPosition(_v).addScaledVector(_d, 0.18), W = G.weapons;
      G.bolts.fire(muz.clone(), _d.clone(), muz.clone(), COL, 1, 1, { wid: 'pistol', auto: true, noAssist: true, dmg: CFG.DMG * 0.7 * (W.dmgMult || 1) });
      G.audio.play('shoot', { pos: muz, vol: 0.55, pitch: 1.25 }); this.rumble(0.25, 25);
      try { G.fx.flare(muz, 0.35, COL, 0.06); } catch (e) { /* */ }
      if (tg) { const e = this.G.enemies.raycast(muz, _d, tg.d + 1, null, 0.3); if (e) this.stats.hits++; }
    }
    // los enemigos que tocan al dron le hacen daño
    const list = G.enemies && G.enemies.list;
    if (list) for (const e of list) { if (e.dead || e.hidden || !e.group) continue; e.center(_c); const d = Math.hypot(_c.x - p.x, _c.y - p.y, _c.z - p.z); if (d < 1.5) this.hurt(16 * gdt * (G.enemyDmg || 1)); }
  }
}
