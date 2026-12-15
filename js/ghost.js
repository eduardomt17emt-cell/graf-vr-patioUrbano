/* global btoa, atob */
// ghost.js — FANTASMA DE TU MEJOR PARTIDA
//   Mientras juegas se graba tu recorrido (posición de la cabeza, hacia dónde miras y tu puntaje, 5 veces por segundo).
//   Si terminas con más puntos que tu mejor partida en esa arena y modo, esa grabación pasa a ser tu fantasma.
//   En la siguiente partida una silueta azul translúcida repite ese recorrido al mismo ritmo y, al empezar cada oleada,
//   un aviso te dice si vas arriba o abajo de tu mejor partida. Es solo visual: no estorba ni recibe disparos.
//   Se guarda solo en este navegador (una grabación por arena y modo, hasta 40 minutos).
import * as THREE from 'three';
import { fmt } from './hudutil.js';

const DT = 0.2, MAXN = 12000, KEY = 'patioUrbano.fantasma.';
const _d = new THREE.Vector3();
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

export class Ghost {
  constructor(G) {
    this.G = G; this.rec = null; this.play = null; this.t = 0; this.acc = 0; this.passed = false; this.endSaid = false; this.cmpWave = 0;
    this.build();
  }
  key(mode) { return KEY + this.G.world.arena.id + '.' + mode; }
  modeOf() { return this.G.rush ? 'jefes' : 'normal'; }
  load(mode) {
    try {
      const o = JSON.parse(localStorage.getItem(this.key(mode)) || 'null'); if (!o || !o.p) return null;
      const u = unb64(o.p), n = Math.floor(u.length / 12), dv = new DataView(u.buffer); const pts = new Float32Array(n * 5);
      for (let i = 0; i < n; i++) { const k = i * 12; pts[i * 5] = dv.getInt16(k, true) / 50; pts[i * 5 + 1] = dv.getInt16(k + 2, true) / 50; pts[i * 5 + 2] = dv.getInt16(k + 4, true) / 100; pts[i * 5 + 3] = dv.getInt16(k + 6, true) / 1000; pts[i * 5 + 4] = dv.getUint32(k + 8, true); }
      return { s: o.s, w: o.w, d: o.d, n: o.n, len: n, pts };
    } catch (e) { return null; }
  }
  best(mode = 'normal') { try { const o = JSON.parse(localStorage.getItem(this.key(mode)) || 'null'); return o ? { s: o.s, w: o.w, d: o.d } : null; } catch (e) { return null; } }

  /* ───── silueta ───── */
  build() {
    const G = this.G, g = new THREE.Group(); g.name = 'fantasma'; g.visible = false;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.8, 1), transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), mat); head.scale.set(1, 1.12, 1);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.95, 1), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); visor.position.set(0, 0.01, -0.14);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 4, 12), mat); body.position.y = -0.62;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.08, 0.7, 10, 1, true), mat); legs.position.y = -1.22;
    const hands = [-1, 1].map((sx) => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat); h.position.set(0.3 * sx, -0.48, -0.32); return h; });
    this.pivot = new THREE.Group(); this.pivot.add(head, visor, body, legs, ...hands); g.add(this.pivot);
    // etiqueta que siempre mira a la cámara
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; this.lab = cv; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; this.labTex = tx;
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, fog: false })); this.tag.scale.set(0.9, 0.225, 1); this.tag.position.y = 0.36; this.tag.renderOrder = 18; g.add(this.tag);
    this.mat = mat; this.group = g; G.scene.add(g);
  }
  label(text) {
    const c = this.lab.getContext && this.lab.getContext('2d'); if (!c) return;
    c.clearRect(0, 0, 256, 64); c.fillStyle = 'rgba(10,30,60,.55)'; c.beginPath(); if (c.roundRect) c.roundRect(4, 8, 248, 48, 14); else c.rect(4, 8, 248, 48); c.fill();
    c.font = '800 22px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#9fe6ff'; c.fillText(text, 128, 40, 236); this.labTex.needsUpdate = true;
  }

  /* ───── partida ───── */
  // al empezar (o continuar) una partida
  start({ demo = false, cp = null } = {}) {
    const G = this.G; this.t = 0; this.acc = 0; this.passed = false; this.endSaid = false; this.cmpWave = 0;
    // se graba solo una partida completa (desde la oleada 1 o desde el primer jefe en jefes seguidos), sin continuar
    this.rec = !demo && !cp ? { n: 0, buf: new DataView(new ArrayBuffer(MAXN * 12)) } : null;
    this.play = G.settings.ghost !== false && !demo && !cp && !G.mr ? this.load(this.modeOf()) : null;
    this.group.visible = false; if (this.play) this.label('TU MEJOR: ' + fmt(this.play.s));
  }
  stop() { this.rec = null; this.play = null; this.group.visible = false; }
  // ¿la partida que terminó supera a la grabada? entonces se guarda como fantasma nuevo
  commit(score, wave) {
    const G = this.G, R = this.rec; if (!R || R.n < 10 || G.demo) return false; const mode = this.modeOf(), b = this.best(mode);
    if (b && b.s >= score) return false;
    try { localStorage.setItem(this.key(mode), JSON.stringify({ s: Math.round(score), w: wave, d: new Date().toLocaleDateString('es-MX'), n: G.settings.initials, p: b64(new Uint8Array(R.buf.buffer, 0, R.n * 12)) })); } catch (e) { return false; }
    return true;                                                                 // (sigue grabando: en el infinito se vuelve a guardar si mejoras)
  }
  update(rdt) {
    const G = this.G; if (G.state !== 'playing') { if (G.state !== 'paused' && G.state !== 'upgrade' && G.state !== 'dying') this.group.visible = false; return; }
    if (G.tutorial && G.tutorial.on) return;                                     // el tutorial no cuenta
    this.t += rdt; this.acc += rdt;
    if (this.acc >= DT) {                                                         // grabar
      this.acc -= DT; const R = this.rec;
      if (R && R.n < MAXN) { G.camera.getWorldDirection(_d); const yaw = Math.atan2(_d.x, _d.z), k = R.n * 12, dv = R.buf; const cl = (v) => Math.max(-32767, Math.min(32767, Math.round(v)));
        dv.setInt16(k, cl(G.head.x * 50), true); dv.setInt16(k + 2, cl(G.head.z * 50), true); dv.setInt16(k + 4, cl(G.head.y * 100), true); dv.setInt16(k + 6, cl(yaw * 1000), true); dv.setUint32(k + 8, Math.max(0, Math.round(G.score.value)), true); R.n++; }
    }
    const P = this.play; if (!P) return;
    if (!this.passed && G.score.value > P.s && G.score.value > 2000) { this.passed = true; G.ui.toast('¡SUPERASTE A TU FANTASMA!', 1.6, 'Ya tienes más puntos que tu mejor partida'); G.audio.play('win', { vol: 0.4, pitch: 1.4 }); }
    const f = this.t / DT, i = Math.floor(f), a = f - i;
    if (i >= P.len - 1) {                                                         // ahí terminó tu mejor partida
      if (!this.endSaid) { this.endSaid = true; G.ui.hint('Aquí terminó tu mejor partida (' + fmt(P.s) + ' pts, oleada ' + P.w + '). ' + (G.score.value > P.s ? '¡Ya la superaste!' : 'Sigue para superarla.'), 4); }
      this.group.visible = false; return;
    }
    const p = P.pts, j = i * 5, q = j + 5, lerp = (x, y) => x + (y - x) * a;
    let dy = p[q + 3] - p[j + 3]; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const x = lerp(p[j], p[q]), z = lerp(p[j + 1], p[q + 1]), y = lerp(p[j + 2], p[q + 2]), yaw = p[j + 3] + dy * a;
    // no se muestra si está casi encima de ti (para no tapar la vista)
    const near = Math.hypot(x - G.head.x, z - G.head.z) < 0.9; this.group.visible = !near;
    this.group.position.set(x, y, z); this.pivot.rotation.y = yaw + Math.PI;
    this.mat.opacity = 0.26 + 0.08 * Math.sin(G.rtime * 3);
    const gs = lerp(p[j + 4], p[q + 4]);
    if (G.wave !== this.cmpWave && G.waves.phase === 'intro' && G.wave > 1) { this.cmpWave = G.wave; const dlt = Math.round(G.score.value - gs); G.ui.hint('Tu fantasma llevaba ' + fmt(gs) + ' pts en este momento · vas ' + (dlt >= 0 ? '+' : '−') + fmt(Math.abs(dlt)), 3.2); }
  }
}
