// audio.js — música de fondo (2 pistas mp3 con crossfade + música de combate generada, ver music.js) y efectos de sonido
// sintetizados con WebAudio (posicionales con HRTF: se escuchan de dónde vienen). Los efectos se generan en el código.
// Volumen general, de música y de efectos por separado.
import { clamp } from './util.js';
import { DynMusic } from './music.js';

export class GameAudio {
  constructor() {
    this.ctx = null; this.ok = false; this.muted = false; this.vol = { master: 0.9, sfx: 1.0, music: 0.55 };
    this.last = {}; this.music = {}; this.musicWant = 'off'; this.dynMode = true; this.dyn = null;    // dynMode: en combate suena la música generada en lugar de musica_combate.mp3
  }

  /* Debe llamarse dentro de un gesto del usuario (clic / entrar a VR) */
  async init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = this.vol.master;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.mus = c.createGain(); this.mus.gain.value = this.vol.music;
    this.sfx.connect(comp); comp.connect(this.master); this.mus.connect(this.master); this.master.connect(c.destination);
    // ruido y reverberación (eco del patio)
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = nb;
    const len = Math.floor(c.sampleRate * 1.9), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revGain = c.createGain(); this.revGain.gain.value = 0.55; this.rev.connect(this.revGain); this.revGain.connect(comp);
    // música (streaming; se enruta por WebAudio para el crossfade)
    for (const [k, src] of [['calm', 'assets/audio/musica_calma.mp3'], ['combat', 'assets/audio/musica_combate.mp3']]) {
      const a = new Audio(src); a.loop = true; a.preload = k === 'calm' ? 'auto' : 'metadata'; a.crossOrigin = 'anonymous';   // 107 · la música de combate se baja cuando hace falta
      const g = c.createGain(); g.gain.value = 0;
      try { c.createMediaElementSource(a).connect(g); g.connect(this.mus); } catch (e) { /* ya enlazado */ }
      this.music[k] = { a, g, playing: false };
    }
    this.dyn = new DynMusic(this);
    this.ok = true; if (c.state === 'suspended') await c.resume().catch(() => {});
    this.setMusic(this.musicWant);
    // si el navegador dejó el audio en pausa (p. ej. se empezó con el mando, que no cuenta como gesto), se reanuda con el siguiente clic o tecla
    const wake = () => { if (c.state !== 'running') c.resume().then(() => this.setMusic(this.musicWant, 0.6)).catch(() => {}); };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { passive: true });
  }

  setVolume(k, v) { this.vol[k] = v; if (!this.ok) return; const n = { master: this.master, sfx: this.sfx, music: this.mus }[k]; n.gain.setTargetAtTime(this.muted ? 0 : v, this.ctx.currentTime, 0.05); }
  toggleMute() { this.muted = !this.muted; if (this.ok) this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, this.ctx.currentTime, 0.05); return this.muted; }

  setMusic(which, fade = 1.6) {
    this.musicWant = which; if (!this.ok) return; const t = this.ctx.currentTime, dyn = which === 'combat' && this.dynMode, mp3 = dyn ? 'off' : which;
    if (this.dyn) { if (dyn) this.dyn.start(fade); else this.dyn.stop(fade); }
    for (const [k, m] of Object.entries(this.music)) {
      const target = mp3 === k ? 1 : 0;
      if (target && !m.playing) { m.a.currentTime = m.a.currentTime || 0; m.a.play().then(() => { m.playing = true; }).catch(() => {}); m.playing = true; }
      m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(m.g.gain.value, t); m.g.gain.linearRampToValueAtTime(target, t + fade);
      if (!target) setTimeout(() => { if ((this.musicWant !== k || (k === 'combat' && this.dynMode)) && m.playing) { m.a.pause(); m.playing = false; } }, fade * 1000 + 200);
    }
  }
  // música generada: intensidad (0–1) y tempo, cada cuadro
  musicTick(dt, k, opt) { if (this.dyn) this.dyn.update(dt, k, opt); }
  pauseAll(p) { if (!this.ok) return; if (p) { this.ctx.suspend(); Object.values(this.music).forEach((m) => m.a.pause()); } else { this.ctx.resume(); Object.values(this.music).forEach((m, i) => { if (m.g.gain.value > 0.01) m.a.play().catch(() => {}); }); } }

  listener(pos, fwd, up) {
    if (!this.ok) return; const L = this.ctx.listener, t = this.ctx.currentTime;
    if (L.positionX) { L.positionX.setValueAtTime(pos.x, t); L.positionY.setValueAtTime(pos.y, t); L.positionZ.setValueAtTime(pos.z, t); L.forwardX.setValueAtTime(fwd.x, t); L.forwardY.setValueAtTime(fwd.y, t); L.forwardZ.setValueAtTime(fwd.z, t); L.upX.setValueAtTime(up.x, t); L.upY.setValueAtTime(up.y, t); L.upZ.setValueAtTime(up.z, t); }
    else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }

  /* ───────── primitivas ───────── */
  _out(opt) {                                   // destino: panner posicional o bus directo
    const c = this.ctx; let dest = this.sfx;
    const q = opt && opt.pos;
    if (q && Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z)) {   // una posición inválida (NaN) se toca sin 3D en vez de romper el audio
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = opt.roll || 1.15; p.maxDistance = 90;
      if (p.positionX) { p.positionX.value = opt.pos.x; p.positionY.value = opt.pos.y; p.positionZ.value = opt.pos.z; } else p.setPosition(opt.pos.x, opt.pos.y, opt.pos.z);
      p.connect(this.sfx); dest = p;
    }
    return dest;
  }
  _osc(dest, type, f0, f1, t0, dur, g, { a = 0.004, curve = 'exp', detune = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), v = c.createGain(); o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(Math.max(1, f0), t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    v.gain.setValueAtTime(0.0001, t0); v.gain.linearRampToValueAtTime(g, t0 + a); v.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(v); v.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05); return o;
  }
  _noise(dest, type, f0, f1, Q, t0, dur, g, { a = 0.003 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noiseBuf; s.loop = true;
    f.type = type; f.Q.value = Q; f.frequency.setValueAtTime(Math.max(20, f0), t0); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    v.gain.setValueAtTime(0.0001, t0); v.gain.linearRampToValueAtTime(g, t0 + a); v.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(v); v.connect(dest); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  _send(dest, amount) { const g = this.ctx.createGain(); g.gain.value = amount; return g; }

  /* ───────── efectos ───────── */
  // un sonido que falla se ignora (solo ese sonido): la partida sigue
  play(name, opt = {}) {
    try { this._play(name, opt || {}); } catch (e) { this._bad = (this._bad || 0) + 1; if (this._bad < 4) console.warn('[Patio Urbano] se ignoró un sonido con error (' + name + '):', e); }
  }
  _play(name, opt) {
    if (!this.ok || this.ctx.state !== 'running') return;
    const c = this.ctx, now = c.currentTime, lim = LIMIT[name] || 0.02;
    if (now - (this.last[name] || -9) < lim) return; this.last[name] = now;
    const vol = (opt.vol === undefined ? 1 : opt.vol), pitch = opt.pitch || 1, d = this._out(opt), t = now + 0.005, rnd = (a, b) => a + Math.random() * (b - a);
    const o = (type, f0, f1, dur, g, ex) => this._osc(d, type, f0 * pitch, f1 * pitch, t, dur, g * vol, ex);
    const n = (type, f0, f1, Q, dur, g, ex) => this._noise(d, type, f0, f1, Q, t, dur, g * vol, ex);
    const rv = (amt) => { if (!this.rev) return; const s = c.createGain(); s.gain.value = amt * vol; d.connect && 0; };
    switch (name) {
      case 'shoot': { const j = rnd(0.94, 1.06); o('sawtooth', 1500 * j, 190, 0.1, 0.20); o('square', 700 * j, 95, 0.12, 0.16); n('bandpass', 4200, 900, 0.9, 0.06, 0.26); o('sine', 90, 45, 0.12, 0.28); break; }
      case 'shootBig': { o('sawtooth', 900, 70, 0.28, 0.3); o('square', 420, 55, 0.3, 0.2); n('lowpass', 2600, 160, 0.7, 0.3, 0.4); break; }
      case 'shotgun': { n('lowpass', 3200, 140, 0.7, 0.32, 0.85); n('bandpass', 1400, 300, 0.8, 0.18, 0.5); o('sine', 110, 38, 0.22, 0.8); o('square', 300, 60, 0.12, 0.18); break; }
      case 'rifle': { const j = rnd(0.95, 1.05); o('square', 1100 * j, 160, 0.07, 0.18); n('bandpass', 5200, 1500, 1.1, 0.05, 0.28); o('sine', 120, 50, 0.08, 0.25); break; }
      case 'launcher': { o('sine', 160, 60, 0.25, 0.7); n('lowpass', 900, 200, 0.8, 0.22, 0.5); n('highpass', 3000, 1200, 0.7, 0.12, 0.15); break; }
      case 'zap': { const j = rnd(0.9, 1.1); o('sawtooth', 2200 * j, 700, 0.07, 0.09); n('bandpass', 6000 * j, 2500, 2.5, 0.08, 0.18); o('square', 90, 70, 0.08, 0.06); break; }
      case 'slash': { const j = rnd(0.9, 1.12); n('bandpass', 900 * j, 4200 * j, 1.6, 0.16, 0.42); o('sawtooth', 220 * j, 140, 0.14, 0.07); o('sine', 640 * j, 1300 * j, 0.1, 0.06); break; }
      case 'saberHit': { const j = rnd(0.92, 1.08); o('sawtooth', 380 * j, 90, 0.16, 0.22); n('bandpass', 2600, 900, 1.2, 0.14, 0.4); o('square', 1500 * j, 600, 0.06, 0.08); break; }
      case 'flame': { const j = rnd(0.9, 1.1); n('lowpass', 1100 * j, 600, 0.7, 0.16, 0.3); n('bandpass', 2600 * j, 1800, 0.9, 0.1, 0.1); break; }
      case 'disc': { const j = rnd(0.95, 1.05); o('triangle', 500 * j, 1500 * j, 0.14, 0.24); n('highpass', 3000, 5000, 1.2, 0.08, 0.16); o('square', 120, 80, 0.06, 0.06); break; }
      case 'discBounce': { const j = rnd(0.9, 1.15); o('sine', 1700 * j, 950 * j, 0.07, 0.17); n('bandpass', 4200 * j, 3000, 3, 0.05, 0.12); break; }
      case 'reflect': { o('sine', 1800, 2900, 0.16, 0.22); o('triangle', 900, 1400, 0.2, 0.14); n('highpass', 6000, 6000, 0.8, 0.06, 0.2); break; }
      case 'bowDraw': { n('bandpass', 500, 1300, 4, 0.22, 0.14); o('triangle', 140, 230, 0.22, 0.05); break; }
      case 'bowShot': { const j = rnd(0.95, 1.05); o('triangle', 210 * j, 120, 0.22, 0.35); n('bandpass', 1800 * j, 600, 1.4, 0.12, 0.3); o('sine', 900 * j, 400, 0.08, 0.08); break; }
      case 'equip': o('square', 330, 330, 0.04, 0.1); this._osc(d, 'square', 520, 520, t + 0.06, 0.05, 0.1 * vol); n('highpass', 3500, 3500, 1, 0.04, 0.15); break;
      case 'scrap': { const f = rnd(1800, 2600); o('triangle', f, f * 0.9, 0.08, 0.12); this._osc(d, 'sine', f * 1.5, f * 1.5, t + 0.03, 0.06, 0.06 * vol); break; }
      case 'thunder': { o('sine', 55, 28, 2.4, 0.9); n('lowpass', 420, 60, 0.6, 2.6, 0.9, { a: 0.08 }); n('lowpass', 1600, 200, 0.6, 0.9, 0.35); this._tail(d, vol); break; }
      case 'pod': { o('sawtooth', 120, 420, 1.6, 0.12); n('bandpass', 400, 2600, 1.2, 1.6, 0.25, { a: 0.4 }); break; }
      case 'overheat': { o('square', 880, 880, 0.12, 0.2); this._osc(d, 'square', 660, 660, t + 0.15, 0.14, 0.2 * vol); n('highpass', 5200, 2600, 0.7, 0.6, 0.25); break; }
      case 'lock': n('highpass', 4800, 4800, 0.8, 0.025, 0.2); o('square', 180, 120, 0.04, 0.08); break;
      case 'vent': n('highpass', 6000, 1800, 0.6, 0.55, 0.28); o('sine', 900, 380, 0.45, 0.07); break;
      case 'hit': o('sine', 1700, 1100, 0.045, 0.2); n('bandpass', 3200, 2000, 1.2, 0.03, 0.14); break;
      case 'headshot': o('sine', 2300, 2300, 0.16, 0.22); this._osc(d, 'sine', 3450, 3450, t, 0.2, 0.12 * vol); n('bandpass', 5000, 3000, 1.5, 0.05, 0.12); break;
      case 'armor': o('triangle', 800, 620, 0.06, 0.15); n('bandpass', 2200, 1400, 3, 0.05, 0.1); break;
      case 'kill': o('sine', 220, 45, 0.3, 0.45); n('lowpass', 2400, 220, 0.8, 0.34, 0.5); n('highpass', 5000, 2000, 0.6, 0.12, 0.12); break;
      case 'boom': { o('sine', 120, 32, 0.7, 0.8); n('lowpass', 1600, 70, 0.7, 0.9, 0.8); n('bandpass', 3000, 500, 0.6, 0.25, 0.28); break; }
      case 'bigBoom': { o('sine', 95, 24, 1.3, 1.0); n('lowpass', 1200, 50, 0.7, 1.4, 1.0); n('bandpass', 2400, 300, 0.5, 0.5, 0.4); this._tail(d, vol); break; }
      case 'hurt': o('sine', 130, 48, 0.28, 0.7); n('lowpass', 500, 120, 0.7, 0.28, 0.5); o('sawtooth', 220, 90, 0.18, 0.18); break;
      case 'shieldHit': o('triangle', 1200, 300, 0.2, 0.3); n('bandpass', 2600, 800, 2, 0.15, 0.2); break;
      case 'heart': o('sine', 62, 42, 0.14, 0.9); this._osc(d, 'sine', 58, 40, t + 0.2, 0.16, 0.7 * vol); break;
      case 'pickup': [660, 880, 1320].forEach((f, i) => this._osc(d, 'triangle', f, f, t + i * 0.06, 0.2, 0.2 * vol)); break;
      case 'heal': [523, 659, 784, 1046].forEach((f, i) => this._osc(d, 'sine', f, f, t + i * 0.07, 0.3, 0.2 * vol)); break;
      case 'grab': n('bandpass', 900, 500, 1.5, 0.08, 0.2); o('sine', 320, 520, 0.08, 0.16); break;
      case 'pull': o('sine', 180, 780, 0.38, 0.14); o('triangle', 90, 390, 0.38, 0.1); break;
      case 'throw': n('bandpass', 400, 2200, 0.9, 0.26, 0.3); break;
      case 'bounce': o('sine', 170, 70, 0.12, 0.5); break;
      case 'crate': n('lowpass', 1400, 200, 0.8, 0.15, 0.5); o('sine', 120, 60, 0.12, 0.4); break;
      case 'barrelHit': o('square', 320, 240, 0.12, 0.16); n('bandpass', 1500, 500, 5, 0.18, 0.32); o('sine', 100, 55, 0.14, 0.4); break;
      case 'cone': n('bandpass', 1900, 1300, 2, 0.05, 0.25); break;
      case 'propHit': o('sine', 150, 50, 0.2, 0.6); n('lowpass', 1500, 250, 0.9, 0.16, 0.5); break;
      case 'dash': n('highpass', 800, 5200, 0.7, 0.22, 0.3); o('sine', 260, 900, 0.18, 0.12); break;
      case 'orb': o('sine', 540, 170, 0.2, 0.28); o('sine', 548, 175, 0.2, 0.18, { detune: 15 }); n('bandpass', 1800, 600, 1.2, 0.1, 0.1); break;
      case 'turret': o('square', 1000, 280, 0.08, 0.22); n('highpass', 3200, 1800, 0.7, 0.06, 0.16); break;
      case 'orbHit': o('sine', 950, 160, 0.14, 0.3); n('bandpass', 2400, 900, 1, 0.08, 0.14); break;
      case 'charge': o('sine', 260, 1500, opt.dur || 0.6, 0.18); o('sawtooth', 130, 760, opt.dur || 0.6, 0.07); break;
      case 'wave': { [110, 165, 220].forEach((f) => { const os = this._osc(d, 'sawtooth', f, f * 1.01, t, 1.5, 0.12 * vol, { a: 0.5 }); }); n('lowpass', 300, 1800, 0.8, 1.4, 0.2, { a: 0.6 }); break; }
      case 'clear': [440, 554, 659, 880, 1109].forEach((f, i) => { this._osc(d, 'triangle', f, f, t + i * 0.09, 0.5, 0.2 * vol); this._osc(d, 'sine', f * 2, f * 2, t + i * 0.09, 0.4, 0.06 * vol); }); break;
      case 'boss': for (let k = 0; k < 3; k++) { this._osc(d, 'sawtooth', 380, 720, t + k * 0.55, 0.5, 0.16 * vol); this._osc(d, 'sawtooth', 720, 380, t + k * 0.55 + 0.27, 0.27, 0.14 * vol); } break;
      case 'ui': o('sine', 880, 880, 0.05, 0.14); break;
      case 'hover': o('triangle', 1180, 1480, 0.045, 0.2); o('sine', 2360, 2360, 0.03, 0.06); break;   // 111 · apuntar a una opción en VR
      case 'click': o('triangle', 520, 780, 0.09, 0.22); o('sine', 1040, 1560, 0.09, 0.1); break;
      case 'start': [262, 330, 392, 523].forEach((f, i) => this._osc(d, 'triangle', f, f, t + i * 0.08, 0.4, 0.22 * vol)); n('lowpass', 400, 2400, 0.7, 0.5, 0.2); break;
      case 'hoop': n('bandpass', 2600, 1800, 0.8, 0.34, 0.3, { a: 0.02 }); [988, 1318, 1568].forEach((f, i) => this._osc(d, 'sine', f, f, t + 0.05 + i * 0.07, 0.5, 0.18 * vol)); break;
      case 'portal': o('sine', 110, 420, 0.7, 0.3); n('bandpass', 260, 1400, 1.4, 0.7, 0.26, { a: 0.1 }); break;
      case 'deploy': o('square', 90, 55, 0.5, 0.18); n('lowpass', 1200, 200, 1, 0.5, 0.32); break;
      case 'step': n('lowpass', 480 * rnd(0.8, 1.2), 160, 0.7, 0.09, 0.2); break;
      case 'shatter': n('highpass', 5200, 2000, 0.8, 0.4, 0.34); o('sine', 1900, 380, 0.26, 0.2); n('bandpass', 3400, 1200, 1.4, 0.2, 0.2); break;
      // jefes y enemigos nuevos (4.2)
      case 'howl': { this._osc(d, 'sawtooth', 210 * pitch, 560 * pitch, t, 0.55, 0.16 * vol); this._osc(d, 'sawtooth', 560 * pitch, 170 * pitch, t + 0.5, 1.1, 0.15 * vol); this._osc(d, 'square', 105 * pitch, 280 * pitch, t, 0.55, 0.07 * vol); this._osc(d, 'square', 280 * pitch, 85 * pitch, t + 0.5, 1.1, 0.06 * vol); n('bandpass', 900, 400, 1.2, 1.6, 0.12); break; }
      case 'screech': { o('sawtooth', 1300, 2500, 0.25, 0.13); this._osc(d, 'sawtooth', 2500 * pitch, 850 * pitch, t + 0.22, 0.65, 0.12 * vol); n('highpass', 3000, 6500, 1, 0.85, 0.12); break; }
      case 'swarm': { n('bandpass', 170, 260, 7, 0.9, 0.22); o('sawtooth', 118, 132, 0.9, 0.045); o('sawtooth', 236, 250, 0.9, 0.025); break; }
      case 'rumble': { o('sine', 42, 26, 2.4, 0.85); n('lowpass', 260, 50, 0.7, 2.4, 0.8, { a: 0.35 }); n('lowpass', 900, 120, 0.7, 1.2, 0.25); break; }
      case 'pulse': { o('sine', 120, 900, 0.22, 0.28); this._osc(d, 'sine', 900 * pitch, 55 * pitch, t + 0.2, 0.75, 0.34 * vol); n('lowpass', 3200, 180, 0.8, 0.95, 0.6); o('sawtooth', 60, 40, 0.8, 0.12); this._tail(d, vol); break; }
      case 'drain': { o('sine', 900, 320, 0.45, 0.12); o('triangle', 1800, 640, 0.45, 0.05); break; }
      case 'blink': { n('bandpass', 2400, 260, 2, 0.36, 0.22); o('sine', 1500, 180, 0.32, 0.1); break; }
      case 'strike': o('sine', 70, 28, 0.9, 0.9); n('lowpass', 2200, 90, 0.8, 0.8, 0.9); n('highpass', 4000, 1200, 0.6, 0.35, 0.3); this._tail(d, vol); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this._osc(d, 'sawtooth', f, f * 0.97, t + i * 0.24, 0.6, 0.16 * vol)); n('lowpass', 800, 100, 0.7, 1.2, 0.2); break;
      case 'win': [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => { this._osc(d, 'triangle', f, f, t + i * 0.1, 0.8, 0.2 * vol); }); break;
      default: break;
    }
  }
  // lluvia: ruido continuo filtrado (volumen según la intensidad)
  rain(v) {
    if (!this.ok) return; const c = this.ctx;
    if (!this.rainG) { if (v <= 0.01) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; f2.type = 'highpass'; f2.frequency.value = 400; g.gain.value = 0; s.connect(f); f.connect(f2); f2.connect(g); g.connect(this.sfx); s.start(); this.rainG = g; }
    this.rainG.gain.setTargetAtTime(Math.max(0, v) * 0.22, c.currentTime, 0.4);
  }
  // viento de la azotea: ruido filtrado con ráfagas lentas
  wind(v) {
    if (!this.ok) return; const c = this.ctx;
    if (!this.windG) {
      if (v <= 0.01) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), lfo2 = c.createOscillator(), lg2 = c.createGain(), mod = c.createGain();
      s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.8; lfo.frequency.value = 0.11; lg.gain.value = 230; lfo.connect(lg); lg.connect(f.frequency);
      lfo2.frequency.value = 0.07; lg2.gain.value = 0.45; mod.gain.value = 0.6; lfo2.connect(lg2); lg2.connect(mod.gain);   // ráfagas: sube y baja el volumen
      g.gain.value = 0; s.connect(f); f.connect(mod); mod.connect(g); g.connect(this.sfx); s.start(); lfo.start(); lfo2.start(); this.windG = g;
    }
    this.windG.gain.setTargetAtTime(Math.max(0, v) * 0.2, c.currentTime, 0.8);
  }
  _tail(d, vol) {                              // cola reverberante para explosiones grandes
    if (!this.rev) return; const c = this.ctx, g = c.createGain(); g.gain.value = 0.5 * vol;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noiseBuf; f.type = 'lowpass'; f.frequency.value = 700; v.gain.setValueAtTime(0.0001, c.currentTime); v.gain.linearRampToValueAtTime(0.3 * vol, c.currentTime + 0.05); v.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.7);
    s.connect(f); f.connect(v); v.connect(this.rev); s.start(c.currentTime, Math.random()); s.stop(c.currentTime + 0.8);
  }
}

const LIMIT = { flame: 0.11, discBounce: 0.04, slash: 0.09, saberHit: 0.05, bowDraw: 0.12, swarm: 0.35, drain: 0.4, blink: 0.15, howl: 0.8, screech: 0.6, rumble: 1.0, zap: 0.06, rifle: 0.04, scrap: 0.05, thunder: 0.5, shoot: 0.045, hit: 0.03, headshot: 0.05, kill: 0.04, bounce: 0.06, crate: 0.08, step: 0.2, heart: 0.5, armor: 0.06, orb: 0.06, turret: 0.05, ui: 0.04, cone: 0.1 };
