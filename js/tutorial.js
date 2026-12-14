// tutorial.js — tutorial corto (la primera vez que se juega, o desde el menú): moverse, disparar a 3 blancos de práctica,
// agarrar y lanzar una caja, esquivar, tiempo bala y ventilar. Las instrucciones muestran las teclas o botones reales
// (teclado, mando de consola o controles del Quest, incluido el modo zurdo). Se puede saltar desde la pausa.
import * as THREE from 'three';

const KEY = 'patioUrbanoVR_tutorial';
const _v = new THREE.Vector3(), _d = new THREE.Vector3();

function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const R = [[124, '#f4f4f4'], [104, '#e2402a'], [82, '#f4f4f4'], [60, '#e2402a'], [38, '#f4f4f4'], [18, '#ffcc22']];
  for (const [r, col] of R) { x.fillStyle = col; x.beginPath(); x.arc(128, 128, r, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; for (const [r] of R) { x.beginPath(); x.arc(128, 128, r, 0, Math.PI * 2); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Tutorial {
  constructor(G) {
    this.G = G; this.on = false; this.i = -1; this.targets = []; this.group = new THREE.Group(); this.group.name = 'tutorial'; G.scene.add(this.group);
    this.boardMat = null; this.postMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.6, metalness: 0.6 });
    const vrB = () => (G.settings.lefty ? { dash: 'X', slowmo: 'Y', vent: 'A', pause: 'B' } : { dash: 'A', slowmo: 'B', vent: 'X', pause: 'Y' });
    const vr = () => G.renderer.xr.isPresenting, pad = () => !vr() && G.input.lastDevice === 'pad', tch = () => !vr() && !pad() && G.touch;
    const btn = (a) => (vr() ? 'el botón ' + vrB()[a] : pad() ? G.input.label(a) : tch() ? 'el botón ' + G.input.label(a) : 'la tecla ' + G.input.label(a));
    this.STEPS = [
      { id: 'move', title: 'MUÉVETE', text: () => (vr() ? 'Camina con la palanca ' + (G.settings.lefty ? 'derecha' : 'izquierda') + ' (o con tu cuerpo)' : pad() ? 'Camina con la palanca izquierda' : tch() ? 'Camina con el pulgar izquierdo (aparece una palanca) y apunta arrastrando el derecho' : 'Camina con ' + ['up', 'left', 'down', 'right'].map((k) => G.input.label(k)).join(' ') + ' y mira con el ratón'),
        enter: () => { this.p0 = G.head.clone(); }, check: () => Math.hypot(G.head.x - this.p0.x, G.head.z - this.p0.z) > 2.5 },   // la cabeza: cuenta también caminar en VR
      { id: 'shoot', title: 'DISPARA', text: () => 'Derriba los 3 blancos' + (vr() ? ' con el gatillo de cada mano' : pad() ? ' con ' + G.input.label('fire') : tch() ? ' con el botón DISPARAR (arrástralo para apuntar)' : ' con clic izquierdo') + ' (' + this.broken + '/3)',
        enter: () => this.spawnTargets(), check: () => this.broken >= 3 },
      { id: 'grab', title: 'AGARRA Y LANZA', text: () => (vr() ? 'Apunta a la caja, mantén el grip para jalarla y suéltalo moviendo la mano para lanzarla' : pad() ? 'Mira la caja, mantén ' + G.input.label('grab') + ' para agarrarla y suéltalo para lanzarla' : tch() ? 'Mira la caja, mantén AGARRAR para jalarla y suéltalo para lanzarla' : 'Mira la caja, mantén clic derecho (o ' + G.input.label('grab') + ') para agarrarla y suelta para lanzarla'),
        enter: () => { this.t0 = G.physics.throws || 0; this.placeCrate(); }, check: () => (G.physics.throws || 0) > this.t0 },
      { id: 'dash', title: 'ESQUIVA', text: () => 'Haz un esquive rápido con ' + btn('dash') + ': por un instante no te hacen daño', check: () => G.player.dashT > 0 },
      { id: 'slow', title: 'TIEMPO BALA', text: () => 'Activa el tiempo bala con ' + btn('slowmo') + ' (vuelve a pulsarlo para quitarlo)', check: () => G.player.slow },
      { id: 'vent', title: 'VENTILA', text: () => 'Si tus armas se calientan, enfríalas con ' + btn('vent'), check: () => (G.weapons.ventCd || 0) > 0 },
    ];
  }
  static done() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } }
  static mark() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* sin almacenamiento */ } }

  start(then) {
    this.cleanup(); this.on = true; this.then = then; this.i = -1; this.broken = 0; this.wait = 0.6; this.t = 0;
    this.G.ui.toast('TUTORIAL', 2.2, '6 pasos cortos · puedes saltarlo desde la pausa'); this.G.voice.say('Tutorial. Seis pasos cortos.', { urgent: true });
  }
  get step() { return this.STEPS[this.i]; }
  show() { const s = this.step; if (!s) return; const txt = s.text(); if (txt !== this.lastTxt) { this.lastTxt = txt; this.G.ui.hint(s.title + ' · ' + txt, 9999); } }
  next() {
    this.i++; const s = this.step, G = this.G;
    if (!s) return this.finish(false);
    if (s.enter) s.enter(); this.lastTxt = ''; this.show(); this.t = 0;
    G.voice.say(s.title.charAt(0) + s.title.slice(1).toLowerCase() + '. ' + s.text().replace(/\(\d\/3\)/, ''), { urgent: true });
  }
  update(dt) {
    if (!this.on) return; const G = this.G; this.t += dt;
    for (const t of this.targets) this.animTarget(t, dt);
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.next(); return; }
    const s = this.step; if (!s) return;
    if (s.check()) { G.audio.play('pickup', { vol: 0.8 }); G.ui.toast('¡BIEN!', 0.9, (this.i + 1) + ' de ' + this.STEPS.length); G.input.hapticBoth(0.4, 60); this.wait = 1.0; if (s.id === 'slow') setTimeout(() => { if (G.player.slow) G.player.setSlow(false); }, 700); return; }
    if (this.t > 0.25) this.show();
    if (s.id === 'grab' && this.crate && Math.floor(this.t / 1.6) !== Math.floor((this.t - dt) / 1.6)) G.fx.ring(this.crate.body.position, 0.4, 1.6, [0.3, 0.9, 1], 0.6);   // pulso sobre la caja
  }
  finish(skipped) {
    const G = this.G; if (!this.on) return; this.on = false; this.cleanup(); Tutorial.mark(); G.ui.hint('', 0.01);
    G.ui.toast(skipped ? 'TUTORIAL SALTADO' : '¡TUTORIAL COMPLETO!', 2.0, 'Llegan las máquinas: ¡sobrevive!'); if (!skipped) G.voice.say('Tutorial completo. ¡A sobrevivir!', { urgent: true, hold: 2.5 });
    if (G.player.slow) G.player.setSlow(false);
    const f = this.then; this.then = null; if (f) f();
  }
  stop() { if (!this.on && !this.targets.length) return; this.on = false; this.then = null; this.cleanup(); this.G.ui.hint('', 0.01); }
  cleanup() {
    const W = this.G.world;
    for (const t of this.targets) { const k = W.colliders.indexOf(t.col); if (k >= 0) W.colliders.splice(k, 1); this.group.remove(t.g); }
    this.targets = []; this.crate = null;
  }

  /* — blancos de práctica: poste con diana; se derriban de un disparo (son colisionadores del escenario con aviso de impacto) — */
  spawnTargets() {
    const G = this.G, W = G.world, head = G.head; this.broken = 0;
    if (!this.boardMat) this.boardMat = new THREE.MeshStandardMaterial({ map: ringTex(), roughness: 0.6, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0, side: THREE.DoubleSide });
    G.camera.getWorldDirection(_d); _d.y = 0; if (_d.lengthSq() < 1e-4) _d.set(0, 0, -1); _d.normalize();
    const fx = _d.x, fz = _d.z, rx = -fz, rz = fx, spots = [];
    const cands = []; for (const dist of [8, 10, 7, 12, 6, 14]) for (const side of [0, -1, 1, -2, 2, -3, 3]) cands.push([dist, side * 2.6]);
    for (const [dist, lat] of cands) {
      if (spots.length >= 3) break; const x = head.x + fx * dist + rx * lat, z = head.z + fz * dist + rz * lat;
      if (Math.hypot(x, z) > W.arena.R - 4 || !W.isFree(x, z, 0.9) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < 2.4)) continue;
      _v.set(x - head.x, 1.5 - head.y, z - head.z); const L = _v.length(); _v.normalize(); const hit = W.raycast(head, _v, L);
      if (hit >= 0 && hit < L - 0.8) continue;                                          // que se vea desde donde estás
      spots.push([x, z]);
    }
    while (spots.length < 3) spots.push([head.x + fx * 6 + rx * (spots.length - 1) * 2.4, head.z + fz * 6 + rz * (spots.length - 1) * 2.4]);
    for (const [x, z] of spots) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(head.x - x, head.z - z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.2, 8), this.postMat); post.position.y = 0.6; post.castShadow = true;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.08, 16), this.postMat); base.position.y = 0.04;
      const pivot = new THREE.Group(); pivot.position.y = 1.15; const board = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), this.boardMat); board.position.y = 0.42; pivot.add(board);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 32), this.postMat); rim.position.y = 0.42; pivot.add(rim);
      g.add(post, base, pivot); this.group.add(g);
      const t = { g, pivot, x, z, down: false, k: 0, col: null }; t.col = { k: 'c', x, z, r: 0.48, h: 2.1, onHit: () => this.hitTarget(t) }; W.colliders.push(t.col); this.targets.push(t);
      G.fx.ring(_v.set(x, 0.05, z), 0.3, 1.8, [1, 0.8, 0.3], 0.7);
    }
  }
  hitTarget(t) {
    if (t.down) return; const G = this.G; t.down = true; this.broken++;
    const k = G.world.colliders.indexOf(t.col); if (k >= 0) G.world.colliders.splice(k, 1);
    _v.set(t.x, 1.55, t.z); G.fx.sparks(_v, 14, { speed: 5, color: [1, 0.75, 0.3], size: 0.07, life: 0.4 }); G.audio.play('headshot', { pos: _v, vol: 0.9 }); G.fx.popup('¡BLANCO!', _v, '#ffd27a', 0.9);
  }
  animTarget(t, dt) { if (t.down && t.k < 1) { t.k = Math.min(1, t.k + dt * 4); t.pivot.rotation.x = -Math.PI / 2 * (1 - Math.pow(1 - t.k, 3)); } }

  /* — la caja para agarrar: la más cercana se pone frente al jugador — */
  placeCrate() {
    const G = this.G, P = G.physics, head = G.head; G.camera.getWorldDirection(_d); _d.y = 0; _d.normalize();
    const props = P.props.filter((p) => p.kind === 'crate' && !p.held); if (!props.length) { this.crate = null; return; }
    let best = props[0], bd = 1e9; for (const p of props) { const d = Math.hypot(p.body.position.x - head.x, p.body.position.z - head.z); if (d < bd) { bd = d; best = p; } }
    let x = head.x + _d.x * 2.2 - _d.z * 0.8, z = head.z + _d.z * 2.2 + _d.x * 0.8;
    if (!G.world.isFree(x, z, 0.6)) { x = head.x + _d.x * 2.2; z = head.z + _d.z * 2.2; }
    best.body.position.set(x, 0.6, z); best.body.velocity.setZero(); best.body.angularVelocity.setZero(); best.body.quaternion.set(0, 0, 0, 1); if (best.body.wakeUp) best.body.wakeUp();
    this.crate = best; G.fx.ring(best.body.position, 0.4, 1.6, [0.3, 0.9, 1], 0.6);
  }
}
