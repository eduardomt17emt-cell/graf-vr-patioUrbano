// touch.js — MODO TELÉFONO: controles táctiles en pantalla.
//  · Mitad izquierda: palanca virtual (aparece donde pones el pulgar) para caminar; empújala a fondo para correr.
//  · Mitad derecha: arrastra para apuntar. El botón de DISPARO también apunta mientras lo arrastras.
//  · Botones: agarrar/lanzar, esquivar, tiempo bala, pulso, ventilar, cambiar arma y pausa. La barra de armas de abajo se toca para elegir.
// Usa Pointer Events (también funciona con el ratón, útil para probar en la computadora).

const BTNS = [
  ['fire', 'DISPARAR', 'tb-fire'], ['grab', 'AGARRAR', 'tb-grab'], ['dash', 'ESQUIVAR', 'tb-dash'], ['slowmo', 'TIEMPO<br>BALA', 'tb-slow'],
  ['pulse', 'PULSO', 'tb-pulse'], ['vent', 'VENTILAR', 'tb-vent'], ['next', 'ARMA ⟳', 'tb-next'],
  ['nade', 'GRANADA', 'tb-nade'], ['scope', 'MIRA', 'tb-scope'],
];

export class Touch {
  constructor(G) {
    this.G = G; this.on = false; this.built = false;
    this.move = { x: 0, z: 0, sprint: false };
    this.look = { dx: 0, dy: 0 };
    this.hold = { fire: false, grab: false };
    this.edge = {};                       // botones de un toque (se leen una vez)
    this.stick = null; this.lookId = null; this.fireId = null; this.last = {};
  }

  build() {
    if (this.built) return; this.built = true;
    const root = this.root = document.createElement('div'); root.id = 'touch'; root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '<div id="tLeft" class="tzone"></div><div id="tRight" class="tzone"></div>'
      + '<div id="tStick"><i></i></div>'
      + BTNS.map(([a, t, c]) => `<button type="button" class="tbtn ${c}" data-a="${a}"><span>${t}</span></button>`).join('')
      + '<button type="button" class="tbtn tb-pause" data-a="pause" aria-label="Pausa"><span>❚❚</span></button>';
    document.body.appendChild(root);
    const rot = this.rot = document.createElement('div'); rot.id = 'tRotate'; rot.innerHTML = '<b>⟳</b><span>Gira el teléfono (horizontal) para jugar</span>'; document.body.appendChild(rot);
    const opt = { passive: false };
    // palanca (mitad izquierda)
    const L = root.querySelector('#tLeft'), knob = root.querySelector('#tStick'), ki = knob.firstChild;
    L.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (this.stick) return; try { L.setPointerCapture(e.pointerId); } catch (er) { /* */ }
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.classList.add('on'); ki.style.transform = 'translate(-50%,-50%)';
    }, opt);
    L.addEventListener('pointermove', (e) => {
      const st = this.stick; if (!st || st.id !== e.pointerId) return; e.preventDefault();
      const R = this.radius(), dx = e.clientX - st.x, dy = e.clientY - st.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
      if (d > R * 1.9) { st.x += dx * (1 - (R * 1.9) / d); st.y += dy * (1 - (R * 1.9) / d); knob.style.left = st.x + 'px'; knob.style.top = st.y + 'px'; }   // la base sigue al pulgar si se aleja mucho
      const n = Math.min(1, d / R); this.move.x = (dx / (d || 1)) * n; this.move.z = (dy / (d || 1)) * n; this.move.sprint = d > R * 1.25;
      ki.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`; knob.classList.toggle('run', this.move.sprint);
    }, opt);
    const endStick = (e) => { const st = this.stick; if (!st || st.id !== e.pointerId) return; this.stick = null; this.move.x = this.move.z = 0; this.move.sprint = false; knob.classList.remove('on', 'run'); };
    L.addEventListener('pointerup', endStick); L.addEventListener('pointercancel', endStick); L.addEventListener('lostpointercapture', endStick);
    // apuntar (mitad derecha y botón de disparo)
    const lookStart = (el, e, fire) => {
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* */ }
      this.last[e.pointerId] = [e.clientX, e.clientY]; if (fire) { this.fireId = e.pointerId; this.hold.fire = true; el.classList.add('down'); } else if (this.lookId === null) this.lookId = e.pointerId;
    };
    const lookMove = (e) => { const p = this.last[e.pointerId]; if (!p || (e.pointerId !== this.lookId && e.pointerId !== this.fireId)) return; e.preventDefault(); this.look.dx += e.clientX - p[0]; this.look.dy += e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; };
    const lookEnd = (el) => (e) => { delete this.last[e.pointerId]; if (e.pointerId === this.lookId) this.lookId = null; if (e.pointerId === this.fireId) { this.fireId = null; this.hold.fire = false; el.classList.remove('down'); } };
    const Rz = root.querySelector('#tRight');
    Rz.addEventListener('pointerdown', (e) => lookStart(Rz, e, false), opt); Rz.addEventListener('pointermove', lookMove, opt);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) Rz.addEventListener(ev, lookEnd(Rz));
    // botones
    for (const b of root.querySelectorAll('.tbtn')) {
      const a = b.dataset.a;
      if (a === 'fire') { b.addEventListener('pointerdown', (e) => lookStart(b, e, true), opt); b.addEventListener('pointermove', lookMove, opt); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, lookEnd(b)); continue; }
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* */ } b.classList.add('down');
        if (a === 'grab') this.hold.grab = true; else this.edge[a] = true;
        this.G.input.haptic(-1, 0.2, 12);
      }, opt);
      const up = () => { b.classList.remove('down'); if (a === 'grab') this.hold.grab = false; };
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
    }
    // barra de armas: tocar un arma la elige (si ya está desbloqueada)
    const wb = document.getElementById('wbar');
    if (wb) wb.addEventListener('pointerdown', (e) => {
      if (!this.on) return; const d = e.target.closest && e.target.closest('#wbar > div'); if (!d) return; e.preventDefault();
      const i = [...wb.children].indexOf(d); if (i >= 0) this.edge.weapon = i;
    }, opt);
    // evita el zoom con doble toque y el menú del navegador al mantener presionado
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('resize', () => this.layout()); this.layout();
  }
  radius() { return Math.max(42, Math.min(70, Math.min(innerWidth, innerHeight) * 0.13)); }
  layout() {
    if (!this.built) return; this.portrait = innerHeight > innerWidth * 1.05; document.body.classList.toggle('tportrait', this.on && this.portrait);
    const wb = document.getElementById('wbar'); if (wb && this.root) { const h = wb.offsetHeight; this.root.style.setProperty('--wbh', (h ? h + 10 : 46) + 'px'); }   // las zonas de apuntar terminan arriba de la barra de armas
  }

  enable(on) {
    this.on = !!on; if (on) this.build();
    document.body.classList.toggle('touchmode', this.on); this.layout(); this.reset();
  }
  reset() { this.move.x = this.move.z = 0; this.move.sprint = false; this.look.dx = this.look.dy = 0; this.hold.fire = this.hold.grab = false; this.edge = {}; this.stick = null; this.lookId = this.fireId = null; this.last = {}; if (this.root) { this.root.querySelectorAll('.down').forEach((b) => b.classList.remove('down')); const k = this.root.querySelector('#tStick'); k.classList.remove('on', 'run'); } }

  // se llama desde Input._pollDesktop en cada cuadro
  apply(s) {
    if (!this.on) return; const G = this.G, E = this.edge; this.edge = {};
    if (this.move.x || this.move.z) { s.move.x = Math.max(-1, Math.min(1, s.move.x + this.move.x)); s.move.z = Math.max(-1, Math.min(1, s.move.z + this.move.z)); }
    if (this.move.sprint) s.sprint = true;
    if (this.hold.fire) s.fire[1] = true; if (this.hold.grab) s.grab[1] = true;
    if (E.dash) s.dash = true; if (E.vent) s.vent = true; if (E.slowmo) s.slowmo = true; if (E.pulse) s.pulse = true; if (E.pause) s.pause = true; if (E.nade) s.nade = true; if (E.scope) s.scope = true;
    if (E.next) s.cycle[1] = 1; if (E.weapon !== undefined) { s.weapon = E.weapon; if (G.state === 'playing') s.pick = -1; }
    // apuntar: un arrastre de todo el ancho de la pantalla gira ~150° (se ajusta en Ajustes › Controles)
    const S = G.settings, rad = (2.6 / Math.max(320, innerWidth)) * (S.touchSens || 1);           // radianes por píxel arrastrado
    s.lookDX = (s.lookDX || 0) + this.look.dx * rad / (S.sens || 0.004); s.lookDY = (s.lookDY || 0) + this.look.dy * rad * 0.8 / (S.sensY || S.sens || 0.004);
    this.look.dx = this.look.dy = 0;
    if (this.hold.fire && S.aimAssist !== false) this.assist(s);
  }
  // ayuda de puntería (solo en el teléfono y solo mientras disparas): si un enemigo está casi en la mira, la mira se le acerca un poco
  assist(s) {
    const G = this.G, P = G.player, H = G.head, list = G.enemies && G.enemies.list; if (!list || !list.length || !P) return;
    const c = this._c || (this._c = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
    let best = null, bd = 0.16;                                                        // cono de ~9°
    for (const e of list) {
      if (e.dead || e.hidden || !e.group || !e.group.visible) continue; e.center(c);
      const dx = c.x - H.x, dy = c.y - H.y, dz = c.z - H.z, hz = Math.hypot(dx, dz); if (hz < 0.5 || hz > 45) continue;
      let dyaw = Math.atan2(-dx, -dz) - P.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); const dp = Math.atan2(dy, hz) - P.pitch, d = Math.hypot(dyaw, dp);
      if (d < bd) { bd = d; best = [dyaw, dp]; }
    }
    if (!best) return; const S = G.settings, k = 0.07;                                  // 7% de la diferencia por cuadro (suave)
    s.lookDX -= (best[0] * k) / (S.sens || 0.004); s.lookDY -= (best[1] * k) / ((S.sensY || S.sens || 0.004) * (S.invertY ? -1 : 1));
  }
  // los controles solo se ven durante la partida (en los menús se usan los botones normales)
  update() {
    if (!this.on || !this.root) return; const show = this.G.state === 'playing' && !(this.G.ui && this.G.ui.menuOpen);
    if (show !== this.shown) { this.shown = show; this.root.classList.toggle('show', show); if (!show) this.reset(); else this.layout(); }
    if (show && (this._lt = (this._lt || 0) + 1) % 60 === 0) this.layout();          // la barra crece al desbloquear armas
  }
}
