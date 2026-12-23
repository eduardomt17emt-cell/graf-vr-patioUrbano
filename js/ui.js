// ui.js — interfaz: HUD de PC (DOM), menús (pausa / mejoras / fin / ajustes / logros / puntuaciones) y mensajes.
// En VR delega en vrui.js (paneles 3D). Los menús son "definiciones" (título, líneas, tarjetas, botones…) que se dibujan
// igual en PC (HTML) y en VR (canvas), y se pueden apilar (submenús con VOLVER).
import * as THREE from 'three';
import { BEAST_BY } from './bestiary.js';
import { iconSVG } from './icons.js';
import { CFG } from './config.js';
import { clamp, cap } from './util.js';
import { words } from './voice.js';
import { fmt, drawRadar, drawBigMap } from './hudutil.js';
import { VRUI } from './vrui.js';
import { WEAPONS, WBY } from './arsenal.js';

const $ = (id) => document.getElementById(id);
const _a = new THREE.Vector3();
const str = (v) => (typeof v === 'function' ? v() : v);
export const PHASE_COLORS = [null, null, '#ff9a2a', '#ff3d4a'];          // fase 1 = color del jefe

export class UI {
  constructor(G) {
    this.G = G; this.menu = null; this.stack = []; this.t = 0; this.radarT = 0; this.boss = null; this.last = {};
    this.el = { hud: $('hud'), menu: $('menu'), title: $('mTitle'), lines: $('mLines'), cards: $('mCards'), items: $('mItems'), foot: $('mFoot'), toast: $('toast'), hint: $('hint'),
      vig: $('vig'), flash: $('flash'), hit: $('hitmark'), radar: $('radar'), bossBar: $('bossBar'), bbPhase: $('bbPhase'), bbSh: $('bbSh'), fps: $('fps'), ach: $('ach'), demo: $('demoTag') };
    this.segs = [...document.querySelectorAll('#bossBar .seg i')];
    this.dd = [...document.querySelectorAll('#dmgDir .dd')]; this.ddI = 0;
    this.rctx = this.el.radar.getContext('2d'); this.toastT = 0; this.hintT = 0;
    // 5.2: mapa grande de la arena (tecla G en PC; en el teléfono se toca el radar)
    { const d = document.createElement('div'); d.id = 'bigMap'; d.innerHTML = '<canvas width="560" height="560"></canvas><div class="bmcap"><b>MAPA DE LA ARENA</b><span></span></div>'; document.body.appendChild(d);
      this.bm = { el: d, c: d.querySelector('canvas').getContext('2d'), cap: d.querySelector('.bmcap span'), on: false, t: 0 };
      this.el.radar.addEventListener('pointerdown', (e) => { if (G.touch || G.isPhone) { e.preventDefault(); e.stopPropagation(); this.toggleMap(); } });
      d.addEventListener('pointerdown', (e) => { if (this.bm.on) { e.preventDefault(); e.stopPropagation(); this.toggleMap(false); } }); }
    this.achQ = []; this.achT = 0;
    this.vr = new VRUI(G, this);
  }

  /* ───── mensajes ───── */
  // 5.4: si llegan dos avisos casi juntos, el segundo espera su turno (antes tapaba al primero al instante)
  toast(text, secs = 1.4, sub = '') {
    if (!text) return; const now = performance.now(); this.tq = this.tq || [];
    if (this.tNow && now - this.tNow < 1000 && this.tLast !== text) { if (this.tq.length < 3 && !this.tq.some((q) => q[0] === text)) this.tq.push([text, secs, sub]); return; }
    this._toast(text, secs, sub);
  }
  _toast(text, secs, sub) {
    this.tNow = performance.now(); this.tLast = text; const t = this.el.toast; t.querySelector('b').textContent = text; t.querySelector('small').textContent = sub || '';
    t.style.setProperty('--tt', secs + 's'); t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    this.vr.toast(text, secs, sub);
  }
  toggleMap(on = !this.bm.on) {
    const G = this.G; if (on && (G.state !== 'playing' || G.renderer.xr.isPresenting)) on = false; if (on === this.bm.on) return;
    this.bm.on = on; this.bm.el.classList.toggle('on', on); this.bm.t = 0; G.audio.play('ui', { vol: 0.4, pitch: on ? 1.2 : 0.9 });
    const k = (G.settings.keys && G.settings.keys.map) || 'KeyG'; this.bm.cap.textContent = (G.touch || G.isPhone) ? 'toca para cerrar' : k.replace('Key', '') + ' para cerrar · arriba = norte';
  }
  hint(text, secs = 4) { const h = this.el.hint; h.textContent = text; h.classList.add('on'); this.hintT = secs; this.vr.hint(text, secs); }
  hitMarker(kill = false, crit = false, refl = false) { const h = this.el.hit; h.className = ''; void h.offsetWidth; h.className = 'on' + (kill ? ' kill' : crit ? ' crit' : refl ? ' refl' : ''); }   // 5.4: refl = la bala rebotó en un espejo
  // indicador de daño direccional: un arco rojo en el borde de la vista que señala de dónde vino el golpe (ámbar = aviso, p. ej. francotirador)
  damageFrom(from, warn = false, amount = 10) {
    const G = this.G; if (!from || from.x === undefined) return; G.camera.getWorldDirection(_a); let fx = _a.x, fz = _a.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    const dx = from.x - G.head.x, dz = from.z - G.head.z; if (Math.hypot(dx, dz) < 0.05) return;
    const ang = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz), k = clamp(0.45 + amount / 30, 0.45, 1);
    const d = this.dd[this.ddI = (this.ddI + 1) % this.dd.length]; d.style.transform = `rotate(${ang}rad)`; d.classList.toggle('warn', warn); d.style.setProperty('--k', k.toFixed(2));
    d.style.animation = 'none'; void d.offsetWidth; d.style.animation = 'dmgfade ' + (warn ? '.6s' : '1s') + ' ease-out forwards';
    this.vr.damageFrom(ang, warn ? 0.6 : k * 0.85, warn);
  }
  // destello suave de pantalla (cambio de fase, eventos). Nunca sacude la cámara.
  flash(css = '#ffffff', a = 0.3) { if (this.G.settings.calm) a *= 0.25; const f = this.el.flash; f.style.setProperty('--fc', css); f.style.setProperty('--fa', a); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); this.vr.flash(css, a); }
  achievement(a) { this.achQ.push(a); }
  // entrada de un jefe: tarjeta con su nombre (PC, con franjas de cine), cámara lenta breve y aviso por voz; en VR la cámara no se mueve
  bossIntro(boss) {
    const G = this.G, vr = G.renderer.xr.isPresenting, el = $('bossIntro');
    if (G.voice) G.voice.say('Jefe entrante. ' + cap(boss.title), { urgent: true });
    if (vr || !el) { const B = BEAST_BY[boss.kind] || BEAST_BY[(boss.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')]; if (vr) this.vr.bossCard('intro', 'JEFE · OLEADA ' + G.wave, boss.title, boss.subtitle || '', B && B.weak ? 'PUNTO DÉBIL · ' + B.weak.replace(/\.$/, '') : '', boss.accent || '#ff5a3c', 3); else this.toast(boss.title, 2.8, boss.subtitle); }
    else {
      el.querySelector('.bi-k').textContent = 'JEFE · OLEADA ' + G.wave; el.querySelector('.bi-n').textContent = boss.title; el.querySelector('.bi-s').textContent = boss.subtitle || '';
      { const B = BEAST_BY[boss.kind] || BEAST_BY[(boss.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')], w = el.querySelector('.bi-w'); if (w) w.textContent = B && B.weak ? 'PUNTO DÉBIL · ' + B.weak.replace(/\.$/, '') : ''; }   // 5.3
      el.style.setProperty('--acc', boss.accent || '#ff5a3c'); el.classList.remove('hidden', 'go'); void el.offsetWidth; el.classList.add('go');
      this.el.toast.classList.remove('show');                                     // que el aviso "OLEADA N" no se encime con la tarjeta
      clearTimeout(this.biT); this.biT = setTimeout(() => el.classList.add('hidden'), 3000);
    }
    if (G.state === 'playing' && !G.player.slow && !G.demoFast) { G.cine = 1.4; G.timeScale = 0.35; }
    G.input.pattern(-1, [[0.5, 120, 0], [0.9, 220, 200]]);
  }

  // 5.3: tarjeta de jefe DERROTADO (nombre tachado por una franja, tiempo de la pelea y vida que te quedó)
  bossOutro(boss, t) {
    const G = this.G, vr = G.renderer.xr.isPresenting, el = $('bossOutro'), hp = Math.max(0, Math.round(G.player.hp)), sub = (t ? 'en ' + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '') + ' · te quedó ' + hp + ' de vida';
    if (vr || !el) { if (vr) this.vr.bossCard('outro', 'JEFE · OLEADA ' + G.wave, boss.title || 'JEFE', '', sub, boss.accent || '#ff5a3c', 2.8); else this.toast((boss.title || 'JEFE') + ' DERROTADO', 2.6, sub); return; }
    el.querySelector('.bo-k').textContent = 'JEFE · OLEADA ' + G.wave; el.querySelector('.bo-n').textContent = boss.title || 'JEFE'; el.querySelector('.bo-s').textContent = sub;
    el.style.setProperty('--acc', boss.accent || '#ff5a3c'); el.classList.remove('hidden', 'go'); void el.offsetWidth; el.classList.add('go');
    clearTimeout(this.boT); this.boT = setTimeout(() => el.classList.add('hidden'), 3300);
  }

  /* ───── barra del jefe: segmentos por fase (66% y 33%), nombre y fase ───── */
  bossBar(show, boss) {
    if (show) {
      if (this.boss !== boss) {
        this.boss = boss; const el = this.el.bossBar; el.classList.toggle('fury', !!boss.fury); el.classList.toggle('nofury', !!boss.mini || boss.type !== 'boss'); el.style.setProperty('--ac', boss.accent || '#b06bff'); el.style.setProperty('--ac2', boss.accent2 || '#ff4fd0');
        $('bbName').textContent = boss.title || 'JEFE'; $('bbSub').textContent = boss.subtitle || ''; const n = (boss.pips() || []).length; this.el.bbSh.innerHTML = '<i></i>'.repeat(n);
        this.last.bph = -1;
      }
      this.el.bossBar.classList.remove('hidden');
    } else { this.boss = null; this.el.bossBar.classList.add('hidden'); }
    this.vr.bossBar(show, boss);
  }
  bossPhase(ph, boss) {
    const G = this.G; this.toast('FASE ' + ph, 1.8, boss.rageText || ''); this.flash(PHASE_COLORS[ph] || boss.accent || '#ffffff', 0.26); if (G.voice) G.voice.say(ph >= 3 ? 'Fase final' : 'Fase ' + words(ph), { urgent: true });
    const b = this.el.bossBar; b.classList.remove('pflash'); void b.offsetWidth; b.classList.add('pflash');
    G.input.pattern(-1, [[0.7, 90, 0], [0.9, 140, 160]]);
  }

  /* ───── menús (con pila de submenús) ───── */
  get menuOpen() { return !!this.menu; }
  showMenu(def) { this.stack.length = 0; this._open(def); }
  push(def) { if (this.menu) this.stack.push(this.menu); this._open(def); }
  pop() { const d = this.stack.pop(); if (d) this._open(d); return !!d; }
  canBack() { return this.stack.length > 0 || !!(this.menu && this.menu.back); }
  back() { if (this.stack.length) { this.G.audio.play('click'); this.pop(); return true; } if (this.menu && this.menu.back) { this.G.audio.play('click'); this.menu.back(); return true; } return false; }
  _open(def) {
    this.menu = def; this.G.input.capture = null; this.render(); this.el.menu.classList.remove('hidden'); this.G.input.unlock();
    const first = this.el.menu.querySelector('.mbtn.primary, .ucard, .mbtn, input'); if (first && !this.G.renderer.xr.isPresenting) first.focus({ preventScroll: true });
    this.vr.openMenu(def);
  }
  hideMenu() { this.G.input.capture = null; this.menu = null; this.stack.length = 0; this.el.menu.classList.add('hidden'); this.vr.closeMenu(); }
  refresh() { if (this.menu) { this.render(); this.vr.dirty = true; } }

  render() {
    const def = this.menu, E = this.el;
    E.title.textContent = str(def.title); E.lines.innerHTML = ''; E.cards.innerHTML = ''; E.items.innerHTML = ''; E.items.className = def.grid ? 'grid' : ''; E.cards.className = ((def.cards || []).length >= 5 ? 'five' : '') + (def.cardCols ? ' grid' + def.cardCols : '');
    if (def.view) E.lines.appendChild(def.view);                                    // visor 3D (bestiario)
    for (const ln of def.lines || []) { if (ln && ln.pc === false) continue; const p = document.createElement('p'); const o = typeof ln === 'string' ? { t: ln } : ln; p.textContent = str(o.t); if (o.cls) p.className = o.cls; if (o.color) p.style.color = o.color; E.lines.appendChild(p); }
    if (def.stats) { const d = document.createElement('div'); d.className = 'stats'; for (const [k, v] of def.stats) { const c = document.createElement('div'); c.append(k); const b = document.createElement('b'); b.textContent = v; c.appendChild(b); d.appendChild(c); } E.lines.appendChild(d); }
    if (def.badges) {                                                             // insignias de logros
      const d = document.createElement('div'); d.className = 'badges';
      for (const a of str(def.badges)) { const c = document.createElement('div'); c.className = 'bdg' + (a.got ? ' got' : ''); c.style.setProperty('--bc', a.c); c.innerHTML = `<i></i><b></b><span></span>`; c.querySelector('i').textContent = a.got ? a.g : '?'; c.querySelector('b').textContent = a.title; c.querySelector('span').textContent = a.desc; d.appendChild(c); }
      E.lines.appendChild(d);
    }
    if (def.rows) {                                                               // tabla (puntuaciones)
      const R = str(def.rows), tb = document.createElement('table'); tb.className = 'rows';
      const hr = document.createElement('tr'); for (const c of R.cols) { const th = document.createElement('th'); th.textContent = c.t; th.style.textAlign = c.a || 'left'; hr.appendChild(th); } tb.appendChild(hr);
      R.data.forEach((row, i) => { const tr = document.createElement('tr'); if (i === R.hl) tr.className = 'hl'; row.forEach((v, j) => { const td = document.createElement('td'); td.textContent = v; td.style.textAlign = R.cols[j].a || 'left'; tr.appendChild(td); }); tb.appendChild(tr); });
      if (!R.data.length) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = R.cols.length; td.className = 'empty'; td.textContent = R.empty || 'Sin registros todavía'; tr.appendChild(td); tb.appendChild(tr); }
      E.lines.appendChild(tb);
    }
    (def.cards || []).forEach((cd, i) => {
      const b = document.createElement('button'); b.className = 'ucard' + (cd.off ? ' off' : ''); if (cd.col) b.style.setProperty('--rc', cd.col);
      b.innerHTML = `<kbd>${i + 1}</kbd>${iconSVG(cd.tag)}<small></small><b></b><span></span>${cd.foot ? '<i></i>' : cd.lv > 1 ? `<i>NIVEL ${cd.lv} / ${cd.max}</i>` : cd.max > 1 && cd.max < 90 ? `<i>hasta nivel ${cd.max}</i>` : ''}`;
      b.querySelector('small').textContent = (cd.rname ? cd.rname + ' · ' : '') + (cd.tag || 'MEJORA'); b.querySelector('b').textContent = cd.title; b.querySelector('span').textContent = cd.desc; if (cd.foot) b.querySelector('i').textContent = cd.foot;
      b.onclick = () => { this.G.audio.play('click'); cd.onClick(); }; E.cards.appendChild(b);
    });
    for (const it of def.items || []) {
      if (it.vrOnly) continue;                                                  // (solo en VR: en PC y teléfono se escribe en el campo de texto)
      if (it.dec) {
        const w = document.createElement('div'); w.className = 'mstep'; const lb = document.createElement('span'); lb.className = 'lbl'; lb.textContent = str(it.label);
        const m = document.createElement('button'), p = document.createElement('button'); m.className = p.className = 'mbtn'; m.textContent = '−'; p.textContent = '+';
        m.onclick = () => { this.G.audio.play('click'); it.dec(); this.refresh(); }; p.onclick = () => { this.G.audio.play('click'); it.inc(); this.refresh(); }; w.append(m, lb, p); E.items.appendChild(w);
      } else if (it.input) {                                                      // campo de texto (solo PC)
        const w = document.createElement('label'); w.className = 'minput'; w.textContent = str(it.label) + ' '; const inp = document.createElement('input'); inp.maxLength = it.max || 3; inp.value = str(it.value); inp.spellcheck = false;
        inp.oninput = () => { inp.value = it.filter ? it.filter(inp.value) : inp.value; it.onInput(inp.value); }; inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); }; w.appendChild(inp); E.items.appendChild(w);
      } else {
        const b = document.createElement('button'); b.className = 'mbtn' + (it.primary ? ' primary' : '') + (it.dim ? ' dim' : ''); b.textContent = str(it.label); if (it.sub) { const sm = document.createElement('small'); sm.textContent = str(it.sub); b.appendChild(sm); b.classList.add('sub'); }   // 5.4: segunda línea (descripción corta)
        b.onclick = () => { this.G.audio.play('click'); it.onClick(); this.refresh(); }; E.items.appendChild(b);
      }
    }
    E.foot.textContent = str(def.foot) || '';
  }

  // Mando de consola en PC: la cruceta o la palanca mueven el foco entre los botones (menús y portada), A elige y B regresa
  padNav(s) {
    const G = this.G, cover = $('cover'), root = this.menu ? this.el.menu : cover && !cover.classList.contains('gone') ? cover : null; if (!root) return;
    if (s.navBack) { if (this.menu) { if (this.canBack()) this.back(); else if (G.state === 'paused') G.resume(); } return; }
    const els = [...root.querySelectorAll('button, input')].filter((e) => !e.disabled && e.offsetParent !== null), cur = els.includes(document.activeElement) ? document.activeElement : null;
    if (!els.length) return;
    if (s.navOk) { if (cur && cur.tagName === 'BUTTON') cur.click(); else if (!cur) (root.querySelector('.mbtn.primary, .ucard, .btn.primary:not([disabled])') || els[0]).focus(); return; }
    if (!s.nav) return; if (!cur) { (root.querySelector('.mbtn.primary, .ucard, .btn.primary:not([disabled])') || els[0]).focus(); return; }
    const [nx, ny] = s.nav, r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2; let best = null, bd = 1e9;
    for (const e of els) {                                                        // el más cercano en esa dirección (penaliza desviarse a los lados)
      if (e === cur) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, along = nx ? x * nx : y * ny, across = nx ? Math.abs(y) : Math.abs(x);
      if (along <= 2) continue; const d = along + across * 2.2; if (d < bd) { bd = d; best = e; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); G.audio.play('click', { vol: 0.35 }); }
  }

  // Atajos de teclado dentro de los menús (PC)
  handleInput(s) {
    const def = this.menu; if (!def) return;
    if (s.pick >= 0 && def.cards && def.cards[s.pick]) { this.G.audio.play('click'); def.cards[s.pick].onClick(); return; }
    if (this.G.input.pressed('Enter') && def.primary && !(document.activeElement && /BUTTON|INPUT/.test(document.activeElement.tagName))) { this.G.audio.play('click'); def.primary(); }
  }

  /* ───── por cuadro ───── */
  update(dt, rdt, s) {
    const G = this.G, E = this.el, L = this.last, vr = G.renderer.xr.isPresenting; this.t += rdt;
    if (this.hintT > 0 && (this.hintT -= rdt) <= 0) E.hint.classList.remove('on');
    if (this.tq && this.tq.length && performance.now() - this.tNow >= 1000) { const q = this.tq.shift(); this._toast(q[0], q[1], q[2]); }   // cola de avisos
    // logros: uno a la vez
    if (this.achT > 0) { if ((this.achT -= rdt) <= 0) E.ach.classList.remove('on'); }
    else if (this.achQ.length) { const a = this.achQ.shift(); this.achT = 3.4; E.ach.style.setProperty('--bc', a.c); E.ach.querySelector('.badge').textContent = a.g; E.ach.querySelector('strong').textContent = a.title; E.ach.querySelector('span').textContent = a.desc; E.ach.classList.remove('on'); void E.ach.offsetWidth; E.ach.classList.add('on'); this.vr.achievement(a); }
    const showHud = (!vr || G.arPhone) && G.state !== 'menu'; E.hud.classList.toggle('hidden', !showHud);
    const nh = !!(G.mods && G.mods.has('nohud')) && G.state !== 'menu'; if (nh !== this._nh) { this._nh = nh; document.body.classList.toggle('nohud', nh); }   // modificador SIN HUD
    const pad = G.input.lastDevice === 'pad'; if (L.pad !== pad) { L.pad = pad; document.body.classList.toggle('pad', pad); }
    if (showHud) {
      const P = G.player, S = G.score, set = (k, el, v, f) => { if (L[k] !== v) { L[k] = v; f(el, v); } };
      const tut = G.tutorial && G.tutorial.on;                                      // durante el tutorial no hay oleada: se muestra el paso
      set('wave', $('hWave'), tut ? '–' : G.wave, (e, v) => (e.textContent = v));
      const left = tut ? 'TUTORIAL · ' + clamp(G.tutorial.i + 1, 1, G.tutorial.STEPS.length) + '/' + G.tutorial.STEPS.length : G.waves.phase === 'intro' ? 'PREPÁRATE' : G.waves.phase === 'fight' ? G.waves.remaining() + ' enemigos' + ((n) => (n ? ' · ' + n + ' élite' + (n > 1 ? 's' : '') : ''))(G.enemies.list.filter((e) => e.elite && !e.dead).length) : G.waves.phase === 'clear' ? 'ZONA LIMPIA' : '';
      set('left', $('hLeft'), left, (e, v) => (e.textContent = v));
      set('score', $('hScore'), Math.round(S.value), (e, v) => (e.textContent = fmt(v)));
      set('mult', $('hMult'), S.mult + '|' + (S.combo > 0), (e) => { e.textContent = '×' + S.mult; e.style.opacity = S.combo > 0 ? 1 : 0.35; });
      $('hCombo').style.width = (S.comboFrac * 100).toFixed(1) + '%';
      set('best', $('hBest'), S.best, (e, v) => (e.textContent = v ? 'RÉCORD ' + fmt(v) : ''));
      $('hHp').style.width = (clamp(P.hp / P.hpMax, 0, 1) * 100).toFixed(1) + '%'; $('hSh').style.width = (clamp(P.shield / P.shieldMax, 0, 1) * 100).toFixed(1) + '%';
      set('hp', $('hHpTxt'), Math.ceil(P.hp) + '|' + Math.ceil(P.shield), (e) => { e.textContent = Math.ceil(P.hp) + (P.shield > 0 ? ' +' + Math.ceil(P.shield) : ''); e.parentElement.classList.toggle('low', P.hp < 30); });
      $('hEn').style.width = P.energy.toFixed(0) + '%'; $('hEn').style.opacity = P.slow ? 1 : 0.75;
      $('hPulse').style.width = (P.pulse || 0).toFixed(0) + '%'; set('pr', $('hPulseBox'), P.pulse >= 100, (e, v) => e.classList.toggle('ready', v));
      const Wp = G.weapons;
      for (const [id, w] of [['hHeatL', 0], ['hHeatR', 1]]) { const g = Wp.w[w], el = $(id); el.style.width = clamp(g.heat, 0, 100) + '%'; el.style.backgroundSize = (10000 / Math.max(10, g.heat)) + '% 100%'; el.style.filter = g.lock > 0 ? 'hue-rotate(0deg) brightness(1.4)' : 'none'; }
      for (const [id, w, sd] of [['hGunL', 0, 'IZQ.'], ['hGunR', 1, 'DER.']]) { const g = Wp.w[w], W = WBY[g.wid], a = W.ammoMax ? ' · ' + Wp.ammo[g.wid] : ''; set('gun' + w, $(id), W.short + ' ' + sd + a + (g.lock > 0 ? ' · ¡CALOR!' : ''), (e, v) => (e.textContent = v)); }
      set('scrap', $('hScrap'), G.scrap, (e, v) => (e.textContent = fmt(v)));
      const wk = WEAPONS.map((W) => (Wp.unlocked.has(W.id) ? 1 : 0) + ':' + (Wp.ammo[W.id] | 0)).join() + Wp.w[1].wid;
      set('wbar', $('wbar'), wk, (e) => { e.innerHTML = ''; WEAPONS.forEach((W, k) => { const d = document.createElement('div'), un = Wp.unlocked.has(W.id); d.className = (Wp.w[1].wid === W.id ? 'on' : '') + (un ? '' : ' lock'); if (W.color) d.style.setProperty('--wc', 'rgb(' + W.color.map((v) => Math.round(v * 255)).join(',') + ')'); d.innerHTML = '<kbd></kbd><span></span><small></small>'; d.children[0].textContent = k + 1; d.children[1].textContent = W.short; d.children[1].dataset.tag = W.tag || W.short.slice(0, 3); d.children[2].textContent = !un ? 'oleada ' + W.unlock : W.ammoMax ? Wp.ammo[W.id] + ' / ' + W.ammoMax : '∞'; e.appendChild(d); }); });
      const ev = G.events.cur, et = ev === 'blitz' ? 'RELÁMPAGO · ' + Math.ceil(G.events.blitzT) + ' s' : ev ? G.events.name() : G.endless && G.wave > 20 ? 'INFINITO · PUNTOS ×' + G.scoreMultE.toFixed(1) : '';
      set('ev', $('evTag'), et, (e, v) => { e.textContent = v; e.classList.toggle('hidden', !v); });
      const bt = [P.overT > 0 ? 'SOBRECARGA ' + Math.ceil(P.overT) + ' s' : '', P.counterT > 0 ? 'CONTRAATAQUE' : '', P.adrOn ? 'ADRENALINA' : ''].filter(Boolean).join(' · ');   // 5.4: efectos activos
      set('buff', $('buffTag'), bt, (e, v) => { e.textContent = v; e.classList.toggle('hidden', !v); });
      set('pull', $('pullFx'), G.time - (G._pullT || -9) < 0.2 && G.time >= (G._pullT || 0) && G.state === 'playing' && !G.settings.calm, (e, v) => e.classList.toggle('on', v));
      const I = G.input; set('kDash', $('kDash'), I.label('dash'), (e, v) => (e.textContent = v)); set('kSlow', $('kSlow'), I.label('slowmo'), (e, v) => (e.textContent = v)); set('kPulse', $('kPulse'), I.padActive ? 'R3' : I.label('pulse'), (e, v) => (e.textContent = v));
      $('hDash').style.width = (100 - clamp(P.dashCd / (CFG.DASH_CD * P.dashCdMult), 0, 1) * 100).toFixed(0) + '%';
      E.vig.style.opacity = clamp(G.fx.hurt * 0.95 + (P.hp < 30 && P.alive ? 0.22 + 0.12 * Math.sin(this.t * 6) : 0), 0, 1);
      if (this.boss) {
        const b = this.boss, f = clamp(b.hp / b.maxHp, 0, 1), ph = (b.mini ? b.mphase : b.phase) || 1; this.segs.forEach((s, i) => { s.style.width = (clamp((f - i / 3) * 3, 0, 1) * 100).toFixed(1) + '%'; });
        if (L.bph !== ph) { L.bph = ph; E.bbPhase.textContent = b.phaseLabel || 'FASE ' + ph; E.bossBar.style.setProperty('--pc', PHASE_COLORS[ph] || b.accent || '#b06bff'); E.bossBar.dataset.ph = ph; }
        const pp = b.pips() || []; [...E.bbSh.children].forEach((c, i) => c.classList.toggle('off', !pp[i]));
      }
      if ((this.radarT -= rdt) <= 0) { this.radarT = 0.08; const c = this.rctx; c.clearRect(0, 0, 176, 176); drawRadar(c, 88, 88, 82, G, this.t); }
      if (this.bm.on) { if (G.state !== 'playing' || G.renderer.xr.isPresenting) this.toggleMap(false); else if ((this.bm.t -= rdt) <= 0) { this.bm.t = 0.06; drawBigMap(this.bm.c, 560, G, this.t); } }
      $('crosshair').style.display = G.state === 'playing' ? 'block' : 'none';
      set('demo', E.demo, !!G.demo, (e, v) => e.classList.toggle('hidden', !v));
    }
    set2(E.fps, G.settings.fps && G.fpsText && !vr, G.fpsText);
    this.vr.update(rdt, s);
  }
}
function set2(el, show, text) { el.classList.toggle('hidden', !show); if (show && el.textContent !== text) el.textContent = text; }
