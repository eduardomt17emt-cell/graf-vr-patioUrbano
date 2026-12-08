// music.js — música de combate generada en el juego (secuenciador por pasos con WebAudio, sin archivos).
// Va por capas que entran al empezar cada compás según la intensidad del combate:
//   pad (siempre) → bajo → bombo → hi-hats → caja → arpegio → acordes cortados (jefe).
// La intensidad sale de cuántos enemigos quedan, si hay jefe, la vida del jugador y los eventos.
// Con jefe la progresión se vuelve más oscura y cada fase acelera el tempo. En pausa se apaga y se oye "tras la puerta".
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// progresiones de 4 compases: [raíz MIDI, intervalos del acorde]
const MIN = [0, 3, 7], MAJ = [0, 4, 7];
const PROG = { normal: [[38, MIN], [34, MAJ], [41, MAJ], [36, MAJ]], jefe: [[38, MIN], [34, MAJ], [43, MIN], [45, MAJ]] };  // Rem–Sib–Fa–Do · Rem–Sib–Solm–La
export const LAYERS = [['pad', 0], ['bajo', 0.15], ['bombo', 0.3], ['hats', 0.42], ['caja', 0.56], ['arpegio', 0.7], ['acordes', 0.86]];

export class DynMusic {
  constructor(audio) { this.A = audio; this.on = false; this.want = 0.3; this.int = 0.3; this.lvl = 0.3; this.step = 0; this.next = 0; this.bpm = 104; this.boss = false; this.muffle = false; this.notes = 0; this.stopAt = 0; }
  _bus() {
    if (this.bus) return; const c = this.A.ctx;
    this.bus = c.createGain(); this.bus.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.Q.value = 0.4;
    this.bus.connect(this.lp); this.lp.connect(this.A.mus);
    this.pan = [-0.45, 0.45].map((v) => { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = v; p.connect(this.bus); return p; });
  }
  get layers() { return LAYERS.filter(([, k]) => this.lvl >= k).map(([n]) => n); }
  start(fade = 1.5) {
    if (!this.A.ok) return; this._bus(); const c = this.A.ctx, t = c.currentTime;
    this.bus.gain.cancelScheduledValues(t); this.bus.gain.setValueAtTime(this.bus.gain.value, t); this.bus.gain.linearRampToValueAtTime(0.9, t + fade);
    if (!this.on || this.stopAt) { if (!this.on) { this.step = 0; this.next = t + 0.08; } this.on = true; this.stopAt = 0; }
  }
  stop(fade = 1.6) {
    if (!this.on || !this.bus) return; const c = this.A.ctx, t = c.currentTime;
    this.bus.gain.cancelScheduledValues(t); this.bus.gain.setValueAtTime(this.bus.gain.value, t); this.bus.gain.linearRampToValueAtTime(0, t + fade); this.stopAt = t + fade + 0.05;
  }
  // se llama en cada cuadro: programa las notas de los próximos ~0.25 s
  update(dt, want, opt = {}) {
    if (!this.on || !this.A.ok) return; const c = this.A.ctx, now = c.currentTime;
    if (this.stopAt && now >= this.stopAt) { this.on = false; this.stopAt = 0; return; }
    if (c.state !== 'running') { this.next = now + 0.05; return; }
    this.want = want; this.int += (want - this.int) * Math.min(1, dt * 0.7);
    this.bpm = opt.bpm || this.bpm; this.boss = !!opt.boss;
    const mf = !!opt.muffle; if (mf !== this.muffle) { this.muffle = mf; this.lp.frequency.setTargetAtTime(mf ? 520 : 18000, now, 0.25); }
    if (this.next < now - 0.1) this.next = now + 0.02;                                    // tras un tirón (pestaña oculta, carga): se resincroniza sin amontonar notas
    while (this.next < now + 0.25) { this._step(this.step, this.next); this.next += 60 / this.bpm / 4; this.step++; }
  }

  _step(s, t) {
    const pos = s % 16, bar = Math.floor(s / 16) % 4;
    if (pos === 0) this.lvl = this.muffle ? Math.min(this.int, 0.3) : this.int;          // las capas cambian al empezar el compás
    const L = this.lvl, [root, ch] = PROG[this.boss ? 'jefe' : 'normal'][bar], sixteenth = 60 / this.bpm / 4;
    if (pos === 0) this._pad(t, root, ch, sixteenth * 16, L);
    if (L >= 0.15) {                                                                    // bajo: blancas → corcheas → galope
      const pat = L >= 0.75 ? [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1] : L >= 0.45 ? [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 0] : [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0];
      if (pat[pos]) this._bass(t, root + (pat[pos] === 2 ? 12 : 0), L >= 0.75 ? sixteenth * 0.9 : L >= 0.45 ? sixteenth * 1.6 : sixteenth * 6, L);
    }
    if (L >= 0.3 && (L >= 0.56 ? pos % 4 === 0 : pos % 8 === 0) || (L >= 0.86 && pos === 14)) this._kick(t);
    if (L >= 0.42 && (L >= 0.7 || pos % 2 === 0)) this._hat(t, pos % 4 === 2 ? 1 : 0.55, L);
    if (L >= 0.56 && (pos === 4 || pos === 12)) this._snare(t, 1); else if (L >= 0.86 && pos === 15) this._snare(t, 0.4);
    if (L >= 0.7) { const o = [0, ch[1], ch[2], 12, ch[2], ch[1]][pos % 6]; this._arp(t, root + 36 + o, sixteenth, s % 2); }
    if (this.boss && L >= 0.86 && (pos === 0 || pos === 3 || pos === 6 || pos === 10)) this._stab(t, root, ch, sixteenth * 1.4);
  }

  /* ───── instrumentos ───── */
  _env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }
  _pad(t, root, ch, dur, L) {
    const c = this.A.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(300 + 1700 * L, t); f.frequency.linearRampToValueAtTime(380 + 2300 * L, t + dur); f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.35); g.gain.setValueAtTime(0.05, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    f.connect(g); g.connect(this.bus);
    for (const iv of [...ch, 12]) for (const dt of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(root + 24 + iv); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + dur + 0.6); this.notes++; }
  }
  _bass(t, m, dur, L) {
    const c = this.A.ctx, o = c.createOscillator(), s = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; s.type = 'sine'; o.frequency.value = s.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(240 + 900 * L, t); f.frequency.exponentialRampToValueAtTime(140, t + dur); f.Q.value = 3;
    this._env(g, t, 0.006, 0.16, dur + 0.05); o.connect(f); s.connect(g); f.connect(g); g.connect(this.bus); o.start(t); s.start(t); o.stop(t + dur + 0.1); s.stop(t + dur + 0.1); this.notes++;
  }
  _kick(t) {
    const c = this.A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    this._env(g, t, 0.002, 0.55, 0.32); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.35); this.notes++;
  }
  _noise(t, type, freq, q, dur, peak, dest = this.bus) {
    const c = this.A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.A.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    this._env(g, t, 0.001, peak, dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); this.notes++;
  }
  _hat(t, acc, L) { this._noise(t, 'highpass', 7600, 0.8, acc > 0.8 ? 0.06 : 0.03, (0.05 + 0.03 * L) * acc, this.pan[acc > 0.8 ? 1 : 0]); }
  _snare(t, k) {
    this._noise(t, 'bandpass', 1900, 0.9, 0.17, 0.22 * k);
    const c = this.A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08); this._env(g, t, 0.002, 0.14 * k, 0.1); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.12);
  }
  _arp(t, m, dur, side) {
    const c = this.A.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'square'; o.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.value = 1400 + 2600 * this.lvl; this._env(g, t, 0.004, 0.035, dur * 1.6); o.connect(f); f.connect(g); g.connect(this.pan[side]); o.start(t); o.stop(t + dur * 1.7); this.notes++;
  }
  _stab(t, root, ch, dur) {
    const c = this.A.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(600, t + dur); this._env(g, t, 0.004, 0.06, dur);
    f.connect(g); g.connect(this.bus); for (const iv of ch) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(root + 36 + iv); o.connect(f); o.start(t); o.stop(t + dur + 0.05); this.notes++; }
  }
}
