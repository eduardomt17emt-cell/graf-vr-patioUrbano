// player.js — jugador en 1ª persona: movimiento (PC y VR), esquiva, vida/escudo, tiempo bala y colisiones con el escenario.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, damp, deg } from './util.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
const TP_N = 40, TP_DT = 0.045, TP_V = 9, TP_G = 9.8, TP_MAX = 9;

export class Player {
  constructor(G) {
    this.G = G; this.vel = new THREE.Vector3(); this.reset();
  }
  reset() {
    const G = this.G;
    this.hpMax = CFG.HP_MAX; this.hp = this.hpMax; this.shield = 0; this.shieldMax = 100; this.alive = true;
    this.yaw = CFG.START_YAW; this.pitch = 0; this.iframes = 0; this.dashT = 0; this.dashCd = 0; this.dashVel = new THREE.Vector3();
    this.energy = 100; this.pulse = 0; this.slow = false; this.stepDist = 0; this.heartT = 0; this.bob = 0; this.vel.set(0, 0, 0); this.turnRate = 0; this.mire = 0; this.overT = 0; this.counterT = 0; this.adrOn = false;
    this.regenMult = 1; this.drainMult = 1; this.dashCdMult = 1; this.tp = { aim: false, ok: false, n: 0, x: 0, z: 0, cd: 0, pts: this.tp ? this.tp.pts : Array.from({ length: TP_N }, () => new THREE.Vector3()) };
    this.stats = { dmgTaken: 0, shots: 0, hits: 0, headshots: 0, thrownKills: 0, dashes: 0 };
    G.rig.position.set(CFG.START[0], 0, CFG.START[1]); G.rig.rotation.set(0, this.yaw, 0); G.camera.rotation.set(0, 0, 0); G.camera.position.set(0, CFG.EYE_H, 0);
    G.timeScale = 1;
  }

  /* posición de la cabeza (cámara) en el mundo */
  headXZ(out) { this.G.camera.getWorldPosition(out); return out; }

  update(dt, rdt, s) {
    const G = this.G, rig = G.rig, cam = G.camera, vr = G.renderer.xr.isPresenting;
    this.iframes = Math.max(0, this.iframes - rdt); this.dashCd = Math.max(0, this.dashCd - rdt);
    if (!this.alive) return;

    /* ── giro ── */
    this.turnRate = 0;
    if (!vr) {
      const sy = (G.settings.sensY || G.settings.sens) * (G.settings.invertY ? -1 : 1);
      this.yaw -= (s.lookDX || 0) * G.settings.sens; this.pitch = clamp(this.pitch - (s.lookDY || 0) * sy, -1.45, 1.45);
      if (s.padLook) { const k = G.settings.padSens || 1; this.yaw -= s.padLook[0] * 3.0 * k * rdt; this.pitch = clamp(this.pitch - s.padLook[1] * 2.1 * k * rdt * (G.settings.invertY ? -1 : 1), -1.45, 1.45); }   // mando: palanca derecha
      rig.rotation.y = this.yaw; cam.rotation.x = this.pitch;
    } else {
      rig.position.y = G.mr ? G.arFloorY || 0 : G.settings.heightOff || 0;                                             // modo sentado / ajuste de altura (en realidad mixta manda tu piso real)
      if (G.mr) { /* realidad mixta: tu cuarto no gira; te volteas con el cuerpo */ }
      else if (s.turnSnap) { this.rotateAroundHead(deg(G.settings.snapDeg || CFG.SNAP_DEG) * s.turnSnap); this.turnRate = 160; }
      if (s.turnSmooth && !G.mr) { const v = s.turnSmooth * (G.settings.turnSpeed || CFG.SMOOTH_TURN_DEG); this.rotateAroundHead(-deg(v) * rdt); this.turnRate = v; }
      this.yaw = rig.rotation.y;
    }

    /* ── dirección de movimiento relativa a la mirada ── */
    cam.getWorldDirection(_a); _a.y = 0; if (_a.lengthSq() < 1e-6) _a.set(0, 0, -1); _a.normalize();
    const fwd = _a, right = _b.set(-fwd.z, 0, fwd.x);                                                    // derecha = (−fz, 0, fx)
    let mx = s.move.x, mz = s.move.z;
    if (vr && G.mr) { mx = 0; mz = 0; this.tp.aim = false; }                                                 // realidad mixta: caminas de verdad (si no, los hologramas se despegan del cuarto)
    else if (vr && G.settings.teleport) { this.teleport(mx, mz, rdt); mx = 0; mz = 0; } else this.tp.aim = false;          // modo teletransporte: la palanca apunta en vez de caminar
    const mag = Math.min(1, Math.hypot(mx, mz));
    this.overT = Math.max(0, (this.overT || 0) - rdt); this.counterT = Math.max(0, (this.counterT || 0) - rdt); this.mireFree = Math.max(0, (this.mireFree || 0) - rdt); if (this.mireFree > 0) this.mire = 0; this.mire = Math.max(0, (this.mire || 0) - rdt); const adr = G.perks.adren && this.hp < this.hpMax * 0.35 && this.alive; if (adr && !this.adrOn) { const fw = new G.head.constructor(); G.camera.getWorldDirection(fw); G.fx.popup('¡ADRENALINA!', fw.multiplyScalar(1.6).add(G.head), '#ff5a6a', 1.1); G.audio.play('equip', { vol: 0.7, pitch: 0.7 }); } this.adrOn = adr; const speed = (s.sprint ? CFG.SPRINT : CFG.WALK) * G.perks.speed * (adr ? 1.15 : 1) * (this.mire > 0 && !G.perks.soles ? 0.5 : 1);   // 5.4: ADRENALINA     // 'mire' = pegado en una telaraña
    _c.set(0, 0, 0).addScaledVector(fwd, -mz).addScaledVector(right, mx);
    if (_c.lengthSq() > 1e-6) _c.normalize().multiplyScalar(speed * mag);
    this.vel.x = damp(this.vel.x, _c.x, 14, rdt); this.vel.z = damp(this.vel.z, _c.z, 14, rdt);

    /* ── esquiva (dash) ── */
    if (s.dash && this.dashCd <= 0 && !(vr && G.mr)) {
      const dir = _c.lengthSq() > 0.01 ? _c.clone().normalize() : fwd.clone();
      this.dashVel.copy(dir).multiplyScalar(CFG.DASH_DIST / 0.14); this.dashT = 0.14; if (G.perks.counter) this.counterT = 1.5; if (G.enemies.list.some((m) => m.type === 'magnet' && m.st === 'pull' && !m.dead) && G.progress) G.progress.unlock('iman'); if (this.mire > 0.05) { this.mire = 0; this.mireFree = 0.6; G.fx.sparks(G.head, 10, { speed: 3, color: [0.9, 0.95, 1], size: 0.04, life: 0.4, grav: 4 }); }   /* 5.3: el impulso te zafa de la telaraña */ this.dashCd = CFG.DASH_CD * this.dashCdMult; this.iframes = 0.45 + G.perks.ghost; this.stats.dashes++; G.abilities.onDash();
      G.audio.play('dash'); G.input.hapticBoth(0.4, 60); G.fx.sparks(G.head, 8, { speed: 3, color: [0.4, 0.8, 1], size: 0.05, life: 0.4, grav: 0, spread: 1 });
    }
    let dx = this.vel.x * rdt, dz = this.vel.z * rdt;
    if (this.dashT > 0) { this.dashT -= rdt; dx += this.dashVel.x * rdt; dz += this.dashVel.z * rdt; }
    rig.position.x += dx; rig.position.z += dz;

    /* ── colisiones: se resuelve contra la CABEZA (en VR el jugador también camina en su sala) ── */
    cam.getWorldPosition(G.head); const p = { x: G.head.x, z: G.head.z };
    const hit = G.world.resolve(p, CFG.PLAYER_R);
    rig.position.x += p.x - G.head.x; rig.position.z += p.z - G.head.z;
    if (hit && mag > 0.1 && G.time - (this._wallT || 0) > 0.5) { this._wallT = G.time; G.world.field.uniforms.uPulse.value = 0.8; G.input.hapticBoth(0.12, 35); G.audio.play('ui', { vol: 0.4 }); }
    rig.updateMatrixWorld(true); cam.getWorldPosition(G.head);

    /* ── bamboleo de cámara y pasos (solo PC) ── */
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (!vr) {
      this.bob += spd * rdt * 2.2; cam.position.y = CFG.EYE_H + Math.sin(this.bob * 2.0) * 0.022 * (spd / CFG.WALK) + (this.dashT > 0 ? -0.18 : 0);
      cam.position.x = Math.sin(this.bob) * 0.012 * (spd / CFG.WALK);
    }
    this.stepDist += spd * rdt; if (this.stepDist > 1.9) { this.stepDist = 0; G.audio.play('step', { vol: 0.5 }); }

    /* ── tiempo bala ── */
    if (s.slowmo) { if (this.slow) this.setSlow(false); else if (this.energy > 12) this.setSlow(true); }
    if (s.pulse) G.abilities.pulse();                                                                   // PULSO (cuando el medidor está lleno)
    if (this.slow) { this.energy -= 24 * this.drainMult * rdt; if (this.energy <= 0) { this.energy = 0; this.setSlow(false); } } else this.energy = Math.min(100, this.energy + 3.2 * this.regenMult * rdt);

    /* ── latido con poca vida ── */
    if (this.hp < 30) { this.heartT -= rdt; if (this.heartT <= 0) { this.heartT = 0.95; G.audio.play('heart', { vol: 0.9 }); G.input.hapticBoth(0.18, 60); } }
  }

  /* ── TELETRANSPORTE (opción de comodidad en VR) ──
     Palanca de moverte hacia adelante: aparece un arco desde esa mano; se suelta la palanca para saltar al punto marcado
     (solo al piso libre, dentro de la arena y a 9 m como máximo). La pantalla parpadea en negro un instante. */
  teleport(mx, mz, rdt) {
    const G = this.G, T = this.tp, mag = Math.hypot(mx, mz); T.cd = Math.max(0, T.cd - rdt);
    if (!T.aim) { if (mz < -0.6 && T.cd <= 0) T.aim = true; else return; }
    if (mz > 0.5) { T.aim = false; return; }                                                              // palanca hacia atrás: cancela
    const H = G.input.hands[G.settings.lefty ? 1 : 0];
    if (mag > 0.3) { if (H.present) this.tpArc(H.pos, H.dir); return; }
    T.aim = false; if (!T.ok) { G.audio.play('lock', { vol: 0.5 }); return; }
    // saltar: la cabeza queda sobre el punto elegido
    const rig = G.rig; G.camera.getWorldPosition(_a); rig.position.x += T.x - _a.x; rig.position.z += T.z - _a.z; this.vel.set(0, 0, 0); T.cd = 0.3;
    G.audio.play('blink', { vol: 0.7 }); G.input.hapticBoth(0.3, 40); if (G.ui.vr) G.ui.vr.blink = 1;
    G.fx.sparks(_b.set(T.x, 0.2, T.z), 10, { speed: 2.5, color: [0.4, 0.85, 1], size: 0.05, life: 0.5, grav: -1, spread: 1 }); G.fx.ring(_b, 0.1, 0.8, [0.4, 0.85, 1], 0.3);
  }
  tpArc(o, d) {
    const G = this.G, T = this.tp, out = this._wo || (this._wo = {}); let px = o.x, py = o.y, pz = o.z, vx = d.x * TP_V, vy = d.y * TP_V, vz = d.z * TP_V; T.n = 1; T.ok = false; T.pts[0].set(px, py, pz);
    G.camera.getWorldPosition(_c);
    for (let k = 1; k < TP_N; k++) {
      const nx = px + vx * TP_DT, ny = py + (vy - TP_G * TP_DT * 0.5) * TP_DT, nz = pz + vz * TP_DT; vy -= TP_G * TP_DT;
      _p.set(px, py, pz); _q.set(nx - px, ny - py, nz - pz); const len = _q.length(); _q.divideScalar(len || 1);
      const t = G.world.raycast(_p, _q, len, out);
      if (t >= 0) {
        T.pts[T.n++].copy(_p).addScaledVector(_q, t); const hx = T.pts[T.n - 1].x, hz = T.pts[T.n - 1].z;
        T.ok = out.c === 'suelo' && Math.hypot(hx - _c.x, hz - _c.z) <= TP_MAX && Math.hypot(hx, hz) <= CFG.ARENA_R - 0.6 && G.world.isFree(hx, hz, 0.4);
        T.x = hx; T.z = hz; return;
      }
      T.pts[T.n++].set(nx, ny, nz); px = nx; py = ny; pz = nz; if (py < -0.5) break;
    }
  }
  // se dibuja después de limpiar las líneas del cuadro (lo llama weapons.update)
  drawTeleport() {
    const G = this.G, T = this.tp; if (!T.aim || T.n < 2 || !G.renderer.xr.isPresenting) return;
    const S = G.fx.streaks, c = T.ok ? [0.35, 0.85, 1] : [1, 0.3, 0.25];
    for (let k = 1; k < T.n; k++) { const a = T.pts[k - 1], b = T.pts[k]; S.add(a.x, a.y, a.z, b.x, b.y, b.z, 0.012, c[0], c[1], c[2], 0.75, 1, 1); }
    const r = T.ok ? 0.35 : 0.2, y = 0.04; for (let k = 0; k < 16; k++) { const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2; S.add(T.x + Math.cos(a0) * r, y, T.z + Math.sin(a0) * r, T.x + Math.cos(a1) * r, y, T.z + Math.sin(a1) * r, 0.02, c[0], c[1], c[2], 0.9, 1, 1); }
  }

  setSlow(v) { this.slow = v; this.G.timeScale = v ? 0.38 : 1; this.G.audio.play(v ? 'charge' : 'ui', { dur: 0.4, vol: 0.7 }); this.G.ui.toast(v ? 'TIEMPO BALA' : '', 0.8); }

  rotateAroundHead(ang) {
    const G = this.G, rig = G.rig; G.camera.getWorldPosition(_a);
    const y = rig.position.y; _b.copy(rig.position).sub(_a); _b.applyAxisAngle(UP, ang); rig.position.copy(_a).add(_b); rig.position.y = y; rig.rotation.y += ang;
  }

  hurt(amount, from) {
    const G = this.G;
    if (!this.alive || this.iframes > 0 || G.state !== 'playing' || G.godMode) return false;
    amount = G.abilities.modHurt(amount * (G.enemyDmg || 1) * (G.modTaken || 1)); this.stats.dmgTaken += amount; let d = amount;
    if (G.stats) G.stats.takenDmg(Math.min(amount, Math.max(0, this.hp) + this.shield), G.srcE);
    if (G.srcE && G.srcE.onDealt) G.srcE.onDealt(amount);                                                // élite vampírico
    if (this.shield > 0) { const ab = Math.min(this.shield, d); this.shield -= ab; d -= ab; G.audio.play('shieldHit'); }
    const hp0 = this.hp; this.hp -= d; this.iframes = 0.32;
    if (hp0 > this.hpMax * 0.25 && this.hp > 0 && this.hp <= this.hpMax * 0.25 && G.voice) G.voice.say('Vida baja', { key: 'lowhp', cool: 25 });
    G.fx.hurt = 1; G.fx.shakeAmt = Math.max(G.fx.shakeAmt, G.renderer.xr.isPresenting ? 0 : 0.4); G.audio.play('hurt');
    // vibración: más fuerte en la mano del lado de donde vino el golpe
    if (from && from.x !== undefined) { G.camera.getWorldDirection(_c); const rx = -_c.z, rz = _c.x, dx = from.x - G.head.x, dz = from.z - G.head.z, l = Math.hypot(dx, dz) || 1, side = (dx * rx + dz * rz) / l / (Math.hypot(rx, rz) || 1); G.input.haptic(0, 0.55 + 0.4 * Math.max(0, -side), 140); G.input.haptic(1, 0.55 + 0.4 * Math.max(0, side), 140); }
    else G.input.hapticBoth(0.85, 140);
    G.ui.damageFrom(from, false, amount);
    if (this.hp <= 0) { if (G.abilities.tryRevive()) return true; this.hp = 0; this.alive = false; G.gameOver(); return true; }
    G.abilities.onHurt(amount, from);
    return true;
  }
  heal(n) { this.hp = Math.min(this.hpMax, this.hp + n); }
  addShield(n) { this.shield = Math.min(this.shieldMax, this.shield + n); }

  // empuje por explosión cercana
  nudge(pos, radius) {
    const G = this.G, d = G.head.distanceTo(pos); if (d > radius || !this.alive) return;
    _a.copy(G.head).sub(pos); _a.y = 0; if (_a.lengthSq() < 1e-4) return; _a.normalize().multiplyScalar(clamp(1 - d / radius, 0, 1) * 7.5);
    this.vel.x += _a.x; this.vel.z += _a.z;
  }
}
