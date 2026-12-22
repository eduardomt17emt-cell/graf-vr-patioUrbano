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
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), far: 0 }; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.classList.add('on'); ki.style.transform = 'translate(-50%,-50%)';
    }, opt);
    L.addEventListener('pointermove', (e) => {
      const st = this.stick; if (!st || st.id !== e.pointerId) return; e.preventDefault();
      const R = this.radius(), dx = e.clientX - st.x, dy = e.clientY - st.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
      st.far = Math.max(st.far, Math.hypot(e.clientX - st.sx, e.clientY - st.sy));
      if (d > R * 1.9) { st.x += dx * (1 - (R * 1.9) / d); st.y += dy * (1 - (R * 1.9) / d); knob.style.left = st.x + 'px'; knob.style.top = st.y + 'px'; }   // la base sigue al pulgar si se aleja mucho
      const n = Math.min(1, d / R); this.move.x = (dx / (d || 1)) * n; this.move.z = (dy / (d || 1)) * n; this.move.sprint = d > R * 1.25;
      ki.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`; knob.classList.toggle('run', this.move.sprint);
    }, opt);
    const endStick = (e) => { const st = this.stick; if (!st || st.id !== e.pointerId) return; this.stick = null;
      // 5.2: un toque corto sobre el radar (sin mover el pulgar) abre el mapa grande de la arena
      if (st.far < 12 && performance.now() - st.t0 < 350 && this.G.ui && this.G.ui.toggleMap) { const rb = document.getElementById('radar'), r = rb && rb.getBoundingClientRect(); if (r && st.sx >= r.left && st.sx <= r.right && st.sy >= r.top && st.sy <= r.bottom) this.G.ui.toggleMap(); } this.move.x = this.move.z = 0; this.move.sprint = false; knob.classList.remove('on', 'run'); };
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
    addEventListener('resize', () => this.layout()); this.layout(); this.applyLayout();
  }

  /* ════════ 108 · acomodo de botones: cada botón se puede mover y cambiar de tamaño (se guarda en los ajustes) ════════ */
  saved() { const S = this.G.settings; if (!S.touchLayout || typeof S.touchLayout !== 'object') S.touchLayout = {}; return S.touchLayout; }
  applyLayout() {
    if (!this.root) return; const L = this.saved(), all = L._all || 1, op = L._op || 1;
    for (const b of this.root.querySelectorAll('.tbtn')) { const o = L[b.dataset.a] || {}; b.style.setProperty('--dx', (o.dx || 0) + 'px'); b.style.setProperty('--dy', (o.dy || 0) + 'px'); b.style.setProperty('--s', String((o.s || 1) * all)); }
    this.root.style.setProperty('--top', String(op));
  }
  startEdit(done) {
    this.build(); if (this.editing) return; this.editing = true; this.editDone = done; this.sel = null; this.reset();
    this.backup = JSON.stringify(this.saved());
    document.body.classList.add('tedit'); this.root.classList.add('show', 'edit'); this.shown = true;
    const bar = this.ebar = document.createElement('div'); bar.id = 'tEditBar';
    bar.innerHTML = '<b id="teName">Toca un botón para elegirlo y arrástralo</b>'
      + '<button data-e="minus">TAMAÑO −</button><button data-e="plus">TAMAÑO +</button><button data-e="op">TRANSPARENCIA</button>'
      + '<button data-e="reset">RESTABLECER</button><button data-e="cancel">CANCELAR</button><button data-e="ok" class="ok">LISTO</button>';
    document.body.appendChild(bar);
    bar.addEventListener('pointerdown', (e) => { const k = e.target.closest('button') && e.target.closest('button').dataset.e; if (!k) return; e.preventDefault(); e.stopPropagation(); this.editCmd(k); });
    const L = this.saved();
    this.onEdDown = (e) => {
      const b = e.target.closest && e.target.closest('#touch .tbtn'); if (!b || !this.editing) return; e.preventDefault(); e.stopImmediatePropagation();
      const a = b.dataset.a, o = L[a] || (L[a] = { dx: 0, dy: 0, s: 1 }); this.select(b);
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: o.dx || 0, dy: o.dy || 0, o, b }; try { b.setPointerCapture(e.pointerId); } catch (er) { /* */ }
    };
    this.onEdMove = (e) => {
      const d = this.drag; if (!d || d.id !== e.pointerId) return; e.preventDefault(); e.stopImmediatePropagation();
      const r = d.b.getBoundingClientRect(), nx = d.dx + e.clientX - d.x, ny = d.dy + e.clientY - d.y;
      // no deja que el botón se salga de la pantalla
      const cx = r.left - ((d.o.dx || 0) - nx), cy = r.top - ((d.o.dy || 0) - ny);
      if (cx > 0 && cx + r.width < innerWidth) d.o.dx = Math.round(nx); if (cy > 40 && cy + r.height < innerHeight) d.o.dy = Math.round(ny);
      this.applyLayout();
    };
    this.onEdUp = (e) => { if (this.drag && this.drag.id === e.pointerId) this.drag = null; };
    this.root.addEventListener('pointerdown', this.onEdDown, { capture: true, passive: false });
    this.root.addEventListener('pointermove', this.onEdMove, { capture: true, passive: false });
    for (const ev of ['pointerup', 'pointercancel']) this.root.addEventListener(ev, this.onEdUp, { capture: true });
  }
  select(b) { for (const x of this.root.querySelectorAll('.tbtn.sel')) x.classList.remove('sel'); this.sel = b; if (b) b.classList.add('sel'); const n = document.getElementById('teName'); if (n) n.textContent = b ? b.textContent.replace(/\s+/g, ' ').trim() || 'PAUSA' : 'Toca un botón para elegirlo y arrástralo'; }
  editCmd(k) {
    const L = this.saved(), G = this.G;
    if (k === 'minus' || k === 'plus') {
      const f = k === 'plus' ? 1.12 : 1 / 1.12;
      if (this.sel) { const o = L[this.sel.dataset.a] || (L[this.sel.dataset.a] = { dx: 0, dy: 0, s: 1 }); o.s = Math.max(0.6, Math.min(1.8, Math.round((o.s || 1) * f * 100) / 100)); }
      else L._all = Math.max(0.7, Math.min(1.5, Math.round((L._all || 1) * f * 100) / 100));          // sin botón elegido: cambia todos
      G.audio.play('ui');
    } else if (k === 'op') { const o = [1, 0.75, 0.5], i = o.indexOf(L._op || 1); L._op = o[(i + 1) % o.length]; G.ui.toast('TRANSPARENCIA ' + Math.round((1 - L._op) * 100) + '%', 1); }
    else if (k === 'reset') { for (const key of Object.keys(L)) delete L[key]; this.select(null); G.ui.toast('BOTONES COMO AL PRINCIPIO', 1.2); }
    else if (k === 'cancel') { const old = JSON.parse(this.backup || '{}'); for (const key of Object.keys(L)) delete L[key]; Object.assign(L, old); this.endEdit(); return; }
    else if (k === 'ok') { G.saveSettings && G.saveSettings(); G.audio.play('equip'); this.endEdit(); return; }
    this.applyLayout();
  }
  endEdit() {
    if (!this.editing) return; this.editing = false; this.drag = null; this.select(null);
    this.root.removeEventListener('pointerdown', this.onEdDown, { capture: true }); this.root.removeEventListener('pointermove', this.onEdMove, { capture: true });
    for (const ev of ['pointerup', 'pointercancel']) this.root.removeEventListener(ev, this.onEdUp, { capture: true });
    if (this.ebar) { this.ebar.remove(); this.ebar = null; } document.body.classList.remove('tedit'); this.root.classList.remove('edit'); this.shown = null;
    this.applyLayout(); const d = this.editDone; this.editDone = null; if (d) d();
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
    if (!this.root || this.editing) return; if (!this.on) return; const show = this.G.state === 'playing' && !(this.G.ui && this.G.ui.menuOpen);
    if (show !== this.shown) { this.shown = show; this.root.classList.toggle('show', show); if (!show) this.reset(); else this.layout(); }
    if (show && (this._lt = (this._lt || 0) + 1) % 60 === 0) this.layout();          // la barra crece al desbloquear armas
  }
}
