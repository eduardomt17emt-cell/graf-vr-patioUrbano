// story.js — MODO HISTORIA "LA NOCHE DE LAS MÁQUINAS" (102)
// 6 capítulos (uno por arena) con misiones armadas a mano, escenas con retrato y texto que se escribe solo, voz por personaje,
// tarjeta de título con barras de cine y cámara que sobrevuela la arena (PC/teléfono), panel de diálogo propio en VR,
// chips de memoria para coleccionar (ARCHIVO), estrellas por capítulo, 3 dificultades, final con epílogo y créditos.
import * as THREE from 'three';
import { ARENA, ARENAS, CFG, chooseArena } from './config.js';
import { CAST, CHAPTERS, DIFFS, EPILOGUE, CHIP_TOTAL } from './storydata.js';
import { BOSS_NAMES } from './waves.js';
import { words } from './voice.js';

const SAVE = 'patioUrbano.historia', PEND = 'patioUrbano.historiaPendiente';
const TAU = Math.PI * 2;
const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const arenaName = (id) => (ARENAS.find((a) => a.id === id) || {}).name || id;
const fmt = (n) => Math.round(n).toLocaleString('es-MX');
const _v = new THREE.Vector3();

/* ───── retratos dibujados en un canvas (los mismos para la pantalla y para el visor) ───── */
export function drawPortrait(c, who, s, t = 0) {
  const P = CAST[who] || CAST.N, col = P.color;
  c.save(); c.clearRect(0, 0, s, s);
  const g = c.createRadialGradient(s / 2, s * 0.42, s * 0.05, s / 2, s / 2, s * 0.7); g.addColorStop(0, col + '55'); g.addColorStop(1, '#050a16');
  c.fillStyle = g; rr(c, 2, 2, s - 4, s - 4, s * 0.16); c.fill();
  c.strokeStyle = col; c.lineWidth = s * 0.03; c.stroke();
  // líneas de escaneo
  c.globalAlpha = 0.12; c.fillStyle = '#ffffff'; for (let y = (t * 30) % 6; y < s; y += 6) c.fillRect(0, y, s, 1); c.globalAlpha = 1;
  const cx = s / 2, k = s / 100;
  const bust = (shirt) => { c.fillStyle = shirt; c.beginPath(); c.ellipse(cx, s * 1.02, 38 * k, 30 * k, 0, Math.PI, 0); c.fill(); c.fillStyle = '#c48c68'; c.fillRect(cx - 7 * k, 62 * k, 14 * k, 12 * k); };
  const head = (skin) => { c.fillStyle = skin; c.beginPath(); c.ellipse(cx, 48 * k, 17 * k, 20 * k, 0, 0, TAU); c.fill(); };
  const eyes = (y = 47, blink = Math.sin(t * 1.7) > 0.985) => { c.fillStyle = '#1a1210'; if (blink) { c.fillRect(cx - 9 * k, y * k, 6 * k, 1.4 * k); c.fillRect(cx + 3 * k, y * k, 6 * k, 1.4 * k); } else { c.beginPath(); c.arc(cx - 6 * k, y * k, 2 * k, 0, TAU); c.arc(cx + 6 * k, y * k, 2 * k, 0, TAU); c.fill(); } };
  if (who === 'R') {
    bust('#2a3b58'); c.fillStyle = '#2a1a14'; c.beginPath(); c.ellipse(cx, 42 * k, 20 * k, 20 * k, 0, Math.PI, 0); c.fill(); c.beginPath(); c.arc(cx + 14 * k, 32 * k, 8 * k, 0, TAU); c.fill();   // cabello con chongo
    head('#c98f6b'); eyes(); c.fillStyle = '#7a3b2e'; c.fillRect(cx - 4 * k, 58 * k, 8 * k, 1.6 * k);
    c.strokeStyle = col; c.lineWidth = 3.5 * k; c.beginPath(); c.arc(cx, 46 * k, 22 * k, Math.PI * 1.05, Math.PI * 1.95); c.stroke();                  // diadema
    c.fillStyle = col; c.fillRect(cx - 24 * k, 42 * k, 6 * k, 12 * k); c.beginPath(); c.moveTo(cx - 21 * k, 54 * k); c.quadraticCurveTo(cx - 18 * k, 64 * k, cx - 6 * k, 62 * k); c.stroke();   // micrófono
  } else if (who === 'C') {
    const by = 50 + Math.sin(t * 3) * 3;
    c.strokeStyle = '#9fb6d6'; c.lineWidth = 2 * k; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(cx + sx * 14 * k, (by - 18) * k); c.lineTo(cx + sx * 24 * k, (by - 26) * k); c.stroke(); c.save(); c.translate(cx + sx * 24 * k, (by - 27) * k); c.scale(1, 0.22); c.beginPath(); c.arc(0, 0, (10 + Math.sin(t * 40) * 2) * k, 0, TAU); c.restore(); c.stroke(); }
    c.fillStyle = '#1c2a3e'; c.beginPath(); c.arc(cx, by * k, 26 * k, 0, TAU); c.fill(); c.strokeStyle = col; c.lineWidth = 3 * k; c.stroke();
    c.shadowColor = col; c.shadowBlur = 18 * k; c.fillStyle = col; const ex = Math.sin(t * 0.9) * 5; c.beginPath(); c.arc(cx + ex * k, by * k, 10 * k, 0, TAU); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(cx + (ex + 3) * k, (by - 3) * k, 3 * k, 0, TAU); c.fill();
    c.strokeStyle = col; c.lineWidth = 2 * k; c.beginPath(); c.arc(cx, (by + 14) * k, 6 * k, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();          // sonrisa
  } else if (who === 'M') {
    bust('#f2f2ee'); c.fillStyle = '#b6382c'; c.fillRect(cx - 30 * k, 82 * k, 60 * k, 20 * k);                                                   // mandil
    head('#b57a55'); eyes(48); c.fillStyle = '#d9d4cc'; c.beginPath(); c.ellipse(cx, 57 * k, 11 * k, 4 * k, 0, 0, TAU); c.fill();                  // bigote canoso
    c.fillStyle = '#c42f2f'; c.beginPath(); c.ellipse(cx, 34 * k, 19 * k, 10 * k, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 4 * k, 32 * k, 26 * k, 4 * k);   // gorra
    c.fillStyle = '#ffffff'; c.font = `900 ${7 * k}px ${FONT}`; c.textAlign = 'center'; c.fillText('TACOS', cx, 92 * k);
  } else if (who === 'V') {
    bust('#e9edf5'); c.fillStyle = '#2b3550'; c.fillRect(cx - 6 * k, 74 * k, 12 * k, 26 * k);
    c.fillStyle = '#1b1222'; c.beginPath(); c.ellipse(cx, 44 * k, 21 * k, 23 * k, 0, Math.PI * 0.9, Math.PI * 2.1); c.fill(); c.beginPath(); c.ellipse(cx + 20 * k, 56 * k, 5 * k, 16 * k, 0.3, 0, TAU); c.fill();   // cola de caballo
    head('#d8a585'); eyes();
    c.strokeStyle = col; c.lineWidth = 2.4 * k; c.strokeRect(cx - 11 * k, 43 * k, 9 * k, 7 * k); c.strokeRect(cx + 2 * k, 43 * k, 9 * k, 7 * k); c.beginPath(); c.moveTo(cx - 2 * k, 46 * k); c.lineTo(cx + 2 * k, 46 * k); c.stroke();   // lentes
    c.fillStyle = '#8a4a52'; c.fillRect(cx - 4 * k, 58 * k, 8 * k, 1.6 * k);
  } else if (who === 'O') {
    c.fillStyle = '#0a0306'; c.beginPath(); c.arc(cx, 50 * k, 32 * k, 0, TAU); c.fill();
    for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(255,59,79,' + (0.35 + 0.2 * i) + ')'; c.lineWidth = 2 * k; c.beginPath(); c.ellipse(cx, 50 * k, (36 - i * 8) * k, (12 + i * 6) * k, t * (0.6 + i * 0.4) * (i % 2 ? -1 : 1), 0, TAU); c.stroke(); }
    c.shadowColor = col; c.shadowBlur = 26 * k; c.fillStyle = col; c.beginPath(); c.moveTo(cx, 36 * k); c.lineTo(cx + 15 * k, 60 * k); c.lineTo(cx - 15 * k, 60 * k); c.closePath(); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, 52 * k, 3.5 * k, 0, TAU); c.fill();
    for (let i = 0; i < 4; i++) { if (Math.random() < 0.5) continue; const y = Math.random() * s; c.fillStyle = 'rgba(255,40,70,.35)'; c.fillRect(Math.random() * s * 0.3, y, s * (0.4 + Math.random() * 0.5), 2 + Math.random() * 5); }   // interferencia
  } else {
    c.strokeStyle = col; c.lineWidth = 3 * k; c.globalAlpha = 0.85;
    for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(cx, 54 * k, i * 11 * k, -Math.PI * 0.8, -Math.PI * 0.2); c.stroke(); }
    c.fillStyle = col; c.beginPath(); c.arc(cx, 54 * k, 5 * k, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  c.restore();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function wrap(c, text, maxW) { const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }

export class Story {
  constructor(G) {
    this.G = G; this.active = false; this.ch = null; this.chI = 0; this.stepI = 0; this.dlg = null; this.radioQ = []; this.radioT = 0; this.cine = null; this.chip = null; this.t = 0;
    this.load(); this.buildDom(); this.buildVR();
    // VR: el gatillo avanza el diálogo
    try { for (const i of [0, 1]) G.renderer.xr.getController(i).addEventListener('selectstart', () => { if (this.dlg && this.dlg.block && G.renderer.xr.isPresenting) this.advance(); }); } catch (e) { /* sin controles */ }
    addEventListener('keydown', (e) => {
      if (!this.dlg || !this.dlg.block) return;
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopPropagation(); this.advance(); }
      else if (e.code === 'Tab' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.skipAll(); }
    }, true);
  }

  /* ───── guardado ───── */
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { /* sin datos */ }
    this.save = Object.assign({ stars: {}, chips: [], diff: 'normal', best: {}, done: false }, s || {});
    if (!DIFFS[this.save.diff]) this.save.diff = 'normal';
  }
  store() { try { localStorage.setItem(SAVE, JSON.stringify(this.save)); } catch (e) { /* sin almacenamiento */ } }
  starsOf(id) { return this.save.stars[id] || [0, 0, 0]; }
  starCount() { return Object.values(this.save.stars).reduce((n, a) => n + a.filter(Boolean).length, 0); }
  unlocked(i) { return i === 0 || this.starsOf(CHAPTERS[i - 1].id)[0] || new URLSearchParams(location.search).has('historia'); }
  hasChip(id) { return this.save.chips.includes(id); }
  get diffK() { return DIFFS[this.save.diff] || DIFFS.normal; }
  get step() { return this.ch ? this.ch.steps[this.stepI] : null; }

  /* ───── pantalla: barras de cine, tarjeta de título y caja de diálogo ───── */
  buildDom() {
    const el = document.createElement('div'); el.id = 'story'; el.className = 'story';
    el.innerHTML = '<div class="sbar top"></div><div class="sbar bot"></div>'
      + '<div class="scard"><div class="snum"></div><div class="stitle" data-t=""></div><div class="sline"></div><div class="splace"></div></div>'
      + '<div class="sdlg"><canvas class="spor" width="200" height="200"></canvas><div class="sbody"><div class="sname"></div><div class="stext"></div><div class="shelp">Clic, Enter o toca para seguir · Tab para saltar</div></div><i class="snext">▼</i></div>'
      + '<div class="sradio"><canvas class="spor" width="120" height="120"></canvas><div><b></b><span></span></div></div>'
      + '<button class="sskip" type="button">SALTAR ▸▸</button>'
      + '<div class="sobj"></div>';
    document.body.appendChild(el); this.el = el;
    const q = (s) => el.querySelector(s);
    this.E = { card: q('.scard'), num: q('.snum'), title: q('.stitle'), place: q('.splace'), dlg: q('.sdlg'), por: q('.sdlg .spor'), name: q('.sname'), text: q('.stext'), next: q('.snext'), radio: q('.sradio'), rpor: q('.sradio .spor'), rname: q('.sradio b'), rtext: q('.sradio span'), skip: q('.sskip'), obj: q('.sobj') };
    this.E.dlg.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.advance(); });
    this.E.skip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.skipAll(); });
  }
  // VR: panel con retrato y texto que sigue a la cabeza (debajo del centro de la vista)
  buildVR() {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5 * 300 / 1024), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    m.renderOrder = 1001; m.visible = false; m.frustumCulled = false; m.position.set(0, -0.32, -1.3); m.rotation.x = -0.18;
    this.G.camera.add(m); this.vr = { cv, c: cv.getContext('2d'), tx, m, dirty: false, pc: document.createElement('canvas') }; this.vr.pc.width = this.vr.pc.height = 220;
    const R = this.G.renderer.xr; R.addEventListener('sessionstart', () => this.drawVR()); R.addEventListener('sessionend', () => { m.visible = false; });
  }
  drawVR() {
    const V = this.vr, d = this.dlg || this.vrRadio; if (!d || !this.G.renderer.xr.isPresenting) { V.m.visible = false; return; }   // este cartel es solo para el visor (en PC ya está el de la página)
    const c = V.c, P = CAST[d.who] || CAST.N; c.clearRect(0, 0, 1024, 300);
    if (d.card) {                                                                         // tarjeta de título en el visor
      c.fillStyle = 'rgba(3,6,14,.86)'; rr(c, 6, 6, 1012, 288, 28); c.fill(); c.strokeStyle = this.ch.accent; c.lineWidth = 4; c.stroke();
      c.textAlign = 'center'; c.fillStyle = this.ch.accent; c.font = `800 34px ${FONT}`; c.fillText('CAPÍTULO ' + this.ch.n, 512, 74);
      c.fillStyle = '#ffffff'; c.font = `900 84px ${FONT}`; c.fillText(this.ch.title, 512, 166, 980); c.fillStyle = '#b9cae6'; c.font = `600 32px ${FONT}`; c.fillText(this.ch.place + ' · ' + this.ch.time, 512, 236, 980);
    } else {
      c.fillStyle = 'rgba(4,9,22,.88)'; rr(c, 6, 6, 1012, 288, 28); c.fill(); c.strokeStyle = P.color; c.lineWidth = 4; c.stroke();
      const hasP = d.who !== 'N', x0 = hasP ? 262 : 48;
      if (hasP) { drawPortrait(V.pc.getContext('2d'), d.who, 220, this.t); c.drawImage(V.pc, 26, 40, 220, 220); }
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      if (P.name) { c.fillStyle = P.color; c.font = `900 36px ${FONT}`; c.fillText(P.name, x0, 66, 720); }
      c.fillStyle = d.who === 'N' ? '#d9e8ff' : '#ffffff'; c.font = `${d.who === 'N' ? 'italic 500' : '600'} 34px ${FONT}`;
      const L = wrap(c, d.shown, 1024 - x0 - 40).slice(0, 5); L.forEach((ln, i) => c.fillText(ln, x0, (P.name ? 116 : 80) + i * 42));
      if (d.block) { c.fillStyle = 'rgba(190,215,255,.6)'; c.font = `600 22px ${FONT}`; c.textAlign = 'right'; c.fillText(d.done ? 'GATILLO: SIGUIENTE ▼' : 'GATILLO: COMPLETAR', 996, 278); }
    }
    V.tx.needsUpdate = true; V.m.visible = true;
  }

  /* ───── diálogos ───── */
  // lines = [[quién, texto], ...] · block: el juego espera (escena) · si no, va por radio sin detener la pelea
  play(lines, done, { block = true, card = false } = {}) {
    const G = this.G; lines = (lines || []).filter(Boolean);
    if (!block) { for (const l of lines) this.radioQ.push(l); return; }
    this.closeDlg(); this.seq = { lines, i: -1, done, card }; this.el.classList.add('on', 'cut'); document.body.classList.add('incut');
    if (!G.renderer.xr.isPresenting && !G.touch && document.pointerLockElement) try { document.exitPointerLock(); } catch (e) { /* nada */ }
    if (card) this.showCard(() => this.nextLine()); else this.nextLine();
  }
  showCard(then) {
    const G = this.G, E = this.E, ch = this.ch; E.num.textContent = 'CAPÍTULO ' + ch.n; E.title.textContent = ch.title; E.title.dataset.t = ch.title; E.place.textContent = ch.place + '  ·  ' + ch.time;
    this.el.style.setProperty('--acc', ch.accent); E.card.classList.remove('go'); void E.card.offsetWidth; E.card.classList.add('go');
    G.audio.play('boss', { vol: 0.55 }); try { G.audio.play('thunder', { vol: 0.4 }); } catch (e) { /* opcional */ }
    G.voice.speak && G.voice.speak('Capítulo ' + words(ch.n) + '. ' + cap1(ch.title), { pitch: 0.85, rate: 0.98, urgent: true });
    this.dlg = { card: true, who: 'N', shown: '', block: true, done: true, t: 0, wait: 3.4, then }; this.drawVR();
  }
  nextLine() {
    const s = this.seq; if (!s) return; s.i++;
    if (s.i >= s.lines.length) { const f = s.done; this.seq = null; this.closeDlg(true); if (f) f(); return; }
    const [who, text] = s.lines[s.i], P = CAST[who] || CAST.N, E = this.E;
    this.dlg = { who, text, shown: '', i: 0, block: true, done: false, t: 0, wait: Math.max(2.2, text.length * 0.055) };
    E.dlg.classList.remove('in'); void E.dlg.offsetWidth; E.dlg.classList.add('in'); E.dlg.classList.toggle('narr', who === 'N'); E.dlg.classList.toggle('omega', who === 'O');
    E.dlg.style.setProperty('--pc', P.color); E.name.textContent = P.name; E.text.textContent = ''; E.next.style.opacity = 0;
    this.say(who, text); this.G.audio.play(who === 'O' ? 'blink' : 'ui', { vol: 0.35 });
  }
  say(who, text) {
    const P = CAST[who] || CAST.N, V = this.G.voice, t = who === 'O' ? cap1(text.toLowerCase()) : text;
    if (V.speak) V.speak(t, { pitch: P.pitch, rate: P.rate, urgent: true }); else V.say(t, { urgent: true });
  }
  advance() {
    const d = this.dlg; if (!d || !d.block) return;
    if (d.card) { if (d.t > 0.6) { this.dlg = null; this.E.card.classList.remove('go'); d.then(); } return; }
    if (!d.done) { d.shown = d.text; d.done = true; this.E.text.textContent = d.text; this.E.next.style.opacity = 1; this.drawVR(); return; }
    this.G.audio.play('click', { vol: 0.5 }); this.nextLine();
  }
  skipAll() { const s = this.seq; if (!s && !(this.dlg && this.dlg.card)) return; this.G.voice.stop(); if (this.dlg && this.dlg.card) { this.E.card.classList.remove('go'); } if (s) s.i = s.lines.length - 1; this.dlg = { block: true, done: true }; if (s) this.nextLine(); else { const d = this.dlg; this.dlg = null; if (d.then) d.then(); } }
  closeDlg(end) { this.dlg = null; this.E.dlg.classList.remove('in'); if (end) { this.el.classList.remove('cut'); document.body.classList.remove('incut'); this.cineEnd(); } this.drawVR(); }

  // radio: líneas cortas durante la pelea, abajo a la izquierda (y en el panel del visor)
  radioTick(dt) {
    if (this.radioCur) { this.radioCur.t += dt; if (this.radioCur.t >= this.radioCur.dur) { this.radioCur = null; this.E.radio.classList.remove('on'); this.vrRadio = null; if (!this.dlg) this.drawVR(); } return; }
    if (!this.radioQ.length || this.dlg) return;
    const [who, text] = this.radioQ.shift(), P = CAST[who] || CAST.N, E = this.E;
    this.radioCur = { t: 0, dur: Math.max(3.2, text.length * 0.065) };
    E.radio.style.setProperty('--pc', P.color); E.rname.textContent = P.short || 'RADIO'; E.rtext.textContent = text; drawPortrait(E.rpor.getContext('2d'), who, 120, this.t); this.el.classList.add('on'); E.radio.classList.add('on'); E.radio.classList.toggle('omega', who === 'O');
    this.say(who, text); this.G.audio.play('ui', { vol: 0.3 });
    if (this.G.renderer.xr.isPresenting) { this.vrRadio = { who, text, shown: text, block: false }; this.drawVR(); }
  }

  /* ───── cámara de cine (PC y teléfono): sobrevuela la arena mientras hablan en una escena ───── */
  cineStart(kind = 'orbit') {
    const G = this.G; if (G.renderer.xr.isPresenting || this.cine) return;
    const P = G.player, rig = G.rig || G.camera.parent; if (!rig) return;
    this.cine = { t: 0, kind, rig, save: { pos: rig.position.clone(), ry: rig.rotation.y, cx: G.camera.rotation.x, cp: G.camera.position.clone(), yaw: P.yaw, pitch: P.pitch }, a0: Math.random() * TAU };
  }
  cineTick(dt) {
    const c = this.cine; if (!c) return; c.t += dt; const G = this.G, R = (CFG.ARENA_R || 40) * (c.kind === 'boss' ? 0.42 : 0.58), a = c.a0 + c.t * 0.09, h = c.kind === 'boss' ? 4.5 : 9 - Math.min(3, c.t * 0.25);
    const px = Math.cos(a) * R, pz = Math.sin(a) * R, tx = Math.cos(a + 2.2) * R * 0.15, tz = Math.sin(a + 2.2) * R * 0.15, dx = tx - px, dy = 1.8 - h, dz = tz - pz;
    c.rig.position.set(px, 0, pz); c.rig.rotation.set(0, Math.atan2(-dx, -dz), 0); G.camera.position.set(0, h, 0); G.camera.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), 0, 0); c.rig.updateMatrixWorld(true);
  }
  cineEnd() {
    const c = this.cine; if (!c) return; this.cine = null; const G = this.G, S = c.save;
    c.rig.position.copy(S.pos); c.rig.rotation.set(0, S.ry, 0); G.camera.position.copy(S.cp); G.camera.rotation.set(S.cx, 0, 0); G.player.yaw = S.yaw; G.player.pitch = S.pitch; c.rig.updateMatrixWorld(true);
  }

  /* ───── partida ───── */
  // empieza (o reintenta) un capítulo en la arena actual
  begin({ ch = 0, step = 0 } = {}) {
    const G = this.G, C = CHAPTERS[ch]; if (!C) return;
    if (C.arena !== ARENA.id) { this.launch(ch); return; }
    this.active = true; this.ch = C; this.chI = ch; this.stepI = step; this.retries = 0; this.gotNow = []; this.t0 = G.rtime; this.radioQ = []; this.radioCur = null;
    G.beginRun({ story: true });
    G.atmos.setTime(C.tod); if (C.rain) G.atmos.setRain(C.rain);
    G.state = 'cutscene'; this.cineStart();
    G.audio.setMusic('calm', 1.0);
    this.play(step === 0 ? C.intro : [], () => this.stepStart(), { card: true });
  }
  stepStart(retry = false) {
    const G = this.G, S = this.step; if (!S) return;
    G.state = 'cutscene'; this.midSaid = false; this.bossSaid = false; this.lowSaid = false;
    if (S.boss) this.cineStart('boss');
    const lines = retry ? [['C', '¿Otra vez? Va. Esta vez con estilo.']] : S.start;
    this.play(lines, () => this.go());
  }
  go() {
    const G = this.G, S = this.step; this.closeDlg(true);
    G.state = 'playing'; if (!G.renderer.xr.isPresenting && !G.touch) G.input.lock();
    G.weapons.unlockUpTo(S.d); G.wave = S.d - 1; G.waves.phase = 'idle'; G.waves.next();
    this.spawnChip();
    if (S.obj) setTimeout(() => { if (this.active && G.state === 'playing' && this.step === S && G.play2 && !G.play2.obj) G.play2.startObj(S.obj, G.wave); }, 3000);
  }
  // datos para el director de oleadas (waves.js)
  bossFor() { const S = this.step; return S && S.boss ? S.boss : null; }
  eventFor() { const S = this.step; return S && S.ev ? S.ev : null; }
  hpK() { const S = this.step; return this.diffK.hp * (S && S.hp ? S.hp : 1); }
  waveIntro(n, ev) {
    const G = this.G, S = this.step, tot = this.ch.steps.length, title = S.boss ? (BOSS_NAMES[S.boss] || S.boss.toUpperCase()) : 'MISIÓN ' + (this.stepI + 1);
    G.ui.toast(title, 2.4, 'Capítulo ' + this.ch.n + ' · misión ' + (this.stepI + 1) + ' de ' + tot + (ev ? ' · ' + ev : ''));
    G.audio.play('wave');
  }
  // termina la pelea de la misión (después de la pausa corta de "oleada superada")
  onStepClear() {
    const G = this.G, S = this.step, last = this.stepI >= this.ch.steps.length - 1;
    G.state = 'cutscene'; this.radioQ = [];
    this.play(S.end, () => { if (last) this.chapterDone(); else { this.closeDlg(true); G.state = 'playing'; G.openUpgrade(); } });
  }
  nextStep() { this.stepI++; this.stepStart(); }
  retry() {
    const G = this.G, cp = G.checkpoint; this.retries++;
    if (!cp) { this.begin({ ch: this.chI, step: 0 }); return; }
    const st = this.stepI, keep = { ch: this.ch, chI: this.chI, got: this.gotNow, r: this.retries, t0: this.t0 };
    G.beginRun({ wave: cp.wave, picks: cp.picks, cp, story: true });
    this.active = true; this.ch = keep.ch; this.chI = keep.chI; this.stepI = st; this.gotNow = keep.got; this.retries = keep.r; this.t0 = keep.t0;
    G.atmos.setTime(this.ch.tod); if (this.ch.rain) G.atmos.setRain(this.ch.rain);
    G.ui.hideMenu(); this.stepStart(true);
  }
  stop() { this.active = false; this.ch = null; this.seq = null; this.closeDlg(true); this.el.classList.remove('on'); this.radioQ = []; this.radioCur = null; this.E.radio.classList.remove('on'); this.vrRadio = null; this.removeChip(); this.drawVR(); this.E.obj.classList.remove('on'); }

  /* ───── chips de memoria ───── */
  spawnChip() {
    const G = this.G, S = this.step; this.removeChip(); if (S.chip == null) return; const id = this.ch.id + '-' + S.chip; if (this.hasChip(id) && !this.gotNow.includes(id)) { /* ya lo tenías: aparece igual, pero vale menos */ } else if (this.gotNow.includes(id)) return;
    const p = G.play2 ? G.play2.spot(Math.random() * TAU, (CFG.ARENA_R || 40) * (0.3 + Math.random() * 0.25), 1.2) : { x: 8, z: 8 };
    const col = new THREE.Color(this.ch.accent), g = new THREE.Group(); g.position.set(p.x, 0, p.z);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); gem.position.y = 1.3; g.add(gem);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, toneMapped: false })); ring.position.y = 1.3; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.32, 14, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 7; g.add(beam);
    G.scene.add(g); this.chip = { id, g, gem, ring, p, had: this.hasChip(id) };
    G.ui.hint('Hay un CHIP DE MEMORIA en la arena: busca el rayo de luz', 4);
  }
  removeChip() { if (!this.chip) return; this.G.scene.remove(this.chip.g); this.chip.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.chip = null; }
  chipTick(dt) {
    const k = this.chip; if (!k) return; const G = this.G;
    k.gem.rotation.y += dt * 2; k.gem.position.y = 1.3 + Math.sin(this.t * 2.2) * 0.12; k.ring.rotation.x = this.t * 1.3; k.ring.rotation.y = this.t * 0.7;
    if (G.state !== 'playing') return;
    if (Math.hypot(G.head.x - k.p.x, G.head.z - k.p.z) < 1.7) {
      const ch = this.ch, [title] = ch.chips[+k.id.split('-')[1]];
      if (!this.hasChip(k.id)) { this.save.chips.push(k.id); this.store(); }
      this.gotNow.push(k.id); G.score.add(k.had ? 150 : 500, null, 'CHIP DE MEMORIA', true);
      G.fx.flare(_v.set(k.p.x, 1.3, k.p.z), 3, [1, 1, 1], 0.6, 2); G.audio.play('pickup', { vol: 1 }); G.input.hapticBoth && G.input.hapticBoth(0.6, 90);
      G.ui.toast('CHIP DE MEMORIA ' + this.chipsGot(ch) + '/3', 2.6, '«' + title + '» · léelo en el ARCHIVO');
      this.removeChip();
    }
  }
  chipsGot(ch) { return ch.chips.filter((_, i) => this.gotNow.includes(ch.id + '-' + i)).length; }

  /* ───── fin de capítulo ───── */
  chapterDone() {
    const G = this.G, ch = this.ch, got = this.chipsGot(ch), st = [1, this.retries === 0 ? 1 : 0, got >= ch.chips.length ? 1 : 0], prev = this.starsOf(ch.id);
    this.save.stars[ch.id] = prev.map((v, i) => (v || st[i] ? 1 : 0)); const sc = Math.round(G.score.value);
    if (!this.save.best[ch.id] || sc > this.save.best[ch.id]) this.save.best[ch.id] = sc; this.store();
    this.result = { st, got, sc, time: G.rtime - this.t0 };
    G.state = 'win'; G.audio.play('win'); G.audio.setMusic('calm', 2.0); try { G.gfx.fireworks(ch.final ? 14 : 8); } catch (e) { G.report('fuegos artificiales', e); }
    if (ch.final) { this.save.done = true; this.store(); G.atmos.setTime('dawn'); this.cineStart(); this.play(EPILOGUE, () => { this.closeDlg(true); G.extras.credits(() => G.ui.showMenu(this.resultMenu()), G.renderer.xr.isPresenting); }); }
    else { this.closeDlg(true); G.ui.showMenu(this.resultMenu()); }
  }
  resultMenu() {
    const G = this.G, ch = this.ch, r = this.result, i = this.chI, nx = CHAPTERS[i + 1], stars = (a) => a.map((v) => (v ? '★' : '☆')).join(' ');
    const best = this.starsOf(ch.id);
    const items = [];
    if (nx) items.push({ label: 'SIGUIENTE · CAP. ' + nx.n + ' ' + nx.title, primary: true, onClick: () => this.launch(i + 1) });
    items.push({ label: 'REPETIR CAPÍTULO', primary: !nx, onClick: () => this.launch(i) }, { label: 'MODO HISTORIA', onClick: () => { this.stop(); G.toMenu(); setTimeout(() => this.openMenu(), 50); } }, { label: 'MENÚ PRINCIPAL', onClick: () => { this.stop(); G.toMenu(); } });
    return { title: ch.final ? '¡HISTORIA COMPLETADA!' : 'CAPÍTULO ' + ch.n + ' COMPLETADO', grid: true, primary: items[0].onClick,
      lines: [{ t: stars(r.st), cls: 'rank' }, { t: ch.title, cls: 'big' },
        { t: (r.st[0] ? '★ Capítulo terminado' : '') + ' · ' + (r.st[1] ? '★ Sin reintentos' : '☆ Sin reintentos (te faltó)') + ' · ' + (r.st[2] ? '★ Los 3 chips de memoria' : '☆ Chips de memoria ' + r.got + '/3'), cls: 'small' },
        { t: 'Mejor resultado del capítulo: ' + stars(best) + ' · total de la historia ' + this.starCount() + '/' + CHAPTERS.length * 3 + ' estrellas', cls: 'small' },
        ...(ch.final ? [{ t: 'Gracias por jugar LA NOCHE DE LAS MÁQUINAS. Juega en DIFÍCIL o busca los chips que te falten en el ARCHIVO.', cls: 'small' }] : [])],
      stats: [['PUNTAJE', fmt(r.sc)], ['TIEMPO', mmss(r.time)], ['BAJAS', G.score.kills], ['CHIPS', r.got + ' / 3'], ['REINTENTOS', this.retries], ['DIFICULTAD', this.diffK.name]], items };
  }
  deathMenu() {
    const G = this.G, S = this.step, tot = this.ch.steps.length;
    return { title: 'MISIÓN FALLIDA', primary: () => this.retry(), grid: true,
      lines: [{ t: 'Capítulo ' + this.ch.n + ' · ' + this.ch.title + ' · misión ' + (this.stepI + 1) + ' de ' + tot, cls: 'big' }, { t: S && S.boss ? 'CHISPA: Ese jefe pega duro. Muévete más y busca su punto débil.' : 'CHISPA: Nos tumbaron. Nos levantamos. Así funciona.', cls: 'small' },
        { t: 'REINTENTAR empieza esta misión otra vez con las mejoras que tenías (la estrella "sin reintentos" se pierde en esta partida).', cls: 'small' }],
      items: [{ label: 'REINTENTAR MISIÓN', primary: true, onClick: () => this.retry() }, { label: 'REINICIAR CAPÍTULO', onClick: () => this.begin({ ch: this.chI }) }, { label: 'MENÚ PRINCIPAL', onClick: () => { this.stop(); G.toMenu(); } }] };
  }
  patchPause(def) {
    const tot = this.ch.steps.length;
    def.lines[0] = 'Capítulo ' + this.ch.n + ' · ' + this.ch.title + ' · misión ' + (this.stepI + 1) + ' de ' + tot + ' · ' + this.diffK.name;
    def.items = def.items.map((it) => (it.label === 'REINICIAR PARTIDA' ? { label: 'REINICIAR MISIÓN', onClick: () => this.retry() } : it.label === 'SALIR AL MENÚ' ? { label: 'SALIR AL MENÚ', onClick: () => { this.stop(); this.G.toMenu(); } } : it));
    def.items.splice(1, 0, { label: 'ARCHIVO ' + this.save.chips.length + '/' + CHIP_TOTAL, onClick: () => this.G.ui.push(this.archiveMenu()) });
    return def;
  }

  /* ───── menús ───── */
  // elegir capítulo: si es de otra arena, se recarga en esa arena y se abre su ficha al volver
  launch(i) {
    const G = this.G, C = CHAPTERS[i]; if (!C || !this.unlocked(i)) return;
    if (C.arena !== ARENA.id) {
      try { localStorage.setItem(PEND, JSON.stringify({ ch: i })); } catch (e) { /* sin almacenamiento */ }
      G.ui.toast('CARGANDO ' + arenaName(C.arena).toUpperCase(), 3, 'Capítulo ' + C.n + ' · ' + C.title + (G.renderer.xr.isPresenting ? ' · luego pulsa otra vez ENTRAR EN VR' : ''));
      this.stop(); setTimeout(() => chooseArena(C.arena), 350); return;
    }
    const cover = document.getElementById('cover'), onCover = !G.renderer.xr.isPresenting && G.state === 'menu' && cover && !cover.classList.contains('gone');
    if (onCover && G.coverStart) { G.ui.hideMenu(); document.body.classList.remove('covermenu'); G.coverStart({ story: { ch: i } }); }
    else { G.ui.hideMenu(); this.begin({ ch: i }); }
  }
  openMenu() { const G = this.G; if (G.renderer.xr.isPresenting) G.ui.showMenu(this.menu()); else if (G.openCoverMenu) G.openCoverMenu(this.menu()); else G.ui.showMenu(this.menu()); }
  menu() {
    const G = this.G, D = Object.keys(DIFFS);
    const items = CHAPTERS.map((C, i) => {
      const ok = this.unlocked(i), s = this.starsOf(C.id);
      return { label: () => ok ? 'CAP. ' + C.n + ' · ' + C.title + '   ' + s.map((v) => (v ? '★' : '☆')).join('') : '🔒  CAP. ' + C.n + ' · BLOQUEADO', dim: !ok, onClick: () => { if (ok) G.ui.push(this.brief(i)); else { G.audio.play('lock'); G.ui.toast('CAPÍTULO BLOQUEADO', 1.6, 'Termina el capítulo ' + (C.n - 1) + ' primero'); } } };
    });
    items.push({ label: () => 'Dificultad  ' + this.diffK.name, dec: () => { this.save.diff = D[(D.indexOf(this.save.diff) + D.length - 1) % D.length]; this.store(); }, inc: () => { this.save.diff = D[(D.indexOf(this.save.diff) + 1) % D.length]; this.store(); } },
      { label: 'ARCHIVO  ' + this.save.chips.length + '/' + CHIP_TOTAL, onClick: () => G.ui.push(this.archiveMenu()) }, { label: 'PERSONAJES', onClick: () => G.ui.push(this.castMenu()) }, { label: 'VOLVER', onClick: () => { if (!G.ui.pop()) { G.ui.hideMenu(); document.body.classList.remove('covermenu'); if (G.renderer.xr.isPresenting && G.state === 'menu' && G.titleMenu) G.ui.showMenu(G.titleMenu()); } } });
    return { title: 'MODO HISTORIA', grid: true, back: () => { if (G.renderer.xr.isPresenting && G.titleMenu) G.ui.showMenu(G.titleMenu()); else { G.ui.hideMenu(); document.body.classList.remove('covermenu'); } },
      lines: [{ t: 'LA NOCHE DE LAS MÁQUINAS', cls: 'big' }, { t: 'Una noche, seis arenas. Los robots que cuidaban la ciudad ya no obedecen, y una voz que se hace llamar OMEGA quiere tomar el control antes del amanecer.', cls: 'small' },
        { t: () => 'Estrellas ' + this.starCount() + '/' + CHAPTERS.length * 3 + ' · Chips de memoria ' + this.save.chips.length + '/' + CHIP_TOTAL + (this.save.done ? ' · HISTORIA COMPLETADA' : ''), cls: 'small' }, { t: () => this.diffK.desc, cls: 'small' }], items };
  }
  brief(i) {
    const G = this.G, C = CHAPTERS[i], s = this.starsOf(C.id), got = C.chips.filter((_, k) => this.hasChip(C.id + '-' + k)).length, boss = C.steps.filter((x) => x.boss).map((x) => BOSS_NAMES[x.boss] || x.boss).join(' y ');
    const other = C.arena !== ARENA.id;
    return { title: 'CAPÍTULO ' + C.n + ' · ' + C.title, primary: () => this.launch(i),
      lines: [{ t: C.place + ' · ' + C.time, cls: 'big' }, { t: C.blurb }, { t: 'Arena: ' + arenaName(C.arena) + ' · ' + C.steps.length + ' misiones · jefe' + (boss.includes(' y ') ? 's' : '') + ': ' + boss, cls: 'small' },
        { t: 'Estrellas: ' + s.map((v) => (v ? '★' : '☆')).join(' ') + ' (terminar · sin reintentos · los 3 chips) · chips encontrados ' + got + '/3' + (this.save.best[C.id] ? ' · mejor puntaje ' + fmt(this.save.best[C.id]) : ''), cls: 'small' },
        { t: 'Dificultad: ' + this.diffK.name, cls: 'small' },
        ...(other ? [{ t: 'Este capítulo se juega en ' + arenaName(C.arena) + ': el juego se recarga en esa arena' + (G.renderer.xr.isPresenting ? ' y sale de VR; luego pulsa otra vez ENTRAR EN VR.' : '.'), cls: 'small warn' }] : [])],
      items: [{ label: other ? 'IR A ' + arenaName(C.arena).toUpperCase() : 'COMENZAR', primary: true, onClick: () => this.launch(i) }, { label: 'VOLVER', onClick: () => { if (!G.ui.pop()) G.ui.showMenu(this.menu()); } }] };
  }
  archiveMenu() {
    const G = this.G;
    return { title: 'ARCHIVO · ' + this.save.chips.length + '/' + CHIP_TOTAL, lines: [{ t: 'Los chips de memoria que encuentras en las arenas cuentan lo que pasó antes de esta noche.', cls: 'small' }], grid: true,
      items: [...CHAPTERS.map((C) => { const got = C.chips.filter((_, k) => this.hasChip(C.id + '-' + k)).length; return { label: 'CAP. ' + C.n + ' · ' + C.title + '  ' + got + '/3', onClick: () => G.ui.push(this.archiveCh(C)) }; }), { label: 'VOLVER', onClick: () => G.ui.pop() }] };
  }
  archiveCh(C) {
    return { title: 'ARCHIVO · ' + C.title, lines: C.chips.flatMap(([t, txt], k) => (this.hasChip(C.id + '-' + k) ? [{ t: '◆ ' + t, cls: 'big' }, { t: txt, cls: 'small' }] : [{ t: '◇ ??? · chip ' + (k + 1) + ' sin encontrar', cls: 'big' }, { t: 'Búscalo en el capítulo ' + C.n + ', misión ' + (C.steps.findIndex((s) => s.chip === k) + 1) + '.', cls: 'small' }])),
      items: [{ label: 'VOLVER', onClick: () => this.G.ui.pop() }] };
  }
  castMenu() {
    return { title: 'PERSONAJES', lines: Object.entries(CAST).filter(([k]) => k !== 'N').flatMap(([, P]) => [{ t: P.name, cls: 'big' }, { t: P.role, cls: 'small' }]), items: [{ label: 'VOLVER', onClick: () => this.G.ui.pop() }] };
  }
  // al cargar: si venías de elegir un capítulo de otra arena, se abre su ficha
  pending() { let p = null; try { p = JSON.parse(localStorage.getItem(PEND)); localStorage.removeItem(PEND); } catch (e) { /* sin datos */ } return p && CHAPTERS[p.ch] ? p.ch : null; }

  /* ───── cada cuadro ───── */
  update(rdt) {
    this.t += rdt; const G = this.G, d = this.dlg;
    if (d && d.block) {
      d.t += rdt;
      if (d.card) { if (d.t >= d.wait) this.advance(); }
      else if (!d.done) { d.i += rdt * 52; const n = Math.min(d.text.length, Math.floor(d.i)); if (n !== d.shown.length) { d.shown = d.text.slice(0, n); this.E.text.textContent = d.shown; if (G.renderer.xr.isPresenting) this.drawVR(); if (n % 3 === 0) G.audio.play('click', { vol: 0.08, pitch: 1.6 + Math.random() * 0.3 }); } if (n >= d.text.length) { d.done = true; d.t = 0; this.E.next.style.opacity = 1; this.drawVR(); } }
      else if (G.renderer.xr.isPresenting && d.t > d.wait) this.advance();                    // en VR avanza solo después de leer (o con el gatillo)
      if (!d.card && (this.t * 8 | 0) % 2 === 0) drawPortrait(this.E.por.getContext('2d'), d.who, 200, this.t);
      if (G.renderer.xr.isPresenting && d.card && !this.vr.m.visible) this.drawVR();
    }
    this.radioTick(rdt); this.cineTick(rdt); this.chipTick(rdt);
    if (!this.active || G.state !== 'playing') return;
    const S = this.step, W = G.waves; if (!S) return;
    if (W.phase === 'fight') {
      const frac = W.total ? (W.total - W.queue.length) / W.total : 0;
      if (!this.midSaid && frac >= 0.5 && S.mid) { this.midSaid = true; this.play(S.mid, null, { block: false }); }
      const B = G.ui.boss;
      if (B && !B.dead) { if (!this.bossSaid && S.bl) { this.bossSaid = true; this.play(S.bl, null, { block: false }); } if (!this.lowSaid && B.maxHp && B.hp / B.maxHp < 0.4 && S.low) { this.lowSaid = true; this.play(S.low, null, { block: false }); } }
    }
  }
}
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mmss = (t) => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
