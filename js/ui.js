// ui.js — interfaz: HUD de PC (DOM), menús (pausa / mejoras / fin) y mensajes. En VR delega en vrui.js (paneles 3D).
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp } from './util.js';
import { fmt, drawRadar } from './hudutil.js';
import { VRUI } from './vrui.js';

const $ = (id) => document.getElementById(id);
const _a = new THREE.Vector3();

export class UI {
  constructor(G) {
    this.G = G; this.menu = null; this.t = 0; this.radarT = 0; this.boss = null; this.last = {};
    this.el = { hud: $('hud'), menu: $('menu'), title: $('mTitle'), lines: $('mLines'), cards: $('mCards'), items: $('mItems'), foot: $('mFoot'), toast: $('toast'), hint: $('hint'),
      vig: $('vig'), dmg: $('dmgDir'), hit: $('hitmark'), radar: $('radar'), bossBar: $('bossBar'), bbHp: $('bbHp'), bbSh: $('bbSh') };
    this.rctx = this.el.radar.getContext('2d'); this.toastT = 0; this.hintT = 0; this.dmgT = 0;
    this.vr = new VRUI(G, this);
  }

  /* ───── mensajes ───── */
  toast(text, secs = 1.4, sub = '') {
    if (!text) return; const t = this.el.toast; t.querySelector('b').textContent = text; t.querySelector('small').textContent = sub || '';
    t.style.setProperty('--tt', secs + 's'); t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    this.vr.toast(text, secs, sub);
  }
  hint(text, secs = 4) { const h = this.el.hint; h.textContent = text; h.classList.add('on'); this.hintT = secs; this.vr.hint(text, secs); }
  hitMarker(kill = false, crit = false) { const h = this.el.hit; h.className = ''; void h.offsetWidth; h.className = 'on' + (kill ? ' kill' : crit ? ' crit' : ''); }
  damageFrom(from) {
    const G = this.G; if (!from || !from.x) return; G.camera.getWorldDirection(_a); let fx = _a.x, fz = _a.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    const dx = from.x - G.head.x, dz = from.z - G.head.z, x = dx * -fz + dz * fx, y = dx * fx + dz * fz, d = this.el.dmg;
    d.style.transform = `rotate(${Math.atan2(x, y)}rad)`; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = 'dmgfade .9s ease-out forwards';
  }
  bossBar(show, boss) {
    if (show) {
      if (this.boss !== boss) {                                                  // nombre, color y marcadores de partes según el jefe
        this.boss = boss; const el = this.el.bossBar; el.style.setProperty('--ac', boss.accent || '#b06bff'); el.style.setProperty('--ac2', boss.accent2 || '#ff4fd0');
        $('bbName').textContent = boss.title || 'JEFE'; $('bbSub').textContent = boss.subtitle || ''; const n = (boss.pips() || []).length; $('bbSh').innerHTML = '<i></i>'.repeat(n);
      }
      this.el.bossBar.classList.remove('hidden');
    } else { this.boss = null; this.el.bossBar.classList.add('hidden'); }
    this.vr.bossBar(show, boss);
  }

  /* ───── menús ───── */
  get menuOpen() { return !!this.menu; }
  showMenu(def) {
    this.menu = def; this.render(); this.el.menu.classList.remove('hidden'); this.G.input.unlock();
    const first = this.el.menu.querySelector('.mbtn.primary, .ucard, .mbtn'); if (first && !this.G.renderer.xr.isPresenting) first.focus({ preventScroll: true });
    this.vr.openMenu(def);
  }
  hideMenu() { this.menu = null; this.el.menu.classList.add('hidden'); this.vr.closeMenu(); }
  refresh() { if (this.menu) { this.render(); this.vr.dirty = true; } }

  render() {
    const def = this.menu, E = this.el, str = (v) => (typeof v === 'function' ? v() : v);
    E.title.textContent = def.title; E.lines.innerHTML = ''; E.cards.innerHTML = ''; E.items.innerHTML = '';
    for (const ln of def.lines || []) { const p = document.createElement('p'); const o = typeof ln === 'string' ? { t: ln } : ln; p.textContent = o.t; if (o.cls) p.className = o.cls; E.lines.appendChild(p); }
    if (def.stats) { const d = document.createElement('div'); d.className = 'stats'; for (const [k, v] of def.stats) { const c = document.createElement('div'); c.innerHTML = `${k}<b>${v}</b>`; d.appendChild(c); } E.lines.appendChild(d); }
    (def.cards || []).forEach((cd, i) => {
      const b = document.createElement('button'); b.className = 'ucard'; if (cd.col) b.style.setProperty('--rc', cd.col); b.innerHTML = `<kbd>${i + 1}</kbd><small>${cd.rname ? cd.rname + ' · ' : ''}${cd.tag || 'MEJORA'}</small><b>${cd.title}</b><span>${cd.desc}</span>${cd.lv > 1 ? `<i>NIVEL ${cd.lv} / ${cd.max}</i>` : cd.max > 1 && cd.max < 90 ? `<i>hasta nivel ${cd.max}</i>` : ''}`;
      b.onclick = () => { this.G.audio.play('click'); cd.onClick(); }; E.cards.appendChild(b);
    });
    for (const it of def.items || []) {
      if (it.dec) {
        const w = document.createElement('div'); w.className = 'mstep'; const lb = document.createElement('span'); lb.className = 'lbl'; lb.textContent = str(it.label);
        const m = document.createElement('button'), p = document.createElement('button'); m.className = p.className = 'mbtn'; m.textContent = '−'; p.textContent = '+';
        m.onclick = () => { this.G.audio.play('click'); it.dec(); this.refresh(); }; p.onclick = () => { this.G.audio.play('click'); it.inc(); this.refresh(); }; w.append(m, lb, p); E.items.appendChild(w);
      } else {
        const b = document.createElement('button'); b.className = 'mbtn' + (it.primary ? ' primary' : ''); b.textContent = str(it.label);
        b.onclick = () => { this.G.audio.play('click'); it.onClick(); this.refresh(); }; E.items.appendChild(b);
      }
    }
    E.foot.textContent = def.foot || '';
  }

  // Atajos de teclado dentro de los menús (PC)
  handleInput(s) {
    const def = this.menu; if (!def) return;
    if (s.pick >= 0 && def.cards && def.cards[s.pick]) { this.G.audio.play('click'); def.cards[s.pick].onClick(); return; }
    if (this.G.input.pressed('Enter') && def.primary) { this.G.audio.play('click'); def.primary(); }
  }

  /* ───── por cuadro ───── */
  update(dt, rdt, s) {
    const G = this.G, E = this.el, L = this.last, vr = G.renderer.xr.isPresenting; this.t += rdt;
    if (this.hintT > 0 && (this.hintT -= rdt) <= 0) E.hint.classList.remove('on');
    const showHud = !vr && G.state !== 'menu'; E.hud.classList.toggle('hidden', !showHud);
    if (showHud) {
      const P = G.player, S = G.score, set = (k, el, v, f) => { if (L[k] !== v) { L[k] = v; f(el, v); } };
      set('wave', $('hWave'), G.wave, (e, v) => (e.textContent = v));
      const left = G.waves.phase === 'intro' ? 'PREPÁRATE' : G.waves.phase === 'fight' ? G.waves.remaining() + ' enemigos' : G.waves.phase === 'clear' ? 'ZONA LIMPIA' : '';
      set('left', $('hLeft'), left, (e, v) => (e.textContent = v));
      set('score', $('hScore'), Math.round(S.value), (e, v) => (e.textContent = fmt(v)));
      set('mult', $('hMult'), S.mult + '|' + (S.combo > 0), (e) => { e.textContent = '×' + S.mult; e.style.opacity = S.combo > 0 ? 1 : 0.35; });
      $('hCombo').style.width = (S.comboFrac * 100).toFixed(1) + '%';
      set('best', $('hBest'), S.best, (e, v) => (e.textContent = v ? 'RÉCORD ' + fmt(v) : ''));
      $('hHp').style.width = (clamp(P.hp / P.hpMax, 0, 1) * 100).toFixed(1) + '%'; $('hSh').style.width = (clamp(P.shield / P.shieldMax, 0, 1) * 100).toFixed(1) + '%';
      set('hp', $('hHpTxt'), Math.ceil(P.hp) + '|' + Math.ceil(P.shield), (e) => { e.textContent = Math.ceil(P.hp) + (P.shield > 0 ? ' +' + Math.ceil(P.shield) : ''); e.parentElement.classList.toggle('low', P.hp < 30); });
      $('hEn').style.width = P.energy.toFixed(0) + '%'; $('hEn').style.opacity = P.slow ? 1 : 0.75;
      for (const [id, w] of [['hHeatL', 0], ['hHeatR', 1]]) { const g = G.weapons.w[w], el = $(id); el.style.width = clamp(g.heat, 0, 100) + '%'; el.style.backgroundSize = (10000 / Math.max(10, g.heat)) + '% 100%'; el.style.filter = g.lock > 0 ? 'hue-rotate(0deg) brightness(1.4)' : 'none'; }
      $('hDash').style.width = (100 - clamp(P.dashCd / (CFG.DASH_CD * P.dashCdMult), 0, 1) * 100).toFixed(0) + '%';
      E.vig.style.opacity = clamp(G.fx.hurt * 0.95 + (P.hp < 30 && P.alive ? 0.22 + 0.12 * Math.sin(this.t * 6) : 0), 0, 1);
      if (this.boss) { const b = this.boss; E.bbHp.style.width = (clamp(b.hp / b.maxHp, 0, 1) * 100).toFixed(1) + '%'; const pp = b.pips() || []; [...E.bbSh.children].forEach((c, i) => c.classList.toggle('off', !pp[i])); }
      if ((this.radarT -= rdt) <= 0) { this.radarT = 0.08; const c = this.rctx; c.clearRect(0, 0, 176, 176); drawRadar(c, 88, 88, 82, G, this.t); }
      // el punto de mira se oculta con un menú abierto
      $('crosshair').style.display = G.state === 'playing' ? 'block' : 'none';
    }
    this.vr.update(rdt, s);
  }
}
