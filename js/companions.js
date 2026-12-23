// companions.js — 5.3: personajes del MODO HISTORIA en 3D.
//   CHISPA: el dron asistente vuela junto a ti durante los capítulos (a tu derecha, a la altura del hombro). Cuando habla,
//           su visor y su antena brillan y se mece; en las escenas se queda donde estás tú para que la cámara lo vea.
//   NPC:    Don Manuel en su puesto del tianguis, la Ing. Valeria Soto con su bata y su tableta, e Iván con su chaleco de la RED MANTIS.
//           Respiran, te siguen con la mirada y, cuando dicen su línea, mueven la cabeza y los brazos.
// Geometría fusionada con la paleta compartida (pocas llamadas de dibujo) y luz de contorno como los enemigos.
import * as THREE from 'three';
import { merge, bx, cy, sp, tor, cn, oc, mirror, ring, lazy, rod } from './enemybase.js';
import { Billboards } from './billboards.js';
import { addRim } from './rim.js';
import { damp, clamp, TAU } from './util.js';
import { CFG } from './config.js';

const HP = Math.PI / 2, _v = new THREE.Vector3(), _f = new THREE.Vector3(), _w = new THREE.Vector3();

const geos = lazy(() => {
  const g = {};
  // CHISPA: cuerpo blanco con visor cian, dos ojitos, propulsores laterales, antena con chispa y emisor de escudo abajo
  g.chispa = merge([
    sp(0.17, 'white', 0, 0, 0, 1, 0.88, 1.05, 16), sp(0.12, 'eyeCyan', 0, 0.015, -0.115, 1.25, 0.62, 0.6, 14), ...mirror([sp(0.026, 'abyss', 0.045, 0.028, -0.172, 1, 1.4, 0.6, 8)]),
    tor(0.172, 0.018, 'metalMid', 0, -0.02, 0, HP, 0, 0, 24), ...mirror([cy(0.05, 0.06, 0.1, 'metalMid', 0.2, -0.01, 0.02, 0, 0, HP, 10), tor(0.05, 0.012, 'neon', 0.25, -0.01, 0.02, 0, HP, 0, 14)]),
    rod(0, 0.13, 0.03, 0.03, 0.29, 0.06, 0.012, 0.008, 'metalLight', 5), oc(0.035, 'flame', 0.03, 0.31, 0.06, 1, 1.4, 1), tor(0.06, 0.012, 'neon', 0, -0.15, 0, HP, 0, 0, 14),
    bx(0.08, 0.02, 0.02, 'eyeCyan', 0, 0.09, 0.15),
  ]);
  // personas (≈1.7 m): piernas, cadera, torso, cabeza; los brazos y la cabeza van aparte para animarlos
  const head = (skin, hair, extra = []) => merge([sp(0.115, skin, 0, 0, 0, 0.92, 1.05, 0.98, 14), sp(0.118, hair, 0, 0.05, 0.035, 0.98, 0.8, 0.94, 14), ...mirror([sp(0.016, 'black', 0.04, 0.01, -0.105, 1, 1, 0.5, 6)]), bx(0.03, 0.045, 0.03, skin, 0, -0.02, -0.115), ...extra]);
  const arm = (shirt, skin) => merge([rod(0, 0, 0, 0, -0.3, 0.02, 0.05, 0.045, shirt, 6), rod(0, -0.3, 0.02, 0, -0.56, -0.02, 0.042, 0.036, shirt, 6), sp(0.045, skin, 0, -0.6, -0.02, 1, 1.1, 0.8, 8)]);
  // DON MANUEL: camisa roja, mandil blanco, panza, bigote, cabello canoso y gorra
  g.manuelBody = merge([...mirror([bx(0.14, 0.82, 0.16, 'denim', 0.09, 0.41, 0), bx(0.15, 0.07, 0.22, 'black', 0.09, 0.03, -0.03)]), bx(0.36, 0.14, 0.22, 'denim', 0, 0.86, 0),
    bx(0.42, 0.5, 0.26, 'red', 0, 1.17, 0), sp(0.2, 'red', 0, 1.02, -0.06, 1.05, 0.9, 0.85, 12), bx(0.36, 0.62, 0.02, 'white', 0, 1.03, -0.17), bx(0.36, 0.02, 0.2, 'white', 0, 1.06, -0.06), cy(0.07, 0.08, 0.08, 'skin', 0, 1.45, 0, 0, 0, 0, 10)]);
  g.manuelHead = head('skin', 'gray', [bx(0.12, 0.025, 0.03, 'gray', 0, -0.045, -0.115), sp(0.125, 'red', 0, 0.06, 0.01, 1, 0.55, 1.05, 12), bx(0.16, 0.02, 0.12, 'red', 0, 0.045, -0.13)]);
  g.manuelArm = arm('red', 'skin');
  // VALERIA: bata blanca larga, blusa morada, cabello negro con chongo, lentes y tableta
  g.valeriaBody = merge([...mirror([bx(0.12, 0.8, 0.14, 'abyss', 0.08, 0.4, 0), bx(0.12, 0.06, 0.2, 'black', 0.08, 0.03, -0.03)]), bx(0.32, 0.14, 0.2, 'abyss', 0, 0.86, 0),
    bx(0.36, 0.5, 0.22, 'purple', 0, 1.17, 0), ...mirror([bx(0.1, 1.0, 0.25, 'white', 0.14, 0.95, 0.005)]), bx(0.34, 0.55, 0.04, 'white', 0, 1.15, 0.11), cy(0.06, 0.07, 0.08, 'skin', 0, 1.45, 0, 0, 0, 0, 10)]);
  g.valeriaHead = head('skin', 'hair', [sp(0.07, 'hair', 0, 0.06, 0.12, 1, 1, 1, 10), bx(0.17, 0.035, 0.012, 'black', 0, 0.015, -0.118), ...mirror([bx(0.06, 0.035, 0.008, 'glass', 0.045, 0.015, -0.121)])]);
  g.valeriaArm = arm('white', 'skin'); g.tablet = merge([bx(0.2, 0.14, 0.015, 'metalDark', 0, 0, 0), bx(0.18, 0.12, 0.004, 'eyeCyan', 0, 0, -0.009)]);
  // IVÁN: chaleco naranja de la RED MANTIS con franjas reflejantes, playera azul, gorra azul y casco a la cintura
  g.ivanBody = merge([...mirror([bx(0.14, 0.82, 0.16, 'khaki', 0.09, 0.41, 0), bx(0.15, 0.08, 0.22, 'rubber', 0.09, 0.03, -0.03)]), bx(0.34, 0.14, 0.2, 'khaki', 0, 0.86, 0),
    bx(0.38, 0.5, 0.22, 'blue', 0, 1.17, 0), bx(0.4, 0.46, 0.24, 'orange', 0, 1.15, 0), bx(0.41, 0.04, 0.25, 'white', 0, 1.06, 0), bx(0.41, 0.04, 0.25, 'white', 0, 1.24, 0), cy(0.07, 0.08, 0.08, 'skinDark', 0, 1.45, 0, 0, 0, 0, 10),
    sp(0.11, 'yellow', 0.22, 0.86, 0.05, 1, 0.75, 1, 10)]);
  g.ivanHead = head('skinDark', 'hair', [sp(0.125, 'blue', 0, 0.06, 0.01, 1, 0.55, 1.05, 12), bx(0.15, 0.02, 0.12, 'blue', 0, 0.045, -0.13)]);
  g.ivanArm = arm('blue', 'skinDark');
  // puesto de tacos de Don Manuel: mesa, comal humeante, toldo rosa y letrero
  g.stand = merge([bx(1.6, 0.06, 0.8, 'wood', 0, 0.9, 0), ...[[-0.72, -0.34], [0.72, -0.34], [-0.72, 0.34], [0.72, 0.34]].map(([x, z]) => bx(0.06, 0.9, 0.06, 'metalMid', x, 0.45, z)),
    cy(0.32, 0.32, 0.04, 'black', 0.3, 0.95, 0, 0, 0, 0, 18), cy(0.18, 0.2, 0.12, 'metalLight', -0.4, 1.0, 0.1, 0, 0, 0, 12), ...[0, 1, 2].map((i) => sp(0.05, i % 2 ? 'lime' : 'red', -0.5 + i * 0.12, 0.97, -0.25, 1, 0.6, 1, 8)),
    ...[[-0.78, -0.4], [0.78, -0.4], [-0.78, 0.4], [0.78, 0.4]].map(([x, z]) => bx(0.04, 1.3, 0.04, 'metalMid', x, 1.55, z)), bx(1.8, 0.04, 1.0, 'pink', 0, 2.22, 0, 0.12, 0, 0), bx(1.2, 0.3, 0.03, 'yellow', 0, 2.0, -0.5)]);
  return g;
});

const WHO = {
  M: { body: 'manuelBody', head: 'manuelHead', arm: 'manuelArm', h: 1.62, name: 'DON MANUEL' },
  V: { body: 'valeriaBody', head: 'valeriaHead', arm: 'valeriaArm', h: 1.62, name: 'VALERIA', tablet: true },
  I: { body: 'ivanBody', head: 'ivanHead', arm: 'ivanArm', h: 1.64, name: 'IVÁN' },
};

export class Companions {
  constructor(G) { this.G = G; this.on = false; this.npcs = []; this.ch = null; this.t = 0; }
  mat() { if (!this._mat) { this.rim = { value: new THREE.Color(0.16, 0.22, 0.34) }; this._mat = addRim(this.G.world.palMat.clone(), this.rim, 'historia', 0.9); this._mat.name = 'historia'; } return this._mat; }
  // arranca con el capítulo: CHISPA y los personajes que salen en él
  start(C) {
    this.ev = null;
    this.stop(); const G = this.G, gm = geos(), M = this.mat(); this.on = true; this.ch = C;
    const ch = new THREE.Group(); ch.name = 'chispa'; const body = new THREE.Mesh(gm.chispa, M); body.castShadow = true; ch.add(body); G.scene.add(ch);
    this.bb = new Billboards(6, { renderOrder: 16 }); G.scene.add(this.bb.mesh); for (let i = 0; i < 4; i++) this.bb.add(0, -200, 0, 0, 0, 0, 0, 0);
    this.chispa = { g: ch, body, p: new THREE.Vector3().copy(G.head), talk: 0, yaw: 0 };
    for (const n of C.npcs || []) this.addNpc(n);
  }
  addNpc(n) {
    const G = this.G, gm = geos(), M = this.mat(), W = WHO[n.who]; if (!W) return;
    const R = (n.r || 0.62) * CFG.ARENA_R; let p = null;
    for (let k = 0; k < 14 && !p; k++) { const a = (n.a || 0) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.22, r = R - (k > 7 ? 3 : 0), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!G.world.isFree || G.world.isFree(x, z, n.stand ? 1.4 : 0.7)) p = { x, z }; }
    if (!p) p = { x: Math.cos(n.a || 0) * R, z: Math.sin(n.a || 0) * R };
    const g = new THREE.Group(); g.name = 'npc-' + n.who; g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(p.x, p.z);         // de cara al centro de la arena
    const body = new THREE.Mesh(gm[W.body], M), head = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
    head.position.set(0, W.h, 0); head.add(new THREE.Mesh(gm[W.head], M)); armL.position.set(0.24, 1.38, 0); armR.position.set(-0.24, 1.38, 0);
    armL.add(new THREE.Mesh(gm[W.arm], M)); armR.add(new THREE.Mesh(gm[W.arm], M)); g.add(body, head, armL, armR);
    if (W.tablet) { const t = new THREE.Mesh(gm.tablet, M); t.position.set(0, -0.58, -0.1); t.rotation.x = -0.9; armR.add(t); armR.rotation.x = -0.9; }
    if (n.stand) { const st = new THREE.Mesh(gm.stand, M); st.position.set(0, 0, -0.75); st.castShadow = true; g.add(st); g.add(this.sign(-0.75)); }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); G.scene.add(g);
    this.npcs.push({ who: n.who, g, head, armL, armR, talk: 0, stand: !!n.stand, ph: Math.random() * TAU, tablet: !!W.tablet });
  }
  // letrero del puesto: «TACOS DON MANUEL · desde 1994» pintado en un canvas (se ve de los dos lados)
  sign(z) {
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 128 }), x = c.getContext('2d');
    x.fillStyle = '#ffcf33'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#d81b60'; x.fillRect(0, 0, 512, 14); x.fillRect(0, 114, 512, 14);
    x.textAlign = 'center'; x.fillStyle = '#5a1020'; x.font = '900 58px "Arial Black", Impact, sans-serif'; x.fillText('TACOS DON MANUEL', 256, 70, 490);
    x.font = 'italic 700 24px Georgia, serif'; x.fillStyle = '#7a2a10'; x.fillText('suadero · pastor · desde 1994', 256, 103);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.29), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
    m.position.set(0, 2.0, z - 0.52); m.rotation.y = Math.PI; m.name = 'letrero'; return m;
  }
  stop() {
    const G = this.G; this.on = false;
    if (this.chispa) { G.scene.remove(this.chispa.g); this.chispa = null; }
    for (const n of this.npcs) G.scene.remove(n.g); this.npcs = [];
    if (this.bb) { G.scene.remove(this.bb.mesh); this.bb.geo.dispose(); this.bb.mat.dispose(); this.bb = null; }
  }
  // quién está hablando ahora (escena o radio)
  speaker(S) { if (!S) return ''; if (S.dlg && S.dlg.who && !S.dlg.done) return S.dlg.who; if (S.radioCur && S.radioCur.who) return S.radioCur.who; return ''; }
  update(rdt, S) {
    if (!this.on || !this.chispa) return; const G = this.G; this.t += rdt;
    if (!S || !S.active) { this.stop(); return; }
    const who = this.speaker(S), C = this.chispa, H = G.head, vr = G.renderer.xr.isPresenting;
    // CHISPA: a tu derecha y un poco adelante; en las escenas, cerca de donde estás (la cámara de cine lo encuentra)
    G.camera.getWorldDirection(_f); _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize(); const rx = -_f.z, rz = _f.x;
    const cut = G.state === 'cutscene', cine = cut && !!S.cine, base = cine ? S.cine.save.pos : H, fwd = cine ? 0.6 : vr ? 1.2 : 1.15, side = cine ? 0.7 : vr ? 0.95 : 1.05, up = cine ? 0.1 : vr ? 0.12 : 0.42;   // 5.3: en el visor (sin cámara de cine) más lejos de la cara
    _v.set(base.x + rx * side + _f.x * fwd, (cine ? 1.75 : H.y) + up + Math.sin(this.t * 2.3) * 0.05, base.z + rz * side + _f.z * fwd);
    // 5.3: reacciones de CHISPA — explora hacia el chip de memoria dejando un rastro, festeja al limpiar la oleada y se sacude si te pegan fuerte
    const W = G.waves, ph = W && W.phase, P = G.player; this.ev = this.ev || { ph, hp: P.hp, spin: 0, shake: 0, cheer: 0, scout: 0, scoutCd: 4 }; const ev = this.ev;
    if (ev.ph === 'fight' && ph !== 'fight' && G.state === 'playing' && P.alive) { ev.spin = 1.1; ev.cheer = 1.8; }
    if (P.hp < ev.hp - 14) ev.shake = 0.5; ev.ph = ph; ev.hp = P.hp;
    ev.spin = Math.max(0, ev.spin - rdt); ev.shake = Math.max(0, ev.shake - rdt); ev.cheer = Math.max(0, ev.cheer - rdt);
    const chip = S.chip; ev.scoutCd -= rdt;
    if (chip && !cut && ph === 'fight' && ev.scout <= 0 && ev.scoutCd <= 0 && Math.hypot(chip.p.x - H.x, chip.p.z - H.z) > 6) { ev.scout = 2.2; ev.scoutCd = 9; }
    if (ev.scout > 0) {
      ev.scout -= rdt; const u = 1 - ev.scout / 2.2, k = Math.sin(Math.PI * clamp(u, 0, 1)) * 0.55;
      if (chip) { _v.x += (chip.p.x - _v.x) * k; _v.z += (chip.p.z - _v.z) * k; _v.y += (1.6 - _v.y) * k * 0.5; if (Math.random() < rdt * 30) G.fx.sparks(C.p, 1, { speed: 0.6, color: [0.4, 0.95, 1], size: 0.05, life: 0.9, grav: -0.2 }); }
    }
    if (ev.spin > 0) _v.y += Math.sin((1.1 - ev.spin) / 1.1 * Math.PI) * 0.35;
    const ob = G.play2 && G.play2.obj, hk = ob && ob.k === 'hack' && !cut;                         // 5.4: HACKEO: Chispa vuela a la terminal y la conecta con un rayo
    if (hk) { _v.set(ob.p.x + 0.4, 2.0 + Math.sin(this.t * 3) * 0.08, ob.p.z + 0.4); if (Math.random() < rdt * 20) G.fx.streaks.add(C.p.x, C.p.y, C.p.z, ob.p.x, 1.05, ob.p.z, 0.02, 0.3, 1, 0.6, 0.8, 1, 2.0); }
    C.p.x = damp(C.p.x, _v.x, ev.scout > 0 || hk ? 2.2 : 4, rdt); C.p.y = damp(C.p.y, _v.y, 4, rdt); C.p.z = damp(C.p.z, _v.z, ev.scout > 0 || hk ? 2.2 : 4, rdt);
    // 5.4: CHISPA ayuda en la pelea: cada tanto le lanza una descarga a la máquina más cercana a ella (poco daño, la aturde un instante)
    if (!cut && ph === 'fight' && G.state === 'playing' && P.alive) {
      ev.zap = (ev.zap === undefined ? 3 : ev.zap) - rdt; if (ev.zapT > 0) { ev.zapT -= rdt; const z = ev.zapE; if (z && !z.dead) G.fx.arc(C.p, z.center(_w), 0.035, [0.45, 0.95, 1], 1, 6, 0.4, 7); }
      if (ev.zap <= 0) {
        ev.zap = 4.5; let best = null, bd = 13; for (const e of G.enemies.list) { if (e.dead || !e.hittable || e.isOrb || e.cloaked || e.phased) continue; const q = e.group.position, d = Math.hypot(q.x - C.p.x, q.z - C.p.z); if (d < bd) { bd = d; best = e; } }
        if (best) { ev.zapE = best; ev.zapT = 0.22; if (G.story) G.story.zaps = (G.story.zaps || 0) + 1; const c = best.center(_w); G.enemies.damage(best, 10 + Math.min(G.wave, 25) * 0.6, c.clone(), { kind: 'chain' }); if (best.type !== 'boss' && !best.mini) best.stun = Math.max(best.stun || 0, 0.35); G.audio.play('zap', { pos: C.p, vol: 0.5, pitch: 1.4 }); G.fx.sparks(c, 8, { speed: 4, color: [0.45, 0.95, 1], size: 0.05, life: 0.35, grav: 2 }); }
      }
    }
    C.talk = damp(C.talk, who === 'C' ? 1 : 0, 8, rdt); const tk = C.talk * (0.5 + 0.5 * Math.sin(this.t * 14));
    C.g.position.copy(C.p); if (ev.shake > 0) C.g.position.x += Math.sin(this.t * 60) * 0.04 * ev.shake * 2;
    const want = Math.atan2(-_f.x, -_f.z) + (C.talk > 0.3 ? 0.5 : 0); C.yaw += (((want - C.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI) * Math.min(1, rdt * 5);
    C.g.rotation.set(Math.sin(this.t * 1.7) * 0.08 - tk * 0.12, C.yaw + (ev.spin > 0 ? (1.1 - ev.spin) / 1.1 * TAU : 0), Math.sin(this.t * 2.1) * 0.1 + (ev.shake > 0 ? Math.sin(this.t * 45) * 0.3 * ev.shake : 0));
    C.body.scale.setScalar(1 + tk * 0.06); C.g.visible = !(G.state === 'menu');
    const bb = this.bb; C.g.updateMatrixWorld(true);
    _v.set(0, 0.015, -0.13).applyMatrix4(C.g.matrixWorld); bb.set(0, _v.x, _v.y, _v.z, 0.32 + 0.25 * tk, 0.25, 0.85, 1, 0.22 + 0.4 * tk);
    _v.set(0.03, 0.31, 0.06).applyMatrix4(C.g.matrixWorld); bb.set(1, _v.x, _v.y, _v.z, 0.12 + 0.2 * tk + 0.04 * Math.sin(this.t * 9), 1, 0.75, 0.3, 0.55 + 0.4 * tk);
    for (const s of [-1, 1]) { _v.set(0.25 * s, -0.01, 0.06).applyMatrix4(C.g.matrixWorld); bb.set(s < 0 ? 2 : 3, _v.x, _v.y, _v.z, 0.14, 0.4, 0.95, 1, 0.3); }
    bb.update(this.t);
    // personajes: respiran, te miran y gesticulan cuando hablan
    for (const n of this.npcs) {
      n.talk = damp(n.talk, who === n.who ? 1 : 0, 6, rdt); const g = n.g, t = this.t + n.ph, k = n.talk;
      const dx = H.x - g.position.x, dz = H.z - g.position.z, aw = Math.atan2(-dx, -dz) - g.rotation.y, a = ((aw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      n.head.rotation.y = damp(n.head.rotation.y, clamp(a, -0.9, 0.9), 3, rdt); n.head.rotation.x = Math.sin(t * (k > 0.3 ? 7 : 0.8)) * (0.03 + 0.07 * k);
      g.children[0].scale.y = 1 + Math.sin(t * 1.6) * 0.008;
      const ch = ev.cheer > 0 ? Math.min(1, ev.cheer * 2) : 0;                                                     // 5.3: festejan cuando limpias la oleada
      n.armL.rotation.x = -0.05 + Math.sin(t * 0.9) * 0.04 - k * (0.5 + 0.35 * Math.sin(t * 4.2)) - ch * (2.5 + 0.25 * Math.sin(t * 9)); n.armL.rotation.z = 0.06 + k * 0.2 + ch * 0.3;
      if (!n.tablet) { n.armR.rotation.x = -0.05 + Math.sin(t * 0.9 + 1) * 0.04 - (n.stand ? 0.35 : 0) - k * 0.25 * (0.5 + 0.5 * Math.sin(t * 3.1)) - ch * (2.5 + 0.25 * Math.sin(t * 9 + 1)); n.armR.rotation.z = -0.06 - ch * 0.3; }
      if (ch) g.position.y = Math.abs(Math.sin(t * 7)) * 0.08 * ch; else g.position.y = 0;
      if (n.stand && Math.random() < rdt * 6) G.fx.puff(g.localToWorld(_v.set(0.3, 1.02, -0.75)), 0.35, 1.4, [0.75, 0.75, 0.78], 0.9);   // vapor del comal
    }
  }
}
