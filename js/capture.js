// capture.js — fotos y videos del juego (PC y teléfono; en el visor no hay dónde guardar archivos):
//   83 MODO FOTO: congela la partida, cámara libre, filtros y guarda un PNG
//   86 GRABACIÓN: guarda los últimos 30 segundos con F8 (dos grabadoras escalonadas de 60 s; se toma la que lleva más de 30 s)
//   85 TARJETA DE RESULTADO: imagen de 1080×1350 con tu puntaje, para compartir o descargar
import * as THREE from 'three';
import { ARENA, CFG } from './config.js';
import { fmt } from './hudutil.js';
import { TEAM } from './extras.js';

const FILTERS = [['NORMAL', ''], ['CINE', 'contrast(1.15) saturate(1.2)'], ['BLANCO Y NEGRO', 'grayscale(1) contrast(1.2)'], ['NOCTURNO', 'hue-rotate(150deg) saturate(1.4) brightness(1.1)'], ['VIEJO', 'sepia(0.8) contrast(1.1)']];
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); };
const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

export class Capture {
  constructor(G) {
    this.G = G; G.capture = this; this.photo = null; this.recs = [];
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false));
    if (G.settings.rec && !G.isPhone) setTimeout(() => this.recorder(true), 1500);
    G.renderer.xr.addEventListener('sessionstart', () => { if (this.recs.length) this.recorder(false); });             // en el visor la pantalla de la página no se dibuja: no se graba nada (y se ahorra trabajo)
    G.renderer.xr.addEventListener('sessionend', () => { if (G.settings.rec && !G.isPhone) setTimeout(() => this.recorder(true), 500); });
  }

  /* ════════ 83 · modo foto ════════ */
  startPhoto() {
    const G = this.G; if (G.renderer.xr.isPresenting || this.photo) return;
    const { rig, camera } = G; G.ui.hideMenu(); G.input.unlock && G.input.unlock();
    this.photo = { st: G.state, rp: rig.position.clone(), rr: rig.rotation.clone(), cp: camera.position.clone(), cq: camera.quaternion.clone(), fov: camera.fov, yaw: 0, pitch: 0, keys: new Set(), f: 0, drag: null };
    const wp = new THREE.Vector3(), e = new THREE.Euler().setFromQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()), 'YXZ'); camera.getWorldPosition(wp);
    this.photo.yaw = e.y; this.photo.pitch = e.x; rig.position.set(wp.x, 0, wp.z); rig.rotation.set(0, 0, 0); camera.position.set(0, wp.y, 0); this.photo.y = wp.y;
    G.state = 'photo'; document.body.classList.add('photomode');
    let p = document.getElementById('photoBar'); if (!p) { p = document.createElement('div'); p.id = 'photoBar'; document.body.appendChild(p); }
    const touch = G.touch || document.body.classList.contains('touchmode');
    p.innerHTML = '<b>MODO FOTO</b> <span>' + (touch ? 'Un dedo: mirar · dos dedos: pellizca para avanzar o retroceder y arrastra para subir, bajar o ir de lado · filtro <i id="phF"></i>' : 'Arrastra para mirar · WASD moverte · Q/E subir y bajar · rueda: zoom · F: filtro <i id="phF"></i> · ESPACIO: guardar foto · ESC: salir') + '</span> <button id="phSave">GUARDAR FOTO</button> <button id="phFilt">FILTRO</button> <button id="phExit">SALIR</button>';
    p.querySelector('#phSave').onclick = () => this.savePhoto(); p.querySelector('#phExit').onclick = () => this.endPhoto(); p.querySelector('#phFilt').onclick = () => { if (this.photo) this.setFilter(this.photo.f + 1); }; this.setFilter(0);
    const cv = G.renderer.domElement;
    this._md = (ev) => { this.photo && (this.photo.drag = [ev.clientX, ev.clientY]); }; this._mu = () => { this.photo && (this.photo.drag = null); };
    this._mm = (ev) => { const P = this.photo; if (!P || !P.drag) return; P.yaw -= (ev.clientX - P.drag[0]) * 0.004; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - (ev.clientY - P.drag[1]) * 0.004)); P.drag = [ev.clientX, ev.clientY]; };
    this._wh = (ev) => { const P = this.photo; if (!P) return; camera.fov = Math.max(15, Math.min(100, camera.fov + Math.sign(ev.deltaY) * 4)); camera.updateProjectionMatrix(); };
    // táctil: un dedo mira; dos dedos: pellizcar = avanzar/retroceder, arrastrar = subir/bajar y moverse de lado
    const two = (ev) => { const [a, b] = ev.touches; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    this._tp = null; this._ts = (ev) => { const P = this.photo; if (!P) return; if (ev.touches.length >= 2) { this._tp = two(ev); P.drag = null; } else { const t = ev.touches[0]; if (t) P.drag = [t.clientX, t.clientY]; } };
    this._tm = (ev) => {
      const P = this.photo; if (!P) return;
      if (ev.touches.length >= 2 && this._tp) {
        const n = two(ev), o = this._tp, f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
        rig.position.addScaledVector(f, (n.d - o.d) * 0.03).addScaledVector(r, -(n.x - o.x) * 0.02); P.y = Math.max(0.2, Math.min(30, P.y - (n.y - o.y) * 0.02)); this._tp = n; return;
      }
      const t = ev.touches[0]; if (t) this._mm({ clientX: t.clientX, clientY: t.clientY });
    };
    this._te = (ev) => { const P = this.photo; if (!P) return; this._tp = ev.touches.length >= 2 ? two(ev) : null; const t = ev.touches[0]; P.drag = t ? [t.clientX, t.clientY] : null; };
    cv.addEventListener('mousedown', this._md); addEventListener('mouseup', this._mu); addEventListener('mousemove', this._mm); cv.addEventListener('wheel', this._wh, { passive: true }); cv.addEventListener('touchstart', this._ts, { passive: true }); cv.addEventListener('touchmove', this._tm, { passive: true }); cv.addEventListener('touchend', this._te, { passive: true });
  }
  setFilter(i) { const P = this.photo; P.f = (i + FILTERS.length) % FILTERS.length; this.G.renderer.domElement.style.filter = FILTERS[P.f][1]; const el = document.getElementById('phF'); if (el) el.textContent = '(' + FILTERS[P.f][0] + ')'; }
  photoStep(rdt) {
    const P = this.photo, G = this.G; if (!P) return; const { rig, camera } = G, k = P.keys, sp = (k.has('ShiftLeft') ? 9 : 3.5) * rdt;
    const f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
    if (k.has('KeyW')) rig.position.addScaledVector(f, sp); if (k.has('KeyS')) rig.position.addScaledVector(f, -sp); if (k.has('KeyD')) rig.position.addScaledVector(r, sp); if (k.has('KeyA')) rig.position.addScaledVector(r, -sp);
    if (k.has('KeyE')) P.y = Math.min(30, P.y + sp); if (k.has('KeyQ')) P.y = Math.max(0.2, P.y - sp);
    const lim = CFG.ARENA_R + 6, d = Math.hypot(rig.position.x, rig.position.z); if (d > lim) rig.position.multiplyScalar(lim / d);
    camera.position.set(0, P.y, 0); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ'); rig.updateMatrixWorld(true);
  }
  savePhoto() {
    const G = this.G, P = this.photo; if (!P) return; const cv = G.renderer.domElement; try { G.gfx.render(); } catch (e) { G.renderer.render(G.scene, G.camera); }   // igual que en pantalla (brillo, pantalla dividida del laboratorio)
    const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; const x = out.getContext('2d'); x.filter = FILTERS[P.f][1] || 'none'; x.drawImage(cv, 0, 0);
    x.filter = 'none'; x.font = 'bold ' + Math.round(out.height * 0.022) + 'px system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.75)'; x.textAlign = 'right'; x.fillText('PATIO URBANO VR · ' + ARENA.name, out.width - 20, out.height - 20);
    const tag = G.lab && G.lab.on ? G.lab.photoTag() : null;                                          // en el laboratorio: qué vista es (y la línea de la pantalla dividida)
    if (tag) { x.textAlign = 'left'; x.fillText(tag.text, 20, out.height - 20); if (tag.split) { const X = Math.round(out.width * tag.split); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(X - 1, 0, 2, out.height); x.font = 'bold ' + Math.round(out.height * 0.02) + 'px system-ui, sans-serif'; x.textAlign = 'right'; x.fillText('IMAGEN FINAL', X - 14, 34); x.textAlign = 'left'; x.fillText(tag.right, X + 14, 34); } }
    out.toBlob((b) => { if (b) { download(b, 'patio_urbano_foto_' + stamp() + '.png'); G.ui.toast('FOTO GUARDADA', 1.4); G.audio.play('ui'); } }, 'image/png');
  }
  endPhoto() {
    const G = this.G; if (!this.photo) return; this.abort();
    G.state = 'paused'; if (G.markPaused) G.markPaused(); G.ui.showMenu(G.menus.pauseMenu());
  }
  // cierra el modo foto (y el laboratorio) sin abrir la pausa: al regresar a la portada o al empezar otra partida
  abort() {
    const G = this.G, P = this.photo; if (!P) return; if (G.lab && G.lab.on) G.lab.close(true);     // si el laboratorio gráfico estaba abierto, primero deja la escena como estaba
    const { rig, camera } = G, cv = G.renderer.domElement;
    rig.position.copy(P.rp); rig.rotation.copy(P.rr); camera.position.copy(P.cp); camera.quaternion.copy(P.cq); camera.fov = P.fov; camera.updateProjectionMatrix(); rig.updateMatrixWorld(true);
    cv.style.filter = ''; cv.removeEventListener('mousedown', this._md); removeEventListener('mouseup', this._mu); removeEventListener('mousemove', this._mm); cv.removeEventListener('wheel', this._wh); cv.removeEventListener('touchstart', this._ts); cv.removeEventListener('touchmove', this._tm); cv.removeEventListener('touchend', this._te);
    const bar = document.getElementById('photoBar'); if (bar) bar.remove(); document.body.classList.remove('photomode');
    this.photo = null;
  }
  key(e, down) {                                     // en el modo foto ESC solo cierra la foto: la partida sigue en pausa
    const P = this.photo;
    if (P) { if (down) { if (e.code === 'Escape') { this.endPhoto(); e.preventDefault(); return; } if (e.code === 'Space') { this.savePhoto(); e.preventDefault(); return; } if (e.code === 'KeyF') { this.setFilter(P.f + 1); return; } P.keys.add(e.code); } else P.keys.delete(e.code); return; }
    if (down && e.code === 'F8') { e.preventDefault(); this.saveClip(); }
  }

  /* ════════ 86 · últimos 30 segundos ════════ */
  recorder(on) {
    const G = this.G; this.recs.forEach((r) => { try { r.stop(); } catch (e) { /* ya parada */ } clearInterval(r._iv); }); this.recs = [];
    if (!on || typeof MediaRecorder === 'undefined' || G.renderer.xr.isPresenting) return;
    let stream; try { stream = G.renderer.domElement.captureStream(30); } catch (e) { G.report('grabación', e); return; }
    try { const A = G.audio; if (A.ok) { if (!this.aDest) { this.aDest = A.ctx.createMediaStreamDestination(); A.master.connect(this.aDest); } this.aDest.stream.getAudioTracks().forEach((t) => stream.addTrack(t)); } } catch (e) { /* sin audio en la grabación */ }
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
    const mk = (delay) => {
      const R = { chunks: [], t0: 0, rec: null, stop() { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); } };
      const start = () => { try { R.chunks = []; R.rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : {}); R.rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) R.chunks.push(ev.data); }; R.rec.start(1000); R.t0 = performance.now(); } catch (e) { G.report('grabación', e); } };
      R.restart = () => { if (R.rec && R.rec.state !== 'inactive') { R.rec.onstop = () => start(); R.rec.stop(); } else start(); };
      setTimeout(() => { start(); R._iv = setInterval(() => { if (!R.saving) R.restart(); }, 60000); }, delay); return R;
    };
    this.mime = mime; this.recs = [mk(0), mk(30000)]; G.ui.toast('GRABACIÓN LISTA', 1.6, 'F8 guarda los últimos 30 segundos');
  }
  saveClip() {
    const G = this.G, live = this.recs.filter((r) => r.rec && r.rec.state === 'recording'); if (!live.length) { G.ui.toast('LA GRABACIÓN ESTÁ APAGADA', 1.6, 'Ajustes › Más opciones › Guardar los últimos 30 s'); return; }
    const now = performance.now(), R = live.reduce((a, b) => (now - a.t0 > now - b.t0 ? a : b));
    R.saving = true; R.rec.onstop = () => { const b = new Blob(R.chunks, { type: this.mime || 'video/webm' }); download(b, 'patio_urbano_clip_' + stamp() + (/mp4/.test(this.mime) ? '.mp4' : '.webm')); R.saving = false; R.restart(); };
    R.rec.stop(); G.ui.toast('CLIP GUARDADO', 1.4, Math.round(Math.min(60, (now - R.t0) / 1000)) + ' s');
  }

  /* ════════ 85 · tarjeta de resultado ════════ */
  async card(win, f) {
    const G = this.G, S = G.score, P = G.player.stats, W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    G.renderer.render(G.scene, G.camera); const src = G.renderer.domElement, sw = src.width, sh = src.height, k = Math.max(W / sw, 700 / sh);
    x.fillStyle = '#0a0d14'; x.fillRect(0, 0, W, H); x.drawImage(src, (W - sw * k) / 2, 0, sw * k, sh * k);
    const gr = x.createLinearGradient(0, 380, 0, 760); gr.addColorStop(0, 'rgba(10,13,20,0)'); gr.addColorStop(1, 'rgba(10,13,20,1)'); x.fillStyle = gr; x.fillRect(0, 380, W, 380); x.fillStyle = '#0a0d14'; x.fillRect(0, 760, W, H - 760);
    x.textAlign = 'center'; x.fillStyle = '#ff7a2f'; x.font = '900 64px system-ui, sans-serif'; x.fillText('PATIO URBANO VR', W / 2, 90); x.fillStyle = '#cfe6ff'; x.font = '600 34px system-ui, sans-serif'; x.fillText(ARENA.name + ' · ' + new Date().toLocaleDateString('es-MX'), W / 2, 140);
    x.fillStyle = win ? '#ffd34d' : '#ff5a5a'; x.font = '900 72px system-ui, sans-serif'; x.fillText(win ? '¡VICTORIA!' : 'FIN DE LA PARTIDA', W / 2, 700);
    x.fillStyle = '#fff'; x.font = '900 120px system-ui, sans-serif'; x.fillText(fmt(Math.round(S.value)), W / 2, 840); x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#9fb3c8'; x.fillText('PUNTOS · RANGO ' + f.rank + ' · ' + G.settings.initials, W / 2, 890);
    const cells = [['OLEADA', G.wave], ['BAJAS', S.kills], ['PRECISIÓN', f.acc + '%'], ['MEJOR COMBO', S.maxCombo], ['TIROS A LA CABEZA', P.headshots || 0], ['DAÑO HECHO', fmt(Math.round(G.stats.dealt || 0))]];
    cells.forEach(([l, v], i) => { const cx = 200 + (i % 3) * 340, cy = 1000 + Math.floor(i / 3) * 140; x.fillStyle = '#16202e'; x.fillRect(cx - 150, cy - 70, 300, 120); x.fillStyle = '#fff'; x.font = '800 52px system-ui, sans-serif'; x.fillText(String(v), cx, cy); x.fillStyle = '#7f93a8'; x.font = '600 24px system-ui, sans-serif'; x.fillText(l, cx, cy + 36); });
    x.fillStyle = '#556677'; x.font = '500 22px system-ui, sans-serif'; x.fillText('Graficación · ITP · ' + TEAM.map((t) => t[0].split(' ').pop()).join(', '), W / 2, H - 40);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png')); if (!blob) return; const file = new File([blob], 'patio_urbano_' + stamp() + '.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Patio Urbano VR', text: 'Hice ' + fmt(Math.round(S.value)) + ' puntos en Patio Urbano VR' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    download(blob, file.name); G.ui.toast('TARJETA GUARDADA', 1.4);
  }
}
