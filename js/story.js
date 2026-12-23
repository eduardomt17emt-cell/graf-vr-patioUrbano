// story.js — MODO HISTORIA "LA NOCHE DE LAS MÁQUINAS" (102)
// 7 capítulos (uno por arena + el epílogo AMANECER) con misiones armadas a mano, escenas con retrato animado y texto que se escribe solo (sin voz desde 5.2),
// tarjeta de título con barras de cine y cámara que sobrevuela la arena (PC/teléfono), panel de diálogo propio en VR,
// chips de memoria para coleccionar (ARCHIVO), estrellas por capítulo, 3 dificultades, final con epílogo y créditos.
import * as THREE from 'three';
import { Companions } from './companions.js';
import { ARENA, ARENAS, CFG, chooseArena } from './config.js';
import { CAST, CHAPTERS, DIFFS, EPILOGUE, CHIP_TOTAL, DOSSIERS } from './storydata.js';
import { BOSS_NAMES } from './waves.js';
import { drawPortraitPro } from './portraits.js';
import { MINIS, MINI_BY_WAVE } from './minis.js';

const SAVE = 'patioUrbano.historia', PEND = 'patioUrbano.historiaPendiente';
const TAU = Math.PI * 2;
const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const arenaName = (id) => (ARENAS.find((a) => a.id === id) || {}).name || id;
const fmt = (n) => Math.round(n).toLocaleString('es-MX');
const _v = new THREE.Vector3();

/* ───── retratos: ver portraits.js (5.2: dibujados con sombreado, luz de contorno y boca que se mueve al hablar) ───── */
export function drawPortrait(c, who, s, t = 0, talk = 0) { drawPortraitPro(c, who, s, t, talk, (CAST[who] || CAST.N).color); }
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
    this.save = Object.assign({ stars: {}, chips: [], diff: 'normal', best: {}, done: false, btime: {}, diary: [] }, s || {}); if (!this.save.btime) this.save.btime = {}; if (!this.save.diary) this.save.diary = [];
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
    el.innerHTML = '<div class="svig"></div><div class="sbar top"><i></i></div><div class="sbar bot"><i></i></div>'
      + '<div class="scard"><div class="sbig"></div><div class="snum"></div><div class="stitle" data-t=""></div><div class="sline"></div><div class="splace"></div></div>'
      + '<div class="sdlg"><div class="sporw"><canvas class="spor" width="300" height="300"></canvas></div><div class="sbody"><div class="shead"><span class="sname"></span><span class="srole"></span></div><div class="stext"></div><div class="sfoot"><span class="sdots"></span><span class="shelp">Clic, Enter o toca para seguir · Tab para saltar</span></div></div><i class="snext">▼</i></div>'
      + '<div class="sradio"><canvas class="spor" width="160" height="160"></canvas><div><b></b><span></span></div></div>'
      + '<button class="sskip" type="button">SALTAR ▸▸</button>'
      + '<div class="sobj"></div>';
    document.body.appendChild(el); this.el = el;
    const q = (s) => el.querySelector(s);
    this.E = { card: q('.scard'), num: q('.snum'), title: q('.stitle'), place: q('.splace'), dlg: q('.sdlg'), por: q('.sdlg .spor'), name: q('.sname'), text: q('.stext'), next: q('.snext'), role: q('.srole'), dots: q('.sdots'), big: q('.sbig'), radio: q('.sradio'), rpor: q('.sradio .spor'), rname: q('.sradio b'), rtext: q('.sradio span'), skip: q('.sskip'), obj: q('.sobj') };
    this.E.dlg.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.advance(); });
    this.E.skip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.skipAll(); });
  }
  // VR: panel con retrato y texto que sigue a la cabeza (debajo del centro de la vista)
  buildVR() {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5 * 300 / 1024), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    m.renderOrder = 1001; m.visible = false; m.frustumCulled = false;
    this.G.scene.add(m); this.vr = {   // 5.2: flota en el mundo y sigue a la cabeza con suavidad (pegado a la cara mareaba)
      cv, c: cv.getContext('2d'), tx, m, dirty: false, pc: document.createElement('canvas') }; this.vr.pc.width = this.vr.pc.height = 240;
    const R = this.G.renderer.xr; R.addEventListener('sessionstart', () => this.drawVR()); R.addEventListener('sessionend', () => { m.visible = false; });
  }
  drawVR() {
    const V = this.vr, d = this.dlg || this.vrRadio; if (!d || !this.G.renderer.xr.isPresenting) { V.m.visible = false; return; }   // este cartel es solo para el visor (en PC ya está el de la página)
    const c = V.c, P = CAST[d.who] || CAST.N, W = 1024, H = 300; c.clearRect(0, 0, W, H);
    const panel = (col) => { const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(5,10,22,.96)'); g.addColorStop(1, 'rgba(5,10,22,.82)'); c.fillStyle = g; rr(c, 6, 6, W - 12, H - 12, 22); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 2; c.stroke(); c.fillStyle = col; rr(c, 6, 6, 8, H - 12, 4); c.fill(); };
    if (d.card) {                                                                         // tarjeta de título en el visor
      panel(this.ch.accent); c.save(); c.globalAlpha = 0.14; c.strokeStyle = this.ch.accent; c.lineWidth = 3; c.font = `900 300px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(String(this.ch.n).padStart(2, '0'), W / 2, H / 2 + 14); c.restore();
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = this.ch.accent; c.font = `800 26px ${FONT}`; c.fillText('C A P Í T U L O   ' + this.ch.n, W / 2, 70);
      c.shadowColor = this.ch.accent; c.shadowBlur = 24; c.fillStyle = '#ffffff'; c.font = `900 80px ${FONT}`; c.fillText(this.ch.title, W / 2, 160, 960); c.shadowBlur = 0;
      const lg = c.createLinearGradient(212, 0, 812, 0); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, this.ch.accent); lg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = lg; c.fillRect(212, 186, 600, 3);
      c.fillStyle = '#c9d8f2'; c.font = `600 28px ${FONT}`; c.fillText(this.ch.place + '  ·  ' + this.ch.time, W / 2, 236, 960);
    } else {
      panel(P.color); const hasP = d.who !== 'N', x0 = hasP ? 292 : 60;
      if (hasP) { drawPortrait(V.pc.getContext('2d'), d.who, 240, this.t, d.done === false ? 1 : 0); c.save(); c.shadowColor = P.color; c.shadowBlur = 22; c.drawImage(V.pc, 30, 30, 240, 240); c.restore(); }
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      if (P.name) { c.fillStyle = P.color; c.font = `900 34px ${FONT}`; c.fillText(P.name, x0, 66, 420); const nw = Math.min(420, c.measureText(P.name).width); if (P.role) { c.fillStyle = 'rgba(200,216,242,.6)'; c.font = `600 20px ${FONT}`; c.fillText(P.role.toUpperCase(), x0 + nw + 18, 64, W - x0 - nw - 60); } }
      c.fillStyle = d.who === 'N' ? '#e6eefb' : '#ffffff'; c.font = `${d.who === 'N' ? 'italic 500' : '600'} 33px ${d.who === 'N' ? 'Georgia, serif' : FONT}`;
      const L = wrap(c, d.shown, W - x0 - 50).slice(0, 4); L.forEach((ln, i) => c.fillText(ln, x0, (P.name ? 116 : 92) + i * 44));
      const s = this.seq; if (s && d.block) { for (let k = 0; k < s.lines.length; k++) { c.fillStyle = k < s.i ? 'rgba(255,255,255,.42)' : k === s.i ? P.color : 'rgba(255,255,255,.14)'; rr(c, x0 + k * 24, 268, 18, 5, 2); c.fill(); } }
      if (d.block) { c.fillStyle = 'rgba(200,220,255,.65)'; c.font = `700 21px ${FONT}`; c.textAlign = 'right'; c.fillText(d.done ? 'GATILLO: SIGUIENTE  ▼' : 'GATILLO: COMPLETAR', W - 34, 276); }
    }
    V.tx.needsUpdate = true; if (!V.m.visible) this.vrFollow(0, true); V.m.visible = true;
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
    const G = this.G, E = this.E, ch = this.ch; E.num.textContent = 'CAPÍTULO ' + ch.n + '  ·  LA NOCHE DE LAS MÁQUINAS'; E.big.textContent = String(ch.n).padStart(2, '0'); E.title.dataset.t = ch.title;
    E.title.innerHTML = ''; E.title.classList.toggle('long', ch.title.length > 15); [...ch.title].forEach((L, i) => { const sp = document.createElement('span'); sp.textContent = L === ' ' ? '\u00a0' : L; sp.style.animationDelay = (0.35 + i * 0.045) + 's'; E.title.appendChild(sp); });   // el título entra letra por letra
    E.place.textContent = ch.place + '  ·  ' + ch.time;
    this.el.style.setProperty('--acc', ch.accent); E.card.classList.remove('go'); void E.card.offsetWidth; E.card.classList.add('go');
    G.audio.play('boss', { vol: 0.55 }); try { G.audio.play('thunder', { vol: 0.4 }); } catch (e) { /* opcional */ }
    this.dlg = { card: true, who: 'N', shown: '', block: true, done: true, t: 0, wait: 3.4, then }; this.drawVR();
  }
  nextLine() {
    const s = this.seq; if (!s) return; s.i++;
    if (s.i >= s.lines.length) { const f = s.done; this.seq = null; this.closeDlg(true); if (f) f(); return; }
    const [who, text] = s.lines[s.i], P = CAST[who] || CAST.N, E = this.E;
    this.dlg = { who, text, shown: '', i: 0, block: true, done: false, t: 0, wait: Math.max(2.2, text.length * 0.055) };
    E.dlg.classList.remove('in'); void E.dlg.offsetWidth; E.dlg.classList.add('in'); E.dlg.classList.toggle('narr', who === 'N'); E.dlg.classList.toggle('omega', who === 'O');
    E.dlg.style.setProperty('--pc', P.color); E.name.textContent = P.name; E.role.textContent = P.role || ''; E.text.textContent = ''; E.next.style.opacity = 0;
    E.dots.innerHTML = s.lines.map((_, k) => '<i class="' + (k < s.i ? 'p' : k === s.i ? 'c' : '') + '"></i>').join('');   // avance de la escena
    this.say(who);
  }
  say(who) {                                                                              // 5.2: el modo historia ya no usa voz sintetizada; solo un tono corto por personaje
    const P = CAST[who] || CAST.N; this.G.audio.play(who === 'O' ? 'blink' : 'ui', { vol: who === 'N' ? 0.12 : 0.22, pitch: P.pitch || 1 });
  }
  advance() {
    const d = this.dlg; if (!d || !d.block) return;
    if (d.card) { if (d.t > 0.6) { this.dlg = null; this.E.card.classList.remove('go'); d.then(); } return; }
    if (!d.done) { d.shown = d.text; d.done = true; this.E.text.textContent = d.text; this.E.next.style.opacity = 1; this.drawVR(); return; }
    this.G.audio.play('click', { vol: 0.5 }); this.nextLine();
  }
  skipAll() { const s = this.seq; if (!s && !(this.dlg && this.dlg.card)) return; this.G.voice.stop(); if (this.dlg && this.dlg.card) { this.E.card.classList.remove('go'); } if (s) s.i = s.lines.length - 1; this.dlg = { block: true, done: true }; if (s) this.nextLine(); else { const d = this.dlg; this.dlg = null; if (d.then) d.then(); } }
  vrFollow(rdt, snap = false) {
    const G = this.G, m = this.vr.m; G.camera.getWorldDirection(_v); const yaw = Math.atan2(_v.x, _v.z);
    if (snap || this.vr.yaw === undefined) this.vr.yaw = yaw; else { let d = yaw - this.vr.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.35) this.vr.yaw += d * (1 - Math.exp(-2.4 * rdt)); }
    const a = this.vr.yaw, tx = G.head.x + Math.sin(a) * 1.45, tz = G.head.z + Math.cos(a) * 1.45, ty = G.head.y - 0.38, k = snap ? 1 : 1 - Math.exp(-5 * rdt);
    m.position.set(m.position.x + (tx - m.position.x) * k, m.position.y + (ty - m.position.y) * k, m.position.z + (tz - m.position.z) * k); m.rotation.set(-0.22, a + Math.PI, 0, 'YXZ');
  }
  inCut() { return !!this.el && this.el.classList.contains('cut'); }
  closeDlg(end) { this.dlg = null; this.E.dlg.classList.remove('in'); if (end) { this.el.classList.remove('cut'); document.body.classList.remove('incut'); this.cineEnd(); } this.drawVR(); }

  // radio: líneas cortas durante la pelea, abajo a la izquierda (y en el panel del visor)
  radioTick(dt) {
    if (this.radioCur) { this.radioCur.t += dt; if (this.radioCur.t >= this.radioCur.dur) { this.radioCur = null; this.E.radio.classList.remove('on'); this.vrRadio = null; if (!this.dlg) this.drawVR(); } return; }
    if (!this.radioQ.length || this.dlg) return;
    const [who, text] = this.radioQ.shift(), P = CAST[who] || CAST.N, E = this.E;
    this.radioCur = { t: 0, dur: Math.max(3.2, text.length * 0.065), who };
    E.radio.style.setProperty('--pc', P.color); E.rname.textContent = P.short || 'RADIO'; E.rtext.textContent = text; drawPortrait(E.rpor.getContext('2d'), who, 160, this.t, 1); this.el.classList.add('on'); E.radio.classList.add('on'); E.radio.classList.toggle('omega', who === 'O');
    this.say(who);
    if (this.G.renderer.xr.isPresenting) { this.vrRadio = { who, text, shown: text, block: false }; this.drawVR(); }
  }

  /* ───── cámara de cine (PC y teléfono): sobrevuela la arena mientras hablan en una escena ───── */
  // 5.2: secuencia de tomas (general alta, grúa media, travelling bajo) con lente de cine; cada toma busca un ángulo sin postes ni árboles en medio
  cineStart(kind = 'orbit') {
    const G = this.G; if (G.renderer.xr.isPresenting || this.cine) return;
    const P = G.player, rig = G.rig || G.camera.parent; if (!rig) return;
    this.cine = { t: 0, kind, rig, shot: -1, st: 0, save: { pos: rig.position.clone(), ry: rig.rotation.y, cx: G.camera.rotation.x, cp: G.camera.position.clone(), yaw: P.yaw, pitch: P.pitch, fov: G.camera.fov }, a0: Math.random() * TAU };
    G.camera.fov = 52; G.camera.updateProjectionMatrix(); this.cineShot();
  }
  cineShots(kind) {
    const R = CFG.ARENA_R || 40;
    if (kind === 'boss') return [{ r0: R * 0.46, r1: R * 0.4, h0: 3.2, h1: 4.6, spin: 0.06, look: 3.2, dur: 99 }];
    return [{ r0: R * 0.66, r1: R * 0.6, h0: 14, h1: 11.5, spin: 0.05, look: 1.5, dur: 6.5 },          // general alta que baja
      { r0: R * 0.42, r1: R * 0.38, h0: 4.5, h1: 8.5, spin: -0.07, look: 2.5, dur: 6.5 },               // grúa que sube
      { r0: R * 0.34, r1: R * 0.24, h0: 2.3, h1: 2.6, spin: 0.04, look: 2.0, dur: 6.5 }];               // travelling bajo hacia el centro
  }
  // rayos del punto de cámara al centro: ¿hay algo en medio?
  cineClear(a, sh) {
    const G = this.G, T = THREE, list = this._rayList || (this._rayList = []); if (!list.length) G.scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible && o.material && !o.userData.lab && !/techo_cielo|limite_invisible/.test(o.name || '') && !(o.material.transparent && o.material.blending === T.AdditiveBlending) && !o.material.isShaderMaterial) list.push(o); });
    const rc = this._rc || (this._rc = new T.Raycaster()); let worst = 1;
    for (const u of [0, 0.5, 1]) {
      const r = sh.r0 + (sh.r1 - sh.r0) * u, h = sh.h0 + (sh.h1 - sh.h0) * u, aa = a + sh.spin * sh.dur * u, o = _v.set(Math.cos(aa) * r, h, Math.sin(aa) * r), tgt = new T.Vector3(0, sh.look, 0), d = tgt.clone().sub(o), L = d.length();
      rc.set(o, d.normalize()); rc.far = L - 1.5; const hit = rc.intersectObjects(list, false)[0]; if (hit) worst = Math.min(worst, hit.distance / L);
    }
    return worst;
  }
  cineShot() {
    const c = this.cine, L = this.cineShots(c.kind); c.shot = (c.shot + 1) % L.length; c.st = 0; const sh = c.sh = L[c.shot];
    let best = c.a0 + 2.1 * c.shot, bs = -1; for (let k = 0; k < 10; k++) { const a = c.a0 + 2.1 * c.shot + k * TAU / 10; const v = this.cineClear(a, sh); if (v > bs) { bs = v; best = a; } if (v >= 1) break; }
    c.a = best; if (c.shot > 0 || c.t > 0.1) { this.el.classList.remove('dip'); void this.el.offsetWidth; this.el.classList.add('dip'); }   // corte con un parpadeo a negro
  }
  cineTick(dt) {
    const c = this.cine; if (!c) return; c.t += dt; c.st += dt; const sh = c.sh; if (c.st > sh.dur) { this.cineShot(); return this.cineTick(0); }
    const G = this.G, u = Math.min(1, c.st / sh.dur), e = u * u * (3 - 2 * u), r = sh.r0 + (sh.r1 - sh.r0) * e, h = sh.h0 + (sh.h1 - sh.h0) * e, a = c.a + sh.spin * c.st;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r, tx = Math.cos(a + 2.2) * r * 0.08, tz = Math.sin(a + 2.2) * r * 0.08, dx = tx - px, dy = sh.look - h, dz = tz - pz;
    c.rig.position.set(px, 0, pz); c.rig.rotation.set(0, Math.atan2(-dx, -dz), 0); G.camera.position.set(0, h, 0); G.camera.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), 0, 0); c.rig.updateMatrixWorld(true);
  }
  cineEnd() {
    const c = this.cine; if (!c) return; this.cine = null; this._rayList = null; const G = this.G, S = c.save;
    c.rig.position.copy(S.pos); c.rig.rotation.set(0, S.ry, 0); G.camera.position.copy(S.cp); G.camera.rotation.set(S.cx, 0, 0); G.player.yaw = S.yaw; G.player.pitch = S.pitch; G.camera.fov = S.fov; G.camera.updateProjectionMatrix(); c.rig.updateMatrixWorld(true);
  }

  /* ───── partida ───── */
  // empieza (o reintenta) un capítulo en la arena actual
  begin({ ch = 0, step = 0 } = {}) {
    const G = this.G, C = CHAPTERS[ch]; if (!C) return;
    if (C.arena !== ARENA.id) { this.launch(ch); return; }
    this.active = true; this.ch = C; this.chI = ch; this.stepI = step; this.retries = 0; this.zaps = 0; this.gotNow = []; this.t0 = G.rtime; this.radioQ = []; this.radioCur = null;
    G.beginRun({ story: true });
    if (G.atmos.snapTime) G.atmos.snapTime(C.tod); else G.atmos.setTime(C.tod); if (C.rain) G.atmos.setRain(C.rain);   // 5.3: el capítulo ya empieza con su hora del día
    try { (this.comp || (this.comp = new Companions(G))).start(C); } catch (e) { G.report('personajes', e); }   // 5.3: CHISPA y los personajes en 3D
    G.state = 'cutscene'; this.cineStart();
    G.audio.setMusic('calm', 1.0);
    this.play(step === 0 ? (C.recap ? [['N', 'ANTERIORMENTE… ' + C.recap], ...C.intro] : C.intro) : [], () => this.stepStart(), { card: true });   // 5.3: «anteriormente» al empezar el capítulo
  }
  stepStart(retry = false) {
    const G = this.G, S = this.step; if (!S) return; this._bk = null;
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
  stop() { if (this.comp) this.comp.stop(); this.active = false; this.ch = null; this.seq = null; this.closeDlg(true); this.el.classList.remove('on'); this.radioQ = []; this.radioCur = null; this.E.radio.classList.remove('on'); this.vrRadio = null; this.removeChip(); this.drawVR(); this.E.obj.classList.remove('on'); }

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
      if (this.radioQ.length < 2) this.radioQ.push(CHIP_BARKS[Math.min(CHIP_BARKS.length - 1, this.chipsGot(ch) - 1)]);   // 5.3: Chispa comenta cada chip
      this.removeChip();
    }
  }
  chipsGot(ch) { return ch.chips.filter((_, i) => this.gotNow.includes(ch.id + '-' + i)).length; }

  /* ───── fin de capítulo ───── */
  chapterDone() {
    const G = this.G, ch = this.ch, got = this.chipsGot(ch), st = [1, this.retries === 0 ? 1 : 0, got >= ch.chips.length ? 1 : 0], prev = this.starsOf(ch.id);
    this.save.stars[ch.id] = prev.map((v, i) => (v || st[i] ? 1 : 0)); const sc = Math.round(G.score.value);
    if (!this.save.best[ch.id] || sc > this.save.best[ch.id]) this.save.best[ch.id] = sc; this.store();
    const time = G.rtime - this.t0, pb = this.save.btime[ch.id], rec = !pb || time < pb; if (rec) this.save.btime[ch.id] = time;   // 5.3: mejor tiempo por capítulo
    const page = ch.diary && !this.save.diary.includes(ch.id); if (page) this.save.diary.push(ch.id); this.store();
    if (G.progress && CHAPTERS.every((c) => !c.diary || this.save.diary.includes(c.id))) G.progress.unlock('diario');             // 5.3: página nueva del diario
    this.result = { st, got, sc, time, rec: rec && !!pb, page, pb };
    const P = G.progress; if (P) { if (ch.n === 1) P.unlock('hist1'); if (st.every(Boolean)) P.unlock('hist3');
      if (CHAPTERS.every((c) => c.chips.every((_, k) => this.save.chips.includes(c.id + '-' + k)))) P.unlock('chips'); if (ch.final) P.unlock('histfin'); }
    G.state = 'win'; G.audio.play('win'); G.audio.setMusic('calm', 2.0); try { G.gfx.fireworks(ch.final ? 14 : 8); } catch (e) { G.report('fuegos artificiales', e); }
    if (ch.post && ch.outro) { if (P) P.unlock(ch.ach || 'hist7'); G.atmos.setTime(ch.outroTod || 'sunrise'); this.cineStart(); this.play(ch.outro, () => { this.closeDlg(true); G.ui.showMenu(this.resultMenu()); }, { card: true }); }   // 5.3: cierre del epílogo jugable
    else if (ch.final) { this.save.done = true; this.store(); G.atmos.setTime('sunrise'); this.cineStart(); this.play(EPILOGUE, () => { this.closeDlg(true); G.extras.credits(() => G.ui.showMenu(this.resultMenu()), G.renderer.xr.isPresenting); }); }
    else { this.closeDlg(true); G.ui.showMenu(this.resultMenu()); }
  }
  resultMenu() {
    const G = this.G, ch = this.ch, r = this.result, i = this.chI, nx = CHAPTERS[i + 1], stars = (a) => a.map((v) => (v ? '★' : '☆')).join(' ');
    const best = this.starsOf(ch.id);
    const items = [];
    if (nx) items.push({ label: 'SIGUIENTE · CAP. ' + nx.n + ' ' + nx.title, primary: true, onClick: () => this.launch(i + 1) });
    items.push({ label: 'REPETIR CAPÍTULO', primary: !nx, onClick: () => this.launch(i) }, { label: 'MODO HISTORIA', onClick: () => { this.stop(); G.toMenu(); setTimeout(() => this.openMenu(), 50); } }, { label: 'MENÚ PRINCIPAL', onClick: () => { this.stop(); G.toMenu(); } });
    return { title: ch.final ? '¡HISTORIA COMPLETADA!' : ch.doneTitle || (ch.post ? '¡EPÍLOGO COMPLETADO!' : null) || 'CAPÍTULO ' + ch.n + ' COMPLETADO', grid: true, primary: items[0].onClick,
      lines: [{ t: stars(r.st), cls: 'rank' }, { t: ch.title, cls: 'big' },
        { t: (r.st[0] ? '★ Capítulo terminado' : '') + ' · ' + (r.st[1] ? '★ Sin reintentos' : '☆ Sin reintentos (te faltó)') + ' · ' + (r.st[2] ? '★ Los 3 chips de memoria' : '☆ Chips de memoria ' + r.got + '/3'), cls: 'small' },
        { t: 'Mejor resultado del capítulo: ' + stars(best) + ' · total de la historia ' + this.starCount() + '/' + CHAPTERS.length * 3 + ' estrellas', cls: 'small' },
        ...(r.rec ? [{ t: '⏱ ¡NUEVO MEJOR TIEMPO! ' + mmss(r.time), cls: 'small' }] : []),
        ...(this.zaps ? [{ t: '⚡ CHISPA te ayudó con ' + this.zaps + ' descarga' + (this.zaps === 1 ? '' : 's') + ' en este capítulo', cls: 'small' }] : []),   // 5.4
        ...(ch.diary ? [{ t: (r.page ? '✎ PÁGINA NUEVA EN EL DIARIO · ' : '✎ DIARIO · ') + ch.diary, cls: 'small' }] : []),
        ...(ch.final ? [{ t: 'Gracias por jugar LA NOCHE DE LAS MÁQUINAS. Juega en DIFÍCIL o busca los chips que te falten en el ARCHIVO.', cls: 'small' }] : [])],
      stats: [['PUNTAJE', fmt(r.sc)], [r.pb && !r.rec ? 'TIEMPO · MEJOR ' + mmss(r.pb) : 'TIEMPO', mmss(r.time)], ['BAJAS', G.score.kills], ['CHIPS', r.got + ' / 3'], ['REINTENTOS', this.retries], ['DIFICULTAD', this.diffK.name]], items };
  }
  deathMenu() {
    const G = this.G, S = this.step, tot = this.ch.steps.length;
    return { title: 'MISIÓN FALLIDA', primary: () => this.retry(), grid: true,
      lines: [{ t: 'Capítulo ' + this.ch.n + ' · ' + this.ch.title + ' · misión ' + (this.stepI + 1) + ' de ' + tot, cls: 'big' }, { t: S && S.boss ? 'CHISPA: Ese jefe pega duro. Muévete más y busca su punto débil.' : 'CHISPA: Nos tumbaron. Nos levantamos. Así funciona.', cls: 'small' },
        { t: 'REINTENTAR empieza esta misión otra vez con las mejoras que tenías (la estrella "sin reintentos" se pierde en esta partida).', cls: 'small' }],
      items: [{ label: 'REINTENTAR MISIÓN', primary: true, onClick: () => this.retry() },
        ...(this.retries >= 1 && this.save.diff !== 'relajado' ? [{ label: 'REINTENTAR EN RELAJADO', onClick: () => { this.save.diff = 'relajado'; this.store(); this.retry(); } }] : []),   // 5.3: si cuesta, ofrece bajar la dificultad
        { label: 'REINICIAR CAPÍTULO', onClick: () => this.begin({ ch: this.chI }) }, { label: 'MENÚ PRINCIPAL', onClick: () => { this.stop(); G.toMenu(); } }] };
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
    // 5.2: los capítulos son tarjetas (número, título, lugar y hora, estrellas o candado) en lugar de una lista de botones
    const items = [], cards = CHAPTERS.map((C, i) => {
      const ok = this.unlocked(i), s = this.starsOf(C.id), go = () => { if (ok) G.ui.push(this.brief(i)); else { G.audio.play('lock'); G.ui.toast('CAPÍTULO BLOQUEADO', 1.6, 'Termina el capítulo ' + (C.n - 1) + ' para abrirlo'); } };
      return { tag: 'CAPÍTULO ' + C.n + (ok ? (s.some(Boolean) ? '' : ' · NUEVO') : ' · BLOQUEADO'), title: C.title, desc: ok ? C.place : 'Termina el capítulo ' + (C.n - 1) + ' para abrirlo', foot: ok ? s.map((v) => (v ? '★' : '☆')).join(' ') + '   ' + (this.save.btime[C.id] ? '⏱ ' + mmss(this.save.btime[C.id]) : C.time) : '🔒', col: ok ? C.accent : '#55607a', off: !ok, onClick: go };
    });
    items.push({ label: () => 'Dificultad  ' + this.diffK.name, dec: () => { this.save.diff = D[(D.indexOf(this.save.diff) + D.length - 1) % D.length]; this.store(); }, inc: () => { this.save.diff = D[(D.indexOf(this.save.diff) + 1) % D.length]; this.store(); } },
      { label: 'ARCHIVO  ' + this.save.chips.length + '/' + CHIP_TOTAL, onClick: () => G.ui.push(this.archiveMenu()) }, { label: 'PERSONAJES', onClick: () => G.ui.push(this.castMenu()) }, { label: 'VOLVER', onClick: () => { if (!G.ui.pop()) { G.ui.hideMenu(); document.body.classList.remove('covermenu'); if (G.renderer.xr.isPresenting && G.state === 'menu' && G.titleMenu) G.ui.showMenu(G.titleMenu()); } } });
    return { title: 'MODO HISTORIA', grid: true, back: () => { if (G.renderer.xr.isPresenting && G.titleMenu) G.ui.showMenu(G.titleMenu()); else { G.ui.hideMenu(); document.body.classList.remove('covermenu'); } },
      lines: [{ t: 'LA NOCHE DE LAS MÁQUINAS', cls: 'big' }, { t: 'Una noche, seis arenas y un amanecer. Los robots que cuidaban la ciudad ya no obedecen, y una voz que se hace llamar OMEGA quiere tomar el control antes de que salga el sol.', cls: 'small' },
        { t: () => 'Estrellas ' + this.starCount() + '/' + CHAPTERS.length * 3 + ' · Chips de memoria ' + this.save.chips.length + '/' + CHIP_TOTAL + (this.save.done ? ' · HISTORIA COMPLETADA' : ''), cls: 'small' }, { t: () => this.diffK.desc, cls: 'small' }], items, cards, cardH: CHAPTERS.length > 6 ? 196 : 250, cardCols: 3 };
  }
  brief(i) {
    const G = this.G, C = CHAPTERS[i], s = this.starsOf(C.id), got = C.chips.filter((_, k) => this.hasChip(C.id + '-' + k)).length, boss = C.steps.filter((x) => x.boss).map((x) => BOSS_NAMES[x.boss] || x.boss).join(' y ');
    const other = C.arena !== ARENA.id, minis = [...new Set(C.steps.filter((x) => !x.boss && x.d && x.d <= 14 && x.d % 5 !== 0 && MINI_BY_WAVE[x.d]).map((x) => MINIS[MINI_BY_WAVE[x.d]].name))];   // 5.3: los mini jefes del capítulo
    return { title: 'CAPÍTULO ' + C.n + ' · ' + C.title, primary: () => this.launch(i), view: this.poster(C), viewDraw: true,
      lines: [{ t: C.place + ' · ' + C.time, cls: 'big' }, { t: C.blurb }, { t: 'Arena: ' + arenaName(C.arena) + ' · ' + C.steps.length + ' misiones · jefe' + (boss.includes(' y ') ? 's' : '') + ': ' + boss + (minis.length ? ' · mini jefe' + (minis.length > 1 ? 's' : '') + ': ' + minis.join(', ') : ''), cls: 'small' },
        { t: 'Estrellas: ' + s.map((v) => (v ? '★' : '☆')).join(' ') + ' (terminar · sin reintentos · los 3 chips) · chips encontrados ' + got + '/3' + (this.save.best[C.id] ? ' · mejor puntaje ' + fmt(this.save.best[C.id]) : '') + (this.save.btime[C.id] ? ' · mejor tiempo ' + mmss(this.save.btime[C.id]) : ''), cls: 'small' },
        { t: 'Dificultad: ' + this.diffK.name, cls: 'small' },
        ...(other ? [{ t: 'Este capítulo se juega en ' + arenaName(C.arena) + ': el juego se recarga en esa arena' + (G.renderer.xr.isPresenting ? ' y sale de VR; luego pulsa otra vez ENTRAR EN VR.' : '.'), cls: 'small warn' }] : [])],
      items: [{ label: other ? 'IR A ' + arenaName(C.arena).toUpperCase() : 'COMENZAR', primary: true, onClick: () => this.launch(i) }, { label: 'VOLVER', onClick: () => { if (!G.ui.pop()) G.ui.showMenu(this.menu()); } }] };
  }
  // 5.2: póster del capítulo (número, título, lugar y los personajes que aparecen) para la ficha antes de jugar
  poster(C) {
    const cv = this._poster || (this._poster = Object.assign(document.createElement('canvas'), { width: 360, height: 360, className: 'castview' })), c = cv.getContext('2d'), W = 360;
    const who = []; const add = (L) => { for (const l of L || []) if (l && CAST[l[0]] && l[0] !== 'N' && !who.includes(l[0])) who.push(l[0]); };
    add(C.intro); for (const st of C.steps) { add(st.start); add(st.end); add(st.mid); add(st.bl); }
    const g = c.createLinearGradient(0, 0, 0, W); g.addColorStop(0, '#0a1430'); g.addColorStop(1, '#02050c'); c.fillStyle = g; rr(c, 0, 0, W, W, 26); c.fill();
    const hl = c.createRadialGradient(W / 2, 110, 10, W / 2, 110, 240); hl.addColorStop(0, C.accent + '55'); hl.addColorStop(1, C.accent + '00'); c.fillStyle = hl; c.fillRect(0, 0, W, W);
    c.save(); c.globalAlpha = 0.16; c.strokeStyle = C.accent; c.lineWidth = 3; c.font = `900 220px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(String(C.n).padStart(2, '0'), W / 2, 120); c.restore();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = C.accent; c.font = `800 15px ${FONT}`; c.fillText('C A P Í T U L O   ' + C.n, W / 2, 46);
    c.fillStyle = '#fff'; c.shadowColor = C.accent; c.shadowBlur = 18; c.font = `900 ${C.title.length > 15 ? 30 : 36}px ${FONT}`; c.fillText(C.title, W / 2, 136, W - 30); c.shadowBlur = 0;
    const lg = c.createLinearGradient(60, 0, W - 60, 0); lg.addColorStop(0, C.accent + '00'); lg.addColorStop(0.5, C.accent); lg.addColorStop(1, C.accent + '00'); c.fillStyle = lg; c.fillRect(60, 152, W - 120, 2);
    c.fillStyle = '#c9d8f2'; c.font = `600 14px ${FONT}`; c.fillText(C.place + '  ·  ' + C.time, W / 2, 178, W - 30);
    const n = Math.min(who.length, 4), sz = 70, gap = 12, x0 = (W - (n * sz + (n - 1) * gap)) / 2, pc = document.createElement('canvas'); pc.width = pc.height = sz * 2;
    who.slice(0, 4).forEach((k, j) => { drawPortrait(pc.getContext('2d'), k, sz * 2, 1.3 + j); c.drawImage(pc, x0 + j * (sz + gap), 214, sz, sz); c.fillStyle = CAST[k].color; c.font = `800 10px ${FONT}`; c.fillText(CAST[k].short || '', x0 + j * (sz + gap) + sz / 2, 300); });
    c.fillStyle = 'rgba(200,216,242,.55)'; c.font = `700 11px ${FONT}`; c.fillText(n ? 'EN ESTE CAPÍTULO' : '', W / 2, 330);
    c.strokeStyle = C.accent + '88'; c.lineWidth = 2; rr(c, 1, 1, W - 2, W - 2, 26); c.stroke();
    return cv;
  }
  archiveMenu() {
    const G = this.G;
    return { title: 'ARCHIVO · ' + this.save.chips.length + '/' + CHIP_TOTAL, lines: [{ t: 'Los chips de memoria que encuentras en las arenas cuentan lo que pasó antes de esta noche.', cls: 'small' }], grid: true,
      items: [...CHAPTERS.map((C) => { const got = C.chips.filter((_, k) => this.hasChip(C.id + '-' + k)).length; return { label: 'CAP. ' + C.n + ' · ' + C.title + '  ' + got + '/3', onClick: () => G.ui.push(this.archiveCh(C)) }; }),
        { label: 'DIARIO DE LA OPERADORA  ' + this.save.diary.length + '/' + CHAPTERS.filter((C) => C.diary).length, onClick: () => G.ui.push(this.diaryMenu()) },
        { label: 'EXPEDIENTES DE JEFES  ' + this.dossiersGot() + '/' + Object.keys(DOSSIERS).length, onClick: () => G.ui.push(this.dossierMenu()) },
        { label: 'FICHAS DE MINI JEFES  ' + this.minisGot() + '/' + Object.keys(MINIS).length, onClick: () => G.ui.push(this.miniFiles()) }, { label: 'VOLVER', onClick: () => G.ui.pop() }] };
  }
  // 5.4: expedientes de los jefes: se abren al derrotarlos (en cualquier modo)
  dossiersGot() { const T = (this.G.progress && this.G.progress.tot) || {}; return Object.keys(DOSSIERS).filter((k) => T['bk_' + k]).length; }
  // 5.4: fichas de los mini jefes (se abren al vencer a cada uno en cualquier modo, salvo la demostración)
  minisGot() { const T = (this.G.progress && this.G.progress.tot) || {}; return Object.keys(MINIS).filter((k) => T['m_' + k]).length; }
  miniFiles() {
    const T = (this.G.progress && this.G.progress.tot) || {};
    const L = Object.entries(MINIS).sort((a, b) => a[1].wave - b[1].wave).flatMap(([k, d]) => (T['m_' + k] ? [{ t: '▣ ' + d.name + ' · oleada ' + d.wave, cls: 'big' }, { t: d.sub + '. ' + (MINI_TIPS[k] || ''), cls: 'small' }]
      : [{ t: '▢ ??? · oleada ' + d.wave, cls: 'big' }, { t: 'Vence a este mini jefe para abrir su ficha.', cls: 'small' }]));
    return { title: 'FICHAS DE MINI JEFES', lines: L, items: [{ label: 'VOLVER', onClick: () => this.G.ui.pop() }] };
  }
  dossierMenu() {
    const T = (this.G.progress && this.G.progress.tot) || {};
    const L = Object.keys(DOSSIERS).flatMap((k) => (T['bk_' + k] ? [{ t: '▣ ' + (BOSS_NAMES[k] || k.toUpperCase()) + ' · derrotado ' + T['bk_' + k] + (T['bk_' + k] === 1 ? ' vez' : ' veces'), cls: 'big' }, { t: DOSSIERS[k], cls: 'small' }]
      : [{ t: '▢ ' + (BOSS_NAMES[k] || k.toUpperCase()) + ' · CLASIFICADO', cls: 'big' }, { t: 'Derrótalo para abrir su expediente.', cls: 'small' }]));
    return { title: 'EXPEDIENTES DE JEFES', lines: L, items: [{ label: 'VOLVER', onClick: () => this.G.ui.pop() }] };
  }
  // 5.3: el diario de la operadora siete: una página por capítulo terminado
  diaryMenu() {
    const L = CHAPTERS.filter((C) => C.diary).flatMap((C) => (this.save.diary.includes(C.id) ? [{ t: '✎ CAP. ' + C.n + ' · ' + C.title, cls: 'big' }, { t: C.diary, cls: 'small' }] : [{ t: '✎ CAP. ' + C.n + ' · ???', cls: 'big' }, { t: 'Termina el capítulo para escribir esta página.', cls: 'small' }]));
    return { title: 'DIARIO DE LA OPERADORA', lines: L, items: [{ label: 'VOLVER', onClick: () => this.G.ui.pop() }] };
  }
  archiveCh(C) {
    return { title: 'ARCHIVO · ' + C.title, lines: C.chips.flatMap(([t, txt], k) => (this.hasChip(C.id + '-' + k) ? [{ t: '◆ ' + t, cls: 'big' }, { t: txt, cls: 'small' }] : [{ t: '◇ ??? · chip ' + (k + 1) + ' sin encontrar', cls: 'big' }, { t: 'Búscalo en el capítulo ' + C.n + ', misión ' + (C.steps.findIndex((s) => s.chip === k) + 1) + '.', cls: 'small' }])),
      items: [{ label: 'VOLVER', onClick: () => this.G.ui.pop() }] };
  }
  // 5.2: galería de personajes con su retrato
  castMenu(k = 0) {
    const G = this.G, keys = Object.keys(CAST).filter((x) => x !== 'N'), who = keys[(k + keys.length) % keys.length], P = CAST[who];
    const cv = this._castCv || (this._castCv = Object.assign(document.createElement('canvas'), { width: 320, height: 320, className: 'castview' })); drawPortrait(cv.getContext('2d'), who, 320, 2.2);
    const go = (d) => { G.ui.pop(); G.ui.push(this.castMenu(k + d)); };
    return { title: 'PERSONAJES', view: cv, viewDraw: true, lines: [{ t: P.name, cls: 'big' }, { t: P.role, cls: 'small' }, { t: P.bio || '' }, { t: (keys.indexOf(who) + 1) + ' de ' + keys.length, cls: 'small' }], grid: true,
      items: [{ label: '◀  ANTERIOR', onClick: () => go(-1) }, { label: 'SIGUIENTE  ▶', onClick: () => go(1) }, { label: 'VOLVER', primary: true, onClick: () => G.ui.pop() }] };
  }

  // al cargar: si venías de elegir un capítulo de otra arena, se abre su ficha
  pending() { let p = null; try { p = JSON.parse(localStorage.getItem(PEND)); localStorage.removeItem(PEND); } catch (e) { /* sin datos */ } return p && CHAPTERS[p.ch] ? p.ch : null; }

  /* ───── cada cuadro ───── */
  // 5.2: rastreador de misión (PC y teléfono): capítulo, misión actual con su meta, avance por misiones y chip pendiente
  goalText(S) {
    const G = this.G, O = G.play2 && G.play2.obj;
    if (S.boss) return 'Derrota a ' + (BOSS_NAMES[S.boss] || S.boss.toUpperCase());
    if (O && O.k === 'gen') return 'Defiende el generador' + (O.hp != null ? ' · ' + Math.max(0, Math.round(O.hp)) + ' %' : '');
    if (S.obj === 'gen') return 'Defiende el generador';
    if (S.obj === 'bombs') return 'Desactiva las bombas';
    if (S.obj === 'zone') return 'Mantén la zona marcada';
    if (S.obj === 'hack') return 'Protege el hackeo de Chispa';
    const n = G.enemies && G.enemies.list ? G.enemies.list.filter((e) => !e.dead).length : 0;
    return 'Acaba con los robots' + (n ? ' · quedan ' + n : '');
  }
  trackTick(rdt) {
    const G = this.G, E = this.E.obj, on = this.active && G.state === 'playing' && !this.inCut() && !G.renderer.xr.isPresenting && !!this.step;
    E.classList.toggle('on', on); if (!on) { this._trk = ''; return; }
    this._trkT = (this._trkT || 0) - rdt; if (this._trkT > 0) return; this._trkT = 0.25;
    const C = this.ch, S = this.step, n = C.steps.length, i = this.stepI, cid = S.chip != null ? C.id + '-' + S.chip : null;
    const cn = this.ch ? this.chipsGot(this.ch) + '/' + this.ch.chips.length : '';                                  // 5.3: cuántos llevas del capítulo
    const chip = cid == null ? '' : this.gotNow.includes(cid) ? '<em class="ok">◆ Chip de memoria recogido · ' + cn + '</em>' : '<em>◇ Chip de memoria en la arena · sigue la marca · ' + cn + '</em>';
    const seg = C.steps.map((_, k) => '<i class="' + (k < i ? 'd' : k === i ? 'c' : '') + '"></i>').join('');
    const h = '<small>CAPÍTULO ' + C.n + ' · ' + C.title + '</small><b><span>MISIÓN ' + (i + 1) + '/' + n + '</span>' + this.goalText(S) + '</b><div class="sseg">' + seg + '</div>' + chip;
    if (h !== this._trk) { this._trk = h; E.innerHTML = h; E.style.setProperty('--ac', C.accent); }
  }
  update(rdt) {
    this.t += rdt; const G = this.G, d = this.dlg;
    if (d && d.block) {
      d.t += rdt;
      if (d.card) { if (d.t >= d.wait) this.advance(); }
      else if (!d.done) { d.i += rdt * 52; const n = Math.min(d.text.length, Math.floor(d.i)); if (n !== d.shown.length) { d.shown = d.text.slice(0, n); this.E.text.textContent = d.shown; if (G.renderer.xr.isPresenting) this.drawVR(); if (n % 3 === 0) G.audio.play('click', { vol: 0.08, pitch: 1.6 + Math.random() * 0.3 }); } if (n >= d.text.length) { d.done = true; d.t = 0; this.E.next.style.opacity = 1; this.drawVR(); } }
      else if (G.renderer.xr.isPresenting && d.t > d.wait) this.advance();                    // en VR avanza solo después de leer (o con el gatillo)
      if (!d.card && d.who !== 'N') drawPortrait(this.E.por.getContext('2d'), d.who, 300, this.t, d.done ? 0 : 1);
      if (G.renderer.xr.isPresenting && d.card && !this.vr.m.visible) this.drawVR();
    }
    if (this.vr.m.visible) this.vrFollow(rdt);
    this.radioTick(rdt); this.cineTick(rdt); this.chipTick(rdt);
    if (this.comp && this.comp.on) { try { this.comp.update(rdt, this); } catch (e) { this.G.report('personajes', e); this.comp.stop(); } }
    this.trackTick(rdt);
    if (!this.active || G.state !== 'playing') return;
    const S = this.step, W = G.waves; if (!S) return;
    if (W.phase === 'fight') {
      const frac = W.total ? (W.total - W.queue.length) / W.total : 0;
      if (!this.midSaid && frac >= 0.5 && S.mid) { this.midSaid = true; this.play(S.mid, null, { block: false }); }
      const B = G.ui.boss;
      if (B && !B.dead) { if (!this.bossSaid && S.bl) { this.bossSaid = true; this.play(S.bl, null, { block: false }); } if (!this.lowSaid && B.maxHp && B.hp / B.maxHp < 0.4 && S.low) { this.lowSaid = true; this.play(S.low, null, { block: false }); } }
      this.barks(rdt);
    }
  }
  // 5.3: comentarios por radio según lo que pasa en la pelea: la primera vez que ves cada tipo de máquina, vida baja,
  // mini jefe a la vista, rachas de bajas y mucho tiempo sin daño (cada uno con su propio tiempo de espera)
  barks(rdt) {
    const G = this.G, b = this._bk || (this._bk = { t: 0, scan: 0, k0: G.score.kills, kt: [], low: false, mini: null, safe: 0, hp0: G.player.hp, multiCd: 0, safeSaid: false });
    b.t -= rdt; b.scan -= rdt; b.multiCd -= rdt; const say = (lines) => { if (this.radioQ.length < 2) for (const l of lines) this.radioQ.push(l); b.t = 6; };
    if (!this.save.seen) this.save.seen = [];
    if (b.scan <= 0 && b.t <= 0 && this.radioQ.length < 2 && !this.radioCur) {                                                         // primera vez que aparece cada máquina
      b.scan = 0.6; const seen = new Set(G.enemies.list.filter((e) => !e.dead && !e.weak).map((e) => e.type));
      for (const ty of seen) if (BARKS[ty] && !this.save.seen.includes(ty)) { this.save.seen.push(ty); this.store(); say(BARKS[ty]); break; }
      if (b.t <= 0) for (const e of G.enemies.list) { const k = e.elite && !e.dead ? 'e_' + e.elite : null; if (k && ELITE_BARKS[e.elite] && !this.save.seen.includes(k)) { this.save.seen.push(k); this.store(); say(ELITE_BARKS[e.elite]); break; } }   // primera vez de cada élite
      const mi = G.enemies.list.find((e) => e.mini && !e.dead); if (mi && b.mini !== mi && b.t <= 0) { b.mini = mi; say([['C', '¡Ese es enorme! ' + (mi.title || 'Mini jefe') + ' a la vista: cuesta, pero suelta premios.'], ...(MINI_TIPS[mi.mini] ? [['V', MINI_TIPS[mi.mini]]] : [])]); }   // 5.4: Víctor da un consejo de cada mini jefe
    }
    const Bo = G.ui.boss; if (Bo && Bo.fury && !Bo.dead && b.fury !== Bo) { b.fury = Bo; if (this.radioQ.length < 2) this.radioQ.push(FURY_BARKS[Math.floor(Math.random() * FURY_BARKS.length)]); }   // el jefe entra en FURIA FINAL
    const P = G.player, hpF = P.hp / (P.hpMax || 100);
    if (!b.low && hpF < 0.3 && P.alive) { b.low = true; say([[Math.random() < 0.5 ? 'R' : 'C', Math.random() < 0.5 ? 'Siete, tu vida está baja. Busca un botiquín o aléjate un momento.' : '¡Te están dando duro! Respira, muévete y busca algo verde.']]); }
    if (hpF > 0.6) b.low = false;
    if (G.score.kills > b.k0) { for (let i = b.k0; i < G.score.kills; i++) b.kt.push(G.rtime); b.k0 = G.score.kills; }
    b.kt = b.kt.filter((t) => G.rtime - t < 1.4);
    if (b.kt.length >= 3 && b.multiCd <= 0 && b.t <= 0) { b.multiCd = 45; b.kt.length = 0; say([['C', MULTI[Math.floor(Math.random() * MULTI.length)]]]); }
    if (P.hp < b.hp0 - 0.5) b.safe = 0; else b.safe += rdt; b.hp0 = P.hp;
    if (!b.safeSaid && b.safe > 40 && b.t <= 0) { b.safeSaid = true; say([['C', 'Cuarenta segundos sin un rasguño. ¿Segura que no eres un robot?']]); }
  }
}
// primera vez que ves cada máquina (las que el guion ya presenta no llevan comentario)
// 5.4: consejo de Víctor cuando aparece cada mini jefe en la historia
const MINI_TIPS = {
  reina: 'La REINA vuela alto y lanza medusas. Su núcleo es chico: apunta con calma.', asedio: 'El COLOSO DE ASEDIO dispara morteros: si ves círculos en el piso, muévete ya.',
  alfa: 'El ALFA salta en cadena. Cuando se agache, esquiva de lado.', centinela: 'El CENTINELA gira un láser: crúzalo con el impulso o aléjate.',
  excavadora: 'La EXCAVADORA se esconde bajo tierra; al salir suelta una onda. Crúzala con impulso.', tormenta: 'El NÚCLEO TORMENTA llama rayos: sal de los círculos violetas.',
  grua: 'La GRÚA te va a jalar y aventar chatarra. Corre de lado, no hacia atrás.', escuadra: 'ALA DE ACERO bombardea en abanico. Sal de su línea y dispárale a la bodega.',
  prisma: 'El PRISMA te regresa las balas partidas en tres. Rodéalo o pégale cuando levante el espejo.', baluarte: 'El BALUARTE protege a todos con su cúpula. Tumba el plato de arriba primero.',
  tejedora: 'La REINA TEJEDORA suelta crías y telarañas en abanico: busca el hueco.',
};
const BARKS = {
  turret: [['R', 'Torretas saliendo del piso. Cuando te marquen con el láser rojo, ponte detrás de algo.']],
  leaper: [['C', '¡Saltarines! Cuando se agachen con brillo rosa, muévete. Hablo muy en serio.']],
  sniper: [['R', 'Francotirador en posición. Si el láser se queda fijo sobre ti, sal de su línea.']],
  thief: [['C', 'Ese ladrón viene por tu escudo. Esquiva con impulso para cortar su rayo.']],
  mimic: [['C', 'Esa caja me mira raro… ¡es un MIMO! Las cajas normales no tienen dientes, ¿verdad?']],
  splitter: [['V', 'Divisores: metal líquido. Cada pedazo se vuelve a partir; algo que pegue en área te ayuda.']],
  engineer: [['V', 'Un ingeniero de la red: si termina de soldar, arma una torreta. Derríbalo mientras trabaja.']],
  mole: [['V', '¡Cuidado con el piso! Los TOPOS de mantenimiento viajan bajo tierra: sal del círculo naranja.'], ['C', 'Yo vuelo. Por fin una ventaja.']],
  weaver: [['V', 'Esas TEJEDORAS tendían cable entre los postes. Ahora tienden redes para atraparte: no pises lo blanco.']],
  bomber: [['R', '¡Bombardero en el aire! Va a pasar encima de ti soltando bombas: sal de su línea.'], ['C', 'Ese vuela más alto que yo. No me gusta nada.']],
  warden: [['V', 'Ese trípode es un PROTECTOR: su cúpula cian blinda a las máquinas que están dentro. Derríbalo primero.']],
  espejo: [['V', 'Ojo: ESPEJO. Lo que le dispares de frente te regresa. Rodéalo o espera a que levante el espejo.'], ['C', 'Por fin una máquina que se arregla antes de salir… igual le voy a rayar el espejo.']],
  magnet: [['V', 'Un IMÁN de grúa. Cuando chisporrotee te va a jalar: corre de lado o usa el impulso.'], ['C', '¡A mí que no me jale! Soy de aluminio… creo.']],
  pulsar: [['R', 'Detecto pulsos electromagnéticos. Ese PULSAR te recalienta las armas: aléjate cuando se cargue.'], ['C', 'Si me alcanza un pulso de esos, me reinicio. Otra vez.']],
};
// 5.3: la primera vez que aparece cada tipo de élite
const ELITE_BARKS = {
  armored: [['R', 'Ese brilla en azul: ÉLITE BLINDADO. Rómpele el escudo antes de buscar el daño.']],
  swift: [['C', '¡Ese va en turbo! ÉLITE VELOZ. No le des la espalda.']],
  volatile: [['R', 'ÉLITE EXPLOSIVO: cuando caiga, aléjate. Va a reventar.']],
  regen: [['V', 'ÉLITE REGENERADOR: se repara si dejas de dispararle. No lo sueltes.']],
  vamp: [['C', 'Ese se cura cuando te pega. Qué asco. ÉLITE VAMPÍRICO.']],
  giant: [['C', '¿Ese siempre fue tan grande? ¡ÉLITE GIGANTE! Apunta a su punto débil, que también creció.']],
  shock: [['V', 'ÉLITE ELÉCTRICO: descarga todo lo que tiene cerca. Pelea a distancia.']],
  frost: [['R', 'ÉLITE GÉLIDO: si te pega, te congela los pies. Mantén la distancia.']],
  stealth: [['V', 'Ese casi no se ve: ÉLITE FURTIVO. De lejos desaparece del radar; acércate o dale un tiro para descubrirlo.']],
  twin: [['C', '¡Cuidado, ese es DUPLICADOR! Cuando caiga van a salir dos chiquitos. Dos. Chiquitos. Qué miedo.']],
};
const FURY_BARKS = [['R', '¡Está en FURIA FINAL! Ya casi lo tienes, Siete: busca los huecos.'], ['C', '¡Se enojó! Eso significa que le queda poquito. ¿Verdad? ¿VERDAD?'], ['V', 'Sus sistemas están al límite: ataca más rápido, pero ya no aguanta mucho.']];
const CHIP_BARKS = [['C', '¡Chip recuperado! Lo descifro y lo guardo en el ARCHIVO.'], ['C', 'Otro chip. Esto empieza a parecer un rompecabezas… y a mí me encantan.'], ['V', 'Ese es el último del capítulo. Con esto entiendo un poco más lo que hizo OMEGA.']];
const MULTI = ['¡Triple! Te estoy grabando para mi canal.', '¡Eso! Ni yo calculo tan rápido.', '¡Limpieza total! La RED MANTIS estaría orgullosa… bueno, no.', '¡Combo! Si esto fuera un videojuego, ya estarías en el récord.', '¡Uf! Ni tiempo me dio de gritar.'];
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mmss = (t) => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
