// extras.js — funciones de la versión 4.8 que viven aparte del motor (game.js solo las llama en pocos puntos):
//   89 visor de errores dentro del juego (sirve en el Quest, que no tiene consola) · 100 aviso de descanso y temporizador de turnos
//   94 modo fiesta (varios jugadores se turnan y al final sale la tabla del grupo) · 79 subtítulos de los avisos de voz
//   80 colores para daltonismo · 97 tema de temporada (solo visual, en gfxfx.js) · 99 créditos finales · 61 historia por radio
//   62 jefe secreto (si ganas sin continuar) · 96 maestría por arma · 82 campo de visión y mira en PC · 58 frecuencia del visor
//   87 marcador en línea (opcional, con tu propia hoja de Google) · 90 prueba de rendimiento de 60 s · 77/78 eco por arena y sonidos tapados
//   92 apuntar con el giroscopio del teléfono · 81 VR con una sola mano (el mapeo está en input.js)
import * as THREE from 'three';
import { ARENA, CFG } from './config.js';
import { WEAPONS, WBY } from './arsenal.js';
import { fmt } from './hudutil.js';

export const EXTRA_DEF = { subs: false, cb: 'no', season: 'auto', fov: 75, xhair: 'cruz', xcolor: '#ffffff', oneHand: false, gyro: false, gyroInv: false, gyroSens: 1, hz: 0, breakMin: 0, turnMin: 0, ao: true, post: true, occl: true, rec: false, mColor: {}, lbUrl: '', arPhone: false };
export const TEAM = [['Martínez Trujillo Eduardo', '23200864'], ['Jiménez Oropeza Gamaliel', '23200855'], ['Chávez Tavera Avryl', '24200776']];

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cyc = (arr, v, d = 1) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
const mmss = (t) => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } } };

/* ───── 61 · historia: mensajes de radio de la CENTRAL entre oleadas y una escena final ───── */
const RADIO = {
  1: 'Aquí Central. Se detectó actividad de máquinas en el patio. Contén la zona hasta que llegue apoyo.',
  2: 'Las medusas vienen de una fábrica abandonada al norte. Alguien las reactivó.',
  3: 'Torretas en el perímetro. Las están armando ahí mismo: derríbalas antes de que se instalen.',
  4: 'Recibimos tus datos. Los brutos tienen el blindaje por delante: búscales la espalda.',
  5: 'Firma enorme acercándose. Es un jefe. Repito: es un jefe.',
  6: 'Buen trabajo. El apoyo se retrasó por la tormenta. Sigues solo un rato más.',
  7: 'Hay máquinas que reparan a las demás. Prioridad: los médicos.',
  8: 'Algunas vienen mejoradas: élites. Cuidado con sus escudos.',
  9: 'Francotiradores en las azoteas. Muévete y no te quedes quieto.',
  10: 'Otra firma grande. Este es más pesado que el primero.',
  11: 'La señal que las controla viene de lejos. Estamos rastreándola.',
  12: 'Los enjambres se dividen. Usa armas de área.',
  13: 'El rastreo avanza. Aguanta, ya casi sabemos de dónde salen.',
  14: 'Encontramos un nombre en la señal: proyecto OMEGA.',
  15: 'Una reina. Pone crías. Termina con ella rápido.',
  16: 'Fantasmas en el radar: se vuelven invisibles. Escucha antes de disparar.',
  17: 'Alguien está robando energía a nuestras defensas. Ladrones en la zona.',
  18: 'Falta poco. La señal de OMEGA es cada vez más fuerte.',
  19: 'Última oleada antes del origen. Todo lo que tienen viene hacia ti.',
  20: 'Es la fuente. Derríbala y el patio queda libre.',
};
const FINAL = ['CENTRAL: La señal se apagó. Las máquinas se están deteniendo en toda la ciudad.', 'CENTRAL: El patio es tuyo. Gracias por aguantar.', 'CENTRAL: …aunque queda un eco de OMEGA que no logramos rastrear.'];

/* ───── 96 · maestría: niveles por arma (bajas con esa arma) que desbloquean colores ───── */
export const MASTERY_AT = [25, 75, 150, 300, 500];
export const MCOLORS = [{ id: 'std', name: 'NORMAL', c: null }, { id: 'oro', name: 'ORO', c: '#d8b13a' }, { id: 'jade', name: 'JADE', c: '#2fb57a' }, { id: 'rubi', name: 'RUBÍ', c: '#c3243a' }, { id: 'cobalto', name: 'COBALTO', c: '#2f5fd8' }, { id: 'obsidiana', name: 'OBSIDIANA', c: '#1b1b22' }];

/* ───── 87 · filtro de nombres para el marcador en línea ───── */
const BAD = ['puto', 'puta', 'pendej', 'verga', 'chinga', 'culer', 'mamon', 'mierda', 'cabron', 'joto', 'pinche', 'fuck', 'shit', 'bitch', 'nazi', 'sex', 'pene', 'culo', 'coño', 'nigg'];
export const cleanName = (n) => { let s = String(n || '').toUpperCase().replace(/[^A-ZÑ0-9 ]/g, '').trim().slice(0, 12) || 'JUG'; const plain = s.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/ /g, ''); return BAD.some((w) => plain.includes(w)) ? 'JUG' : s; };

/* ───── 80 · daltonismo: cambia los colores de aviso (rojo/verde o azul/amarillo) por otros que se distinguen ───── */
const CB = {
  'rojo-verde': (r, g, b) => (r > 0.55 && g < 0.45 ? [r * 0.95, 0.25 + g * 0.3, Math.max(b, 0.75)] : g > 0.55 && r < 0.45 ? [0.15, g * 0.7, Math.max(b, 0.95)] : [r, g, b]),       // rojo → magenta, verde → azul
  'azul-amarillo': (r, g, b) => (b > 0.55 && r < 0.45 ? [0.1, Math.max(g, 0.85), b * 0.8] : r > 0.6 && g > 0.6 && b < 0.4 ? [1, 0.45, 0.75] : [r, g, b]),                           // azul → turquesa, amarillo → rosa
};

export class Extras {
  constructor(G) {
    this.G = G; const S = G.settings;
    for (const [k, v] of Object.entries(EXTRA_DEF)) if (S[k] === undefined) S[k] = typeof v === 'object' ? { ...v } : v;
    this.playT = 0; this.turnT = 0; this.turnWarn = 0; this.breakAcc = 0; this.runId = 0; this.recordedRun = -1; this.perfTest = null; this.seenErr = false; this.audioDone = false;
    this.buildDom(); this.errorLog(); this.subtitles(); this.mastery(); this.story(); this.party(); this.breaks(); this.sound(); this.colorblind(); this.vrHooks();
    G.extras = this;
    if (S.gyro) { const go = () => this.gyroOn(true); if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) addEventListener('pointerdown', go, { once: true }); else go(); }   // 92: el giroscopio guardado como SÍ vuelve a funcionar al abrir el juego (en iPhone, al primer toque)
  }

  /* ════════ DOM: subtítulos, reloj de turno, créditos ════════ */
  buildDom() {
    const mk = (id, cls) => { let e = $(id); if (!e) { e = document.createElement('div'); e.id = id; if (cls) e.className = cls; document.body.appendChild(e); } return e; };
    this.subsEl = mk('subs'); this.turnEl = mk('turnClock'); this.credEl = mk('credits', 'hidden');
    this.applyHud();
  }
  applyHud() {
    const S = this.G.settings, ch = $('crosshair'), b = document.body;
    if (ch) { ch.className = 'xh-' + (S.xhair || 'cruz'); ch.style.setProperty('--xc', S.xcolor || '#fff'); }
    b.classList.toggle('cb-rg', S.cb === 'rojo-verde'); b.classList.toggle('cb-by', S.cb === 'azul-amarillo');
  }

  /* ════════ 89 · visor de errores ════════ */
  errorLog() {
    const G = this, g = this.G, log = { list: store.get('pu_errlog', []), add: null };
    log.add = (where, msg) => {
      const t = new Date(), e = { t: t.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }), d: t.toLocaleDateString('es-MX'), w: String(where).slice(0, 40), m: String(msg || '').slice(0, 220), v: g.VERSION || '' };
      const last = log.list[0]; if (last && last.w === e.w && last.m === e.m) { last.n = (last.n || 1) + 1; last.t = e.t; } else log.list.unshift(e);
      log.list = log.list.slice(0, 60); if (!log._st) log._st = setTimeout(() => { log._st = 0; store.set('pu_errlog', log.list); }, 1500);   // se guarda a lo más cada 1.5 s (un error que se repite cada cuadro no traba el juego)
      if (!G.seenErr) { G.seenErr = true; try { g.ui.hint('Se registró un error (el juego sigue). Míralo en Ajustes › Más opciones › Errores.', 4); } catch (er) { /* sin interfaz todavía */ } }
    };
    log.clear = () => { log.list = []; store.set('pu_errlog', []); };
    log.text = () => log.list.map((e) => e.d + ' ' + e.t + ' · ' + e.w + (e.n > 1 ? ' (×' + e.n + ')' : '') + ' · ' + e.m + (e.v ? ' · v' + e.v : '')).join('\n');
    g.errLog = log;
    const rep = g.report; g.report = (where, e) => { rep(where, e); log.add(where, e && (e.message || e)); };
    addEventListener('error', (ev) => log.add('página', (ev.message || 'error') + (ev.filename ? ' @ ' + ev.filename.split('/').pop() + ':' + ev.lineno : '')));
    addEventListener('unhandledrejection', (ev) => log.add('promesa', ev.reason && (ev.reason.message || ev.reason)));
  }
  errorsMenu() {
    const g = this.G, L = g.errLog.list, back = { label: 'VOLVER', onClick: () => g.ui.pop() };
    const lines = L.length ? L.slice(0, 10).map((e) => ({ t: e.t + ' · ' + e.w + (e.n > 1 ? ' ×' + e.n : '') + ' · ' + e.m, cls: 'small' })) : [{ t: 'No hay errores registrados. Cuando algo falle (un sonido, un enemigo, un efecto) el juego sigue y aquí queda la nota.', cls: 'small' }];
    if (L.length > 10) lines.push({ t: '…y ' + (L.length - 10) + ' más (COPIAR los copia todos).', cls: 'small' });
    return { title: 'ERRORES (' + L.length + ')', lines, items: [
      { label: 'COPIAR', vr: false, onClick: () => { try { navigator.clipboard.writeText(g.errLog.text()); g.ui.toast('COPIADO', 1.2, 'Pégalo en un mensaje para revisarlo'); } catch (e) { g.ui.toast('NO SE PUDO COPIAR', 1.4); } } },
      { label: 'BORRAR', onClick: () => { g.errLog.clear(); g.ui.pop(); g.ui.push(this.errorsMenu()); } }, back] };
  }

  /* ════════ 79 · subtítulos ════════ */
  subtitles() {
    const g = this.G, V = g.voice, say = V.say.bind(V);
    V.say = (text, o = {}) => { this.sub(text); return say(text, o); };
  }
  sub(text, secs = 2.8, who = '') {
    const g = this.G; if (!g.settings.subs || !text) return;
    const el = this.subsEl; el.textContent = (who ? who + ': ' : '') + text; el.classList.add('on'); clearTimeout(this.subT); this.subT = setTimeout(() => el.classList.remove('on'), secs * 1000);
    if (g.renderer.xr.isPresenting) try { g.ui.vr.hint((who ? who + ': ' : '') + text, secs); } catch (e) { /* sin panel */ }
  }

  /* ════════ 61 · radio entre oleadas ════════ */
  story() {
    const g = this.G, W = g.waves, nx = W._next.bind(W);
    W._next = (...a) => { const r = nx(...a); try { if (!g.demo && !g.rush && !g.gallery && !g.tutorial.on && !(g.story && g.story.active) && RADIO[g.wave]) setTimeout(() => { if (g.state === 'playing') this.radio(RADIO[g.wave]); }, 2600); } catch (e) { g.report('radio', e); } return r; };
  }
  radio(text) {
    const g = this.G; g.ui.hint('📻 CENTRAL: ' + text, 6); try { g.audio.play('ui'); } catch (e) { /* sin audio */ }
    if (g.settings.subs) this.sub(text, 6, 'CENTRAL');
  }

  /* ════════ 96 · maestría por arma ════════ */
  mastery() {
    const g = this.G, P = g.progress, on = P.onKill.bind(P); this.mk = store.get('pu_mastery', {});
    P.onKill = (e, info, wid) => {
      on(e, info, wid); if (!P.on || !wid || !WBY[wid]) return;
      const before = this.level(wid); this.mk[wid] = (this.mk[wid] || 0) + 1; if (!this._mkT) this._mkT = setTimeout(() => { this._mkT = 0; store.set('pu_mastery', this.mk); }, 2000);   // se guarda cada 2 s, no en cada baja
      const after = this.level(wid); if (after > before) { g.ui.toast('MAESTRÍA · ' + WBY[wid].name + ' NIVEL ' + after, 2.2, 'Nuevo color: ' + MCOLORS[after].name + ' (Ajustes › Más opciones › Maestría)'); g.audio.play('pickup'); }
    };
    const W = g.weapons, ap = W.applySkin.bind(W); W.applySkin = () => { ap(); this.applyMastery(); }; this.applyMastery();
  }
  level(wid) { const n = this.mk[wid] || 0; let l = 0; for (const t of MASTERY_AT) if (n >= t) l++; return l; }
  applyMastery() {
    const g = this.G, W = g.weapons, S = g.settings, MC = S.mColor || {};
    for (const h of W.w) for (const id in h.meshes) {
      const m = h.meshes[id], col = MCOLORS.find((c) => c.id === MC[id]); const want = col && col.c && this.level(id) >= MCOLORS.indexOf(col);
      if (!want) { if (m.userData.mMat) { m.material = W.wMat; } continue; }
      if (!m.userData.mMat) m.userData.mMat = W.wMat.clone(); m.userData.mMat.color.set(col.c); m.userData.mMat.metalness = 0.85; m.userData.mMat.roughness = 0.3; m.material = m.userData.mMat;
    }
  }
  masteryMenu() {
    const g = this.G, S = g.settings; S.mColor = S.mColor || {};
    const items = WEAPONS.map((W) => ({ label: () => { const l = this.level(W.id), c = MCOLORS.find((x) => x.id === S.mColor[W.id]) || MCOLORS[0]; return W.name + ' · NV ' + l + ' · ' + c.name; },
      onClick: () => { const l = this.level(W.id), opts = MCOLORS.slice(0, l + 1); S.mColor[W.id] = cyc(opts.map((o) => o.id), S.mColor[W.id] || 'std'); g.saveSettings(); this.applyMastery(); } }));
    items.push({ label: 'VOLVER', onClick: () => g.ui.pop() });
    const lines = WEAPONS.map((W) => { const n = this.mk[W.id] || 0, l = this.level(W.id), nx = MASTERY_AT[l]; return { t: W.name + ': ' + n + ' bajas · nivel ' + l + (nx ? ' (siguiente a las ' + nx + ')' : ' (máximo)'), cls: 'small' }; });
    lines.unshift({ t: 'Cada arma sube de nivel con las bajas que haces con ella. Cada nivel desbloquea un color para esa arma: toca el arma para cambiarlo.', cls: 'small' });
    return { title: 'MAESTRÍA POR ARMA', grid: true, lines, items };
  }

  /* ════════ 94 · modo fiesta ════════ */
  party() {
    const g = this.G; this.P = g.party = { on: false, players: store.get('pu_party', []), cur: 0, round: 1, results: [] };
    if (!this.P.players.length) this.P.players = ['JUGADOR 1', 'JUGADOR 2'];
  }
  partyMenu() {
    const g = this.G, P = this.P, vr = g.renderer.xr.isPresenting, S = g.settings, back = { label: 'VOLVER', onClick: () => g.ui.pop() };
    const save = () => store.set('pu_party', P.players);
    return { title: 'MODO FIESTA', grid: true,
      lines: [{ t: 'Varios se turnan el visor (o el teléfono, o la compu). Cada quien juega una partida; al final sale la tabla del grupo.', cls: 'small' }, { t: () => 'Jugadores (' + P.players.length + '): ' + P.players.join(' · '), cls: 'small' }, { t: () => 'Tiempo por turno: ' + (S.turnMin ? S.turnMin + ' min' : 'sin límite (hasta que caigas)'), cls: 'small' }],
      items: [
        { label: 'EMPEZAR FIESTA', primary: true, onClick: () => { P.on = true; P.cur = 0; P.round = 1; P.results = []; this.nextTurn(); } },
        { label: 'AGREGAR JUGADOR', onClick: () => { if (P.players.length >= 12) return; let n = 'JUGADOR ' + (P.players.length + 1); if (!vr) { const r = prompt('Nombre del jugador', n); if (r === null) return; n = cleanName(r); } P.players.push(n); save(); g.ui.refresh(); } },
        { label: 'QUITAR EL ÚLTIMO', onClick: () => { if (P.players.length > 1) { P.players.pop(); save(); g.ui.refresh(); } } },
        { label: 'CAMBIAR NOMBRES', vr: false, onClick: () => { P.players = P.players.map((n, i) => { const r = prompt('Nombre del jugador ' + (i + 1), n); return r === null ? n : cleanName(r); }); save(); g.ui.refresh(); } },
        { label: () => 'Tiempo por turno  ' + (S.turnMin ? S.turnMin + ' MIN' : 'SIN LÍMITE'), onClick: () => { S.turnMin = cyc([0, 2, 3, 5], S.turnMin); g.saveSettings(); }, dec: () => { S.turnMin = cyc([0, 2, 3, 5], S.turnMin, -1); g.saveSettings(); }, inc: () => { S.turnMin = cyc([0, 2, 3, 5], S.turnMin); g.saveSettings(); } },
        ...(P.results.length ? [{ label: 'TABLA DEL GRUPO', onClick: () => g.ui.push(this.tableMenu()) }] : []), back] };
  }
  startRun(o = {}) {
    const g = this.G; g.ui.hideMenu(); document.body.classList.remove('covermenu');
    if (g.renderer.xr.isPresenting) g.newGame({ noTut: true, ...o }); else if (g.isPhone || g.touch) g.startPhone({ noTut: true, ...o }); else g.startPC({ noTut: true, ...o });
  }
  nextTurn() {
    const g = this.G, P = this.P, name = P.players[P.cur];
    this.startRun(); setTimeout(() => { g.ui.toast('TURNO DE ' + name, 2.6, 'Ronda ' + P.round + ' · jugador ' + (P.cur + 1) + ' de ' + P.players.length); this.sub('Turno de ' + name, 3); }, 400);
  }
  tableMenu(final = false) {
    const g = this.G, P = this.P, best = {};
    for (const r of P.results) if (!best[r.n] || r.s > best[r.n].s) best[r.n] = r;
    const rows = Object.values(best).sort((a, b) => b.s - a.s), medal = ['🥇', '🥈', '🥉'];
    const lines = rows.length ? rows.map((r, i) => ({ t: (medal[i] || (i + 1) + '.') + '  ' + r.n + '  ·  ' + fmt(r.s) + ' pts  ·  oleada ' + r.w + '  ·  ' + r.k + ' bajas  ·  rango ' + r.r, cls: i === 0 ? 'big' : '' })) : [{ t: 'Todavía nadie ha jugado.', cls: 'small' }];
    lines.push({ t: 'Partidas jugadas: ' + P.results.length + ' · ronda ' + P.round, cls: 'small' });
    const items = final ? [{ label: 'OTRA RONDA', primary: true, onClick: () => { P.round++; P.cur = 0; this.nextTurn(); } }, { label: 'TERMINAR FIESTA', onClick: () => { P.on = false; g.toMenu(); } }] : [{ label: 'VOLVER', onClick: () => g.ui.pop() }];
    return { title: final ? 'TABLA DEL GRUPO · RONDA ' + P.round : 'TABLA DEL GRUPO', lines, items, primary: items[0].onClick };
  }

  /* ════════ 100 · descansos y turnos ════════ */
  breaks() {
    const g = this.G; g.breaks = { next: () => Math.max(0, (g.settings.breakMin || 0) * 60 - this.breakAcc), turnLeft: () => (g.settings.turnMin ? g.settings.turnMin * 60 - this.turnT : Infinity) };
  }
  breakMenu() {
    const g = this.G, m = Math.round(this.breakAcc / 60);
    return { title: 'HORA DE UN DESCANSO', lines: ['Llevas ' + m + ' minutos jugando.', { t: 'Quítate el visor unos minutos, parpadea, toma agua y mira algo lejano. La partida te espera aquí.', cls: 'small' }],
      primary: () => g.resume(), items: [{ label: 'SEGUIR JUGANDO', primary: true, onClick: () => g.resume() }, { label: 'SALIR AL MENÚ', onClick: () => g.toMenu() }] };
  }
  onRunStart() { this.runId++; this.turnT = 0; this.turnWarn = 0; this.G.turnOver = false; }

  /* ════════ 77 / 78 · eco por arena y sonidos tapados ════════ */
  sound() {
    const g = this.G, A = g.audio, out = A._out.bind(A), v = new THREE.Vector3(), hit = {};
    const REV = { patio: [1.9, 2.6, 0.55], azotea: [0.9, 3.4, 0.25], estacionamiento: [3.4, 1.8, 0.9], tianguis: [1.3, 3.0, 0.4], ferroviario: [2.6, 2.0, 0.7], subestacion: [2.2, 2.4, 0.6] };
    this.rev = REV[ARENA.id] || REV.patio;
    A._out = (opt) => {
      const d = out(opt); if (d === A.sfx || !A.ctx) return d;
      try {
        if (g.settings.occl !== false && g.state === 'playing' && opt.pos) {                     // 78: un muro o contenedor entre tú y el sonido lo tapa (filtro de graves)
          v.copy(opt.pos).sub(g.head); const L = v.length();
          if (L > 1.5 && L < 60) { v.divideScalar(L); const tH = g.world.raycast(g.head, v, L - 0.6, hit); if (tH >= 0) { const f = A.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650; f.Q.value = 0.4; d.disconnect(); d.connect(f); f.connect(A.sfx); } }
        }
        if (A.rev && this.rev[2] > 0.3) { const s = A.ctx.createGain(); s.gain.value = (this.rev[2] - 0.3) * 0.35; d.connect(s); s.connect(A.rev); }   // 77: los lugares cerrados mandan más sonido al eco
      } catch (e) { /* el sonido sigue sin filtro */ }
      return d;
    };
  }
  arenaReverb() {
    const A = this.G.audio; if (!A.ok || !A.rev || this.audioDone) return; this.audioDone = true;
    const c = A.ctx, [secs, pw, wet] = this.rev, len = Math.floor(c.sampleRate * secs), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const n = Math.random() * 2 - 1; lp = ARENA.id === 'tianguis' ? lp * 0.6 + n * 0.4 : n; d[i] = lp * Math.pow(1 - i / len, pw) * (ARENA.id === 'ferroviario' && i % 2205 < 40 ? 1.8 : 1); } }
    try { A.rev.buffer = ir; A.revGain.gain.value = 0.35 + wet * 0.35; } catch (e) { this.G.report('eco de la arena', e); }
  }

  /* ════════ 80 · daltonismo ════════ */
  colorblind() {
    const g = this.G, F = g.fx, wrap = (name, idx) => { const f = F[name].bind(F); F[name] = (...a) => { const m = CB[g.settings.cb]; if (m && Array.isArray(a[idx])) a[idx] = m(...a[idx]); return f(...a); }; };
    wrap('mark', 4); wrap('ring', 3); wrap('flare', 2);
  }

  /* ════════ 58 · frecuencia del visor ════════ */
  vrHooks() {
    const g = this.G; g.renderer.xr.addEventListener('sessionstart', () => { this.applyHz(); });
  }
  applyHz() {
    const g = this.G, s = g.renderer.xr.getSession && g.renderer.xr.getSession(), hz = g.settings.hz; if (!s || !hz || !s.updateTargetFrameRate) return;
    const sup = s.supportedFrameRates ? [...s.supportedFrameRates] : []; const want = sup.length ? sup.reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a), sup[0]) : hz;
    s.updateTargetFrameRate(want).then(() => g.ui.toast('VISOR A ' + Math.round(s.frameRate || want) + ' Hz', 1.6)).catch((e) => g.ui.toast('NO SE PUDO CAMBIAR A ' + hz + ' Hz', 1.6, String(e && e.message || e)));
  }

  /* ════════ 92 · giroscopio del teléfono ════════ */
  async gyroOn(on) {
    const g = this.G, S = g.settings;
    if (on && typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) { try { const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') { g.ui.toast('SIN PERMISO DEL GIROSCOPIO', 1.8); S.gyro = false; return; } } catch (e) { S.gyro = false; return; } }
    S.gyro = !!on; g.saveSettings();
    if (on && !this.gyroL) { this.gyro = { x: 0, y: 0 }; this.gyroL = (ev) => { const r = ev.rotationRate; if (!r) return; const dt = (ev.interval > 1 ? ev.interval / 1000 : ev.interval) || 0.016; this.gyro.x += (r.beta || 0) * dt; this.gyro.y += (r.gamma || 0) * dt; this.gyro.z = (this.gyro.z || 0) + (r.alpha || 0) * dt; }; addEventListener('devicemotion', this.gyroL); }
    if (!on && this.gyroL) { removeEventListener('devicemotion', this.gyroL); this.gyroL = null; }
  }

  /* ════════ por cuadro ════════ */
  preTick(rdt, s) {
    const g = this.G, S = g.settings;
    if (S.gyro && this.gyro && g.touch && g.state === 'playing') {               // 92: girar el teléfono apunta (grados acumulados desde el último cuadro)
      const ang = (screen.orientation && screen.orientation.angle) || (typeof window.orientation === 'number' ? window.orientation : 90), sg = ang === 270 || ang === -90 ? -1 : 1, inv = S.gyroInv ? -1 : 1, k = (Math.PI / 180) * (S.gyroSens || 1);
      const yaw = -this.gyro.x * sg * k, pitch = -this.gyro.y * sg * k * inv;
      s.lookDX = (s.lookDX || 0) - yaw / (S.sens || 0.004); s.lookDY = (s.lookDY || 0) + pitch / (S.sensY || S.sens || 0.004);
    }
    if (this.gyro) this.gyro.x = this.gyro.y = this.gyro.z = 0;
  }
  update(rdt, gdt, s) {
    const g = this.G, S = g.settings, playing = g.state === 'playing', vr = g.renderer.xr.isPresenting;
    if (!this.audioDone && g.audio.ok) this.arenaReverb();
    // 82: campo de visión en PC (el visor usa el de las lentes)
    if (!vr && g.state !== 'menu' && g.state !== 'photo') { const want = g.zoomFov || S.fov || 75; if (Math.abs(g.camera.fov - want) > 0.05) { g.camera.fov = g.zoomFov ? want : g.camera.fov + (want - g.camera.fov) * Math.min(1, rdt * 14); g.camera.updateProjectionMatrix(); } }
    else if (!vr && g.state === 'menu' && g.camera.fov !== 75) { g.camera.fov = 75; g.camera.updateProjectionMatrix(); }
    // 100: descanso y turno
    if (playing && !this.perfTest) {
      this.breakAcc += rdt; this.turnT += rdt;
      if (S.breakMin && this.breakAcc >= S.breakMin * 60 && (g.waves.phase !== 'fight' || this.breakAcc >= S.breakMin * 60 + 90)) { this.breakAcc = 0; g.pause(); g.ui.showMenu(this.breakMenu()); this.sub('Hora de un descanso', 3); }
      if (S.turnMin && !g.turnOver) {
        const left = S.turnMin * 60 - this.turnT;
        [60, 30, 10].forEach((w, i) => { if (left <= w && left > 0 && this.turnWarn < i + 1 && S.turnMin * 60 > w) { this.turnWarn = i + 1; g.ui.hint('Quedan ' + w + ' s de tu turno', 2.5); } });
        if (left <= 0) { g.turnOver = true; g.ui.toast('¡SE ACABÓ TU TURNO!', 2.4, 'Pasa el visor al siguiente'); g.gameOver(); }
      }
    }
    if (g.state === 'menu') this.breakAcc = Math.max(0, this.breakAcc - rdt * 2);       // estar en el menú cuenta como descanso
    const showT = S.turnMin && (playing || g.state === 'paused' || g.state === 'upgrade') && !vr;
    this.turnEl.classList.toggle('on', !!showT); if (showT) { const left = Math.max(0, S.turnMin * 60 - this.turnT); this.turnEl.textContent = '⏱ ' + mmss(left); this.turnEl.classList.toggle('low', left < 30); }
    // 90: prueba de rendimiento
    if (this.perfTest) this.perfStep(rdt);
  }

  /* ════════ fin de partida: fiesta, maestría, tarjeta, marcador en línea ════════ */
  endHook(win, f, lines, items) {
    const g = this.G, P = this.P, S = g.score;
    if (g.turnOver) lines.splice(1, 0, { t: 'Se acabó el tiempo de tu turno (' + g.settings.turnMin + ' min).', cls: 'warn' });
    if (P.on && this.recordedRun !== this.runId) {
      this.recordedRun = this.runId; P.results.push({ n: P.players[P.cur], s: Math.round(S.value), w: g.wave, k: S.kills, r: f.rank });
    }
    if (P.on) {
      const last = P.cur >= P.players.length - 1, nextName = P.players[(P.cur + 1) % P.players.length];
      lines.unshift({ t: 'FIESTA · turno de ' + P.players[P.cur] + ' · ronda ' + P.round, cls: 'small' });
      items.length = 0;
      items.push(last ? { label: 'VER TABLA DEL GRUPO', primary: true, onClick: () => { g.ui.showMenu(this.tableMenu(true)); } } : { label: 'SIGUIENTE: ' + nextName, primary: true, onClick: () => { P.cur++; this.nextTurn(); } });
      items.push({ label: 'TABLA DEL GRUPO', onClick: () => g.ui.push(this.tableMenu()) }, { label: 'TERMINAR FIESTA', onClick: () => { P.on = false; g.toMenu(); } });
      return;
    }
    if (!g.demo) items.push({ label: 'TARJETA DE RESULTADO', vr: false, onClick: () => g.capture.card(win, f) });
    if (!g.demo && g.settings.lbUrl && this.lbSent !== this.runId) { this.lbSent = this.runId; this.lbSubmit({ n: cleanName(g.settings.initials), s: Math.round(S.value), w: g.wave, a: ARENA.short, r: f.rank, m: f.mode }); }
    if (g.settings.lbUrl) items.push({ label: 'MARCADOR EN LÍNEA', onClick: () => this.lbMenu() });
  }

  /* ════════ 99 · créditos · 62 · jefe secreto · escena final ════════ */
  onVictory(showEnd) {
    const g = this.G, vr = g.renderer.xr.isPresenting;
    try { g.gfx && g.gfx.fireworks(10); } catch (e) { g.report('fuegos artificiales', e); }
    if (g.demo || g.rush || g.gallery || g.endless || this.P.on) { showEnd(); return; }
    const secret = !g.secretDone && (g.continues || 0) === 0 && g.enemies.hasBoss && g.enemies.hasBoss('omega');
    if (secret) {
      g.ui.showMenu({ title: 'SEÑAL DESCONOCIDA', lines: ['CENTRAL: ¡Espera! Ganaste sin caer ni una vez y eso despertó algo.', { t: 'El eco de OMEGA viene hacia el patio. Es más fuerte que todo lo anterior. Si lo derrotas, ganas 10,000 puntos extra.', cls: 'small' }],
        items: [{ label: 'ENFRENTAR A OMEGA', primary: true, onClick: () => this.secretBoss() }, { label: 'TERMINAR AQUÍ', onClick: () => { g.secretDone = true; this.finale(showEnd); } }], primary: () => this.secretBoss() });
      this.sub('Señal desconocida', 3, 'CENTRAL'); return;
    }
    this.finale(showEnd);
  }
  secretBoss() {
    const g = this.G, W = g.waves; g.secretDone = true; g.ui.hideMenu(); g.state = 'playing'; g.timeScale = 1;
    W.finished = false; W.bossQ = ['omega']; W.queue = ['boss']; W.total = 1; W.bossWave = true; W.phase = 'intro'; W.t = 3; W.spawnT = 0; W.secret = true; try { g.enemies.prewarm([], 'omega'); } catch (e) { g.report('jefe secreto', e); }
    g.audio.setMusic('combat', 1.2); g.atmos.setTime && g.atmos.setTime(0.95); g.ui.toast('OMEGA', 3, 'Jefe secreto'); g.voice.say('Jefe secreto. Omega', { urgent: true });
    if (!g.renderer.xr.isPresenting && !g.touch) g.input.lock();
  }
  finale(showEnd) {
    const g = this.G, vr = g.renderer.xr.isPresenting, lines = [...FINAL];
    if (g.secretWon) lines.push('CENTRAL: Y OMEGA… ya no está. Esta vez de verdad.');
    let i = 0; const next = () => { if (i < lines.length) { g.ui.hint(lines[i], 3.2); this.sub(lines[i].replace(/^CENTRAL: /, ''), 3.2, 'CENTRAL'); i++; this.finT = setTimeout(next, 3300); } };
    next(); this.credits(showEnd, vr);
  }
  credits(done, vr) {
    const g = this.G;
    const roll = ['PATIO URBANO VR', 'Asalto Nocturno', '', 'Graficación · Actividad 3.7', 'Instituto Tecnológico de Pachuca', '', 'EQUIPO', ...TEAM.map(([n, c]) => n + '  ·  ' + c), '', 'Hecho con Three.js, cannon-es y WebXR', '', '¡Gracias por jugar!'];
    if (vr) { g.ui.showMenu({ title: 'CRÉDITOS', lines: roll.filter(Boolean).map((t, i) => ({ t, cls: i < 2 ? 'big' : '' })), items: [{ label: 'CONTINUAR', primary: true, onClick: done }], primary: done }); return; }
    const el = this.credEl; el.innerHTML = '<div class="roll">' + roll.map((t, i) => (i === 0 ? '<h1>' : i === 1 ? '<h2>' : t === 'EQUIPO' ? '<h3>' : '<p>') + (t || '&nbsp;') + (i === 0 ? '</h1>' : i === 1 ? '</h2>' : t === 'EQUIPO' ? '</h3>' : '</p>')).join('') + '</div><small>Clic o toca para saltar</small>';
    el.classList.remove('hidden'); void el.offsetWidth; el.classList.add('go');
    let fin = false; const end = () => { if (fin) return; fin = true; el.classList.add('hidden'); el.classList.remove('go'); el.onclick = null; clearTimeout(this.credT); done(); };
    el.onclick = end; this.credT = setTimeout(end, 14000);
  }

  /* ════════ 87 · marcador en línea ════════ */
  async lbSubmit(e) {
    const url = this.G.settings.lbUrl; if (!url) return;
    try { await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...e, v: this.G.VERSION || '' }) }); } catch (er) { this.G.errLog.add('marcador en línea', 'no se pudo enviar: ' + (er.message || er)); }
  }
  async lbMenu() {
    const g = this.G, url = g.settings.lbUrl, back = { label: 'VOLVER', onClick: () => g.ui.pop() };
    g.ui.push({ title: 'MARCADOR EN LÍNEA', lines: [{ t: 'Cargando…', cls: 'small' }], items: [back] });
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'arena=' + encodeURIComponent(ARENA.short)), L = (await r.json()).top || [];
      g.ui.pop(); g.ui.push({ title: 'MARCADOR EN LÍNEA · ' + ARENA.short, lines: L.length ? L.slice(0, 10).map((x, i) => ({ t: (i + 1) + '. ' + cleanName(x.n) + ' · ' + fmt(+x.s || 0) + ' pts · oleada ' + (+x.w || 0), cls: i === 0 ? 'big' : '' })) : [{ t: 'Todavía no hay puntajes en esta arena.', cls: 'small' }], items: [back] });
    } catch (e) { g.ui.pop(); g.ui.push({ title: 'MARCADOR EN LÍNEA', lines: [{ t: 'No se pudo cargar el marcador: ' + (e.message || e), cls: 'warn' }], items: [back] }); }
  }

  /* ════════ 90 · prueba de rendimiento (60 s) ════════ */
  startPerfTest() {
    const g = this.G; this.perfTest = { t: 0, f: [], god: g.godMode, last: performance.now() }; g.godMode = true;
    g.ui.hideMenu(); document.body.classList.remove('covermenu');
    if (!g.renderer.xr.isPresenting) { document.getElementById('cover').classList.add('gone'); }
    g.startDemo({ wave: 12 }); g.ui.toast('PRUEBA DE RENDIMIENTO', 2.5, '60 segundos con oleada fuerte · no hace falta jugar');
  }
  perfStep() {
    const g = this.G, T = this.perfTest, now = performance.now(), dt = (now - T.last) / 1000; T.last = now;
    if (dt > 0 && dt < 0.5) { T.f.push(dt); T.t += dt; }
    if (g.state !== 'playing' && g.state !== 'upgrade' && g.state !== 'paused') { this.endPerf(); return; }
    if (g.state === 'upgrade') { try { const it = g.ui.menu && g.ui.menu.items && g.ui.menu.items[0]; if (it && it.onClick) it.onClick(); } catch (e) { /* sigue */ } }
    if (T.t >= 60) this.endPerf();
  }
  endPerf() {
    const g = this.G, T = this.perfTest; this.perfTest = null; g.godMode = T.god;
    const f = T.f.slice(5).sort((a, b) => a - b), n = f.length || 1, avg = f.reduce((a, b) => a + b, 0) / n, p99 = f[Math.floor(n * 0.99)] || avg, fps = 1 / avg, low = 1 / p99;
    const vr = g.renderer.xr.isPresenting, ses = vr && g.renderer.xr.getSession(), hz = (ses && ses.frameRate) || 72, target = vr ? hz : g.touch ? 30 : 50;
    let rec, apply, why;
    if (fps >= target * 0.97 && low >= target * 0.7) { rec = 'ALTA'; why = 'Tu equipo aguanta todo al máximo.'; apply = () => g.setQuality('alta'); }
    else if (fps >= target * 0.8) { rec = 'PERSONAL (sombras medias, partículas medias)'; why = 'Casi llega: con sombras y partículas medias se mantiene fluido.'; apply = () => { Object.assign(g.settings, { quality: 'personal', shadows: 'media', particles: 'mid' }); g.applyGfx(); }; }
    else { rec = 'BAJA'; why = 'Va lento con todo encendido: BAJA quita sombras, clima y reflejos.'; apply = () => g.setQuality('baja'); }
    g.toMenu();
    const def = { title: 'RESULTADO DE LA PRUEBA', lines: [{ t: Math.round(fps) + ' FPS en promedio · ' + Math.round(low) + ' FPS en los peores momentos', cls: 'big' }, 'Meta: ' + target + ' FPS' + (vr ? ' (frecuencia del visor)' : '') + ' · calidad probada: ' + String(g.settings.quality).toUpperCase(), 'Recomendación: ' + rec, { t: why + ' La calidad no cambia sola: solo si eliges APLICAR.', cls: 'small' }],
      items: [{ label: 'APLICAR', primary: true, onClick: () => { apply(); g.ui.toast('CALIDAD: ' + rec.split(' ')[0], 1.8); this.closeMenu(); } }, { label: 'DEJAR COMO ESTÁ', onClick: () => this.closeMenu() }] };
    if (vr) g.ui.push(def); else { g.ui.showMenu(def); document.body.classList.add('covermenu'); }
  }
  closeMenu() { const g = this.G; if (g.renderer.xr.isPresenting) g.ui.pop(); else { g.ui.hideMenu(); document.body.classList.remove('covermenu'); g.updateCover && g.updateCover(); } }

  /* ════════ menú MÁS OPCIONES (dentro de Ajustes) ════════ */
  settingsMenu() {
    const g = this.G, S = g.settings, vr = g.renderer.xr.isPresenting, phone = g.touch || g.isPhone, sv = () => { g.saveSettings(); this.applyHud(); }, a = [];
    const tog = (k, lbl, after) => ({ label: () => lbl + '  ' + (S[k] ? 'SÍ' : 'NO'), onClick: () => { S[k] = !S[k]; sv(); if (after) after(S[k]); } });
    a.push(tog('subs', 'Subtítulos de avisos'));
    a.push({ label: () => 'Colores para daltonismo  ' + ({ no: 'NO', 'rojo-verde': 'ROJO-VERDE', 'azul-amarillo': 'AZUL-AMARILLO' }[S.cb]), onClick: () => { S.cb = cyc(['no', 'rojo-verde', 'azul-amarillo'], S.cb); sv(); } });
    a.push({ label: () => 'Tema de temporada  ' + ({ auto: 'AUTOMÁTICO', no: 'NO' }[S.season] || S.season.toUpperCase()), onClick: () => { S.season = cyc(['auto', 'no', 'navidad', 'muertos', 'patrias'], S.season); sv(); try { g.gfx.season(); } catch (e) { g.report('temporada', e); } } });
    a.push({ label: () => 'Aviso de descanso  ' + (S.breakMin ? 'CADA ' + S.breakMin + ' MIN' : 'NO'), onClick: () => { S.breakMin = cyc([0, 20, 30, 45], S.breakMin); sv(); } });
    a.push({ label: () => 'Tiempo por turno  ' + (S.turnMin ? S.turnMin + ' MIN' : 'SIN LÍMITE'), onClick: () => { S.turnMin = cyc([0, 2, 3, 5], S.turnMin); sv(); } });
    a.push({ label: () => 'Sonidos tapados por muros  ' + (S.occl !== false ? 'SÍ' : 'NO'), onClick: () => { S.occl = S.occl === false; sv(); } });
    if (!vr && !phone) {
      a.push({ label: () => 'Campo de visión  ' + S.fov + '°', dec: () => { S.fov = clamp(S.fov - 5, 60, 110); sv(); }, inc: () => { S.fov = clamp(S.fov + 5, 60, 110); sv(); }, onClick: () => { S.fov = S.fov >= 110 ? 60 : S.fov + 5; sv(); } });
      a.push({ label: () => 'Mira  ' + S.xhair.toUpperCase(), onClick: () => { S.xhair = cyc(['cruz', 'punto', 'circulo', 'no'], S.xhair); sv(); } });
      a.push({ label: () => 'Color de la mira  ' + ({ '#ffffff': 'BLANCO', '#4dff88': 'VERDE', '#ffe14d': 'AMARILLO', '#ff4df0': 'ROSA', '#4dd8ff': 'AZUL' }[S.xcolor] || S.xcolor), onClick: () => { S.xcolor = cyc(['#ffffff', '#4dff88', '#ffe14d', '#ff4df0', '#4dd8ff'], S.xcolor); sv(); } });
      a.push(tog('post', 'Brillo y color de cine (solo ALTA)'));
      a.push(tog('ao', 'Sombras de contacto (solo ALTA)'));
      a.push(tog('rec', 'Guardar los últimos 30 s (F8)', (on) => { try { g.capture.recorder(on); } catch (e) { g.report('grabación', e); } }));
    }
    if (phone) {
      a.push(tog('arPhone', 'Realidad aumentada (Android, prueba)', () => { if (g.refreshAR) g.refreshAR(); }));
      a.push({ label: () => 'Apuntar con giroscopio  ' + (S.gyro ? 'SÍ' : 'NO'), onClick: () => this.gyroOn(!S.gyro) });
      if (S.gyro) { a.push({ label: () => 'Sensibilidad del giroscopio  ' + Math.round(S.gyroSens * 100) + '%', dec: () => { S.gyroSens = clamp(Math.round((S.gyroSens - 0.1) * 10) / 10, 0.3, 2.5); sv(); }, inc: () => { S.gyroSens = clamp(Math.round((S.gyroSens + 0.1) * 10) / 10, 0.3, 2.5); sv(); } }, tog('gyroInv', 'Invertir giroscopio vertical')); }
    }
    if (vr || navigator.xr) {
      a.push({ label: () => 'Frecuencia del visor  ' + (S.hz ? S.hz + ' Hz' : 'LA DEL VISOR'), onClick: () => { S.hz = cyc([0, 72, 90, 120], S.hz); sv(); this.applyHz(); } });
      a.push(tog('oneHand', 'VR con una sola mano'));
    }
    a.push({ label: 'MAESTRÍA POR ARMA', onClick: () => g.ui.push(this.masteryMenu()) });
    a.push({ label: 'MODO FIESTA', onClick: () => g.ui.push(this.partyMenu()) });
    a.push({ label: 'PRUEBA DE RENDIMIENTO (60 s)', onClick: () => this.startPerfTest() });
    a.push({ label: () => 'ERRORES  (' + g.errLog.list.length + ')', onClick: () => g.ui.push(this.errorsMenu()) });
    if (!vr) a.push({ label: () => 'Marcador en línea  ' + (S.lbUrl ? 'CONECTADO' : 'NO'), onClick: () => { const r = prompt('Dirección de tu marcador (Apps Script de Google, ver tools/marcador.gs). Déjala vacía para apagarlo.', S.lbUrl || ''); if (r === null) return; S.lbUrl = /^https:\/\/script\.google\.com\//.test(r.trim()) ? r.trim() : ''; sv(); if (r.trim() && !S.lbUrl) g.ui.toast('DIRECCIÓN NO VÁLIDA', 1.8, 'Debe empezar con https://script.google.com/'); } });
    a.push({ label: 'VOLVER', onClick: () => g.ui.pop() });
    return { title: 'MÁS OPCIONES', grid: true, lines: [{ t: 'Subtítulos, colores, descansos, turnos, fiesta, maestría y herramientas. Todo se guarda en este navegador.', cls: 'small' }], items: a, foot: vr ? 'Y para volver' : 'Esc para volver' };
  }
}
