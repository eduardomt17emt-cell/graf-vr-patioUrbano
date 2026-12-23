// progress.js — logros con insignia y tabla de mejores puntuaciones (top 10 por modo: normal e infinito).
// Todo se guarda en este navegador (localStorage). En el modo demostración no se guarda nada.
const TOP = 'patioUrbanoVR_top10', ACH = 'patioUrbanoVR_logros';

// g = texto de la insignia · c = color · cat = categoría
export const ACHIEVEMENTS = [
  { id: 'first', g: '1', c: '#7fe9ff', title: 'Primera baja', desc: 'Elimina a tu primer enemigo.' },
  { id: 'k100', g: '100', c: '#7fe9ff', title: 'Cazador', desc: '100 bajas en total (entre todas tus partidas).' },
  { id: 'k1000', g: '1K', c: '#c77dff', title: 'Exterminador', desc: '1000 bajas en total.' },
  { id: 'titan', g: 'T', c: '#b06bff', title: 'Titán caído', desc: 'Vence al Titán.' },
  { id: 'goliat', g: 'G', c: '#ff8a3d', title: 'Gigante derribado', desc: 'Vence a Goliat.' },
  { id: 'matriarca', g: 'M', c: '#8dff5a', title: 'Reina destronada', desc: 'Vence a la Matriarca.' },
  { id: 'leviatan', g: 'L', c: '#38d4ff', title: 'Fin del Leviatán', desc: 'Vence al Leviatán.' },
  { id: 'cerbero', g: 'C', c: '#ff6a3d', title: 'Perro guardián', desc: 'Vence a Cérbero.' },
  { id: 'legion', g: 'LG', c: '#ff4fd0', title: 'Somos uno', desc: 'Vence a Legión.' },
  { id: 'fenix', g: 'F', c: '#ffb23a', title: 'Cenizas', desc: 'Vence al Fénix.' },
  { id: 'egg', g: '◯', c: '#ffd23a', title: 'Sin segunda vida', desc: 'Rompe el huevo del Fénix antes de que renazca.' },
  { id: 'kraken', g: 'K', c: '#46ff86', title: 'Al fondo del mar', desc: 'Vence al Kraken.' },
  { id: 'allbosses', g: '8', c: '#ffd23a', title: 'Coleccionista', desc: 'Vence a los 8 jefes (entre todas tus partidas).' },
  { id: 'minis', g: 'MJ', c: '#8dff3a', title: 'Mini pero matones', desc: 'Vence a los 11 mini jefes (entre todas tus partidas).' },
  { id: 'pulse5', g: 'PU', c: '#7fe9ff', title: 'Onda expansiva', desc: 'Elimina 5 enemigos con un solo PULSO.' },
  { id: 'rush', g: 'JS', c: '#ff7a1a', title: 'Sin respiro', desc: 'Termina el modo JEFES SEGUIDOS.' },
  { id: 'levinohit', g: 'L0', c: '#ffd23a', title: 'Intocable', desc: 'Vence al Leviatán sin recibir daño en esa oleada.' },
  { id: 'win', g: '20', c: '#ffb23a', title: 'Patio asegurado', desc: 'Gana las 20 oleadas.' },
  { id: 'endless', g: '25', c: '#ff4fd0', title: 'Sin final', desc: 'Llega a la oleada 25 en el modo infinito.' },
  { id: 'combo5', g: 'x5', c: '#ff7a1a', title: 'Imparable', desc: 'Alcanza el multiplicador ×5.' },
  { id: 'streak', g: '30', c: '#ff7a1a', title: 'Racha de 30', desc: 'Encadena 30 bajas en un mismo combo.' },
  { id: 'eagle', g: 'CR', c: '#ffe36a', title: 'Ojo de halcón', desc: '50 golpes críticos en una partida.' },
  { id: 'shotgun', g: 'E', c: '#ff9a3a', title: 'Escopetero', desc: '100 bajas con la escopeta.' },
  { id: 'ray', g: 'R', c: '#8fe9ff', title: 'Electricista', desc: '50 bajas con el arma de rayos.' },
  { id: 'thrower', g: 'B', c: '#6dff8d', title: 'Brazo de oro', desc: '25 bajas con objetos lanzados.' },
  { id: 'hoops', g: '3', c: '#ffb23a', title: 'Triple', desc: 'Encesta 3 canastas en una misma partida.' },
  { id: 'perfect', g: 'P', c: '#6dff8d', title: 'Sin un rasguño', desc: 'Supera una oleada (5 o más) sin recibir daño.' },
  { id: 'noshield', g: '10', c: '#7aa2ff', title: 'A pecho descubierto', desc: 'Llega a la oleada 10 sin elegir mejoras de escudo.' },
  { id: 'demolish', g: 'D', c: '#ff5a5a', title: 'Demoledor', desc: 'Destruye 5 autos (en total).' },
  { id: 'elites', g: 'É', c: '#ffd23a', title: 'Cazador de élites', desc: 'Elimina 25 enemigos élite (en total).' },
  { id: 'mechanic', g: 'T5', c: '#9fdcff', title: 'Mecánico', desc: 'Lleva una mejora del taller a nivel 5.' },
  { id: 'arsenal', g: 'A', c: '#ff9a3a', title: 'Arsenal completo', desc: 'Desbloquea las 5 armas en una partida.' },
  { id: 'rankS', g: 'S', c: '#ff7a1a', title: 'Rango S', desc: 'Termina una partida con rango S.' },
  { id: 'storm', g: 'Z', c: '#a77bff', title: 'Ojo de la tormenta', desc: 'Supera una oleada con tormenta o apagón.' },
  { id: 'daily', g: '3✓', c: '#7dffb0', title: 'Día redondo', desc: 'Completa las 3 misiones diarias de un mismo día.' },
  { id: 'hist1', g: 'C1', c: '#38d4ff', title: 'Operadora de guardia', desc: 'Termina el capítulo 1 del modo historia.' },
  { id: 'hist3', g: '★3', c: '#ffcf5a', title: 'Capítulo perfecto', desc: 'Gana las 3 estrellas de un capítulo en una sola vuelta.' },
  { id: 'chips', g: 'M', c: '#8fd0ff', title: 'Archivista', desc: 'Encuentra todos los chips de memoria del modo historia.' },
  { id: 'histfin', g: 'Ω', c: '#ff4d5e', title: 'Señal apagada', desc: 'Termina el modo historia y apaga a OMEGA.' },
  { id: 'hist7', g: '☀', c: '#ffb86b', title: 'Último turno', desc: 'Termina el epílogo AMANECER del modo historia.' },
  { id: 'topo', g: 'T', c: '#ffb020', title: 'Desenterrado', desc: 'Derriba a un TOPO mientras está en la superficie... o a la EXCAVADORA.' },
  // 5.3: élites nuevos, FURIA FINAL de los jefes y el diario del modo historia
  { id: 'gigante', g: 'G', c: '#d98cff', title: 'Matagigantes', desc: 'Derrota a un élite GIGANTE.' },
  { id: 'furia', g: '!', c: '#ff3a2a', title: 'Sangre fría', desc: 'Vence a un jefe en FURIA FINAL sin recibir daño durante la furia.' },
  { id: 'diario', g: '✎', c: '#ffe36a', title: 'Querido diario', desc: 'Completa todas las páginas del DIARIO DE LA OPERADORA en el modo historia.' },
  // 5.4
  { id: 'hist8', g: '8', c: '#46e0ff', title: 'Cazafantasmas', desc: 'Termina el capítulo extra SEÑAL FANTASMA.' },
  { id: 'hacker', g: '#', c: '#46ff8a', title: 'Acceso concedido', desc: 'Completa un objetivo de HACKEO.' },
  { id: 'bombardero', g: 'B', c: '#ff8c2a', title: 'Antiaéreo', desc: 'Derriba 10 BOMBARDEROS (entre todas tus partidas).' },
  { id: 'protector', g: 'P', c: '#46e0ff', title: 'Sin escudo', desc: 'Derriba a un PROTECTOR mientras cubre a 3 máquinas o más.' },
  { id: 'iman', g: 'M', c: '#ff4a4a', title: 'Polos opuestos', desc: 'Zafate del jalón de un IMÁN con el impulso.' },
  { id: 'espejo', g: 'E', c: '#d8ecff', title: 'Por la espalda', desc: 'Derrota a un ESPEJO con un tiro a su batería.' },
  { id: 'dorado', g: '$', c: '#ffd23a', title: 'Fiebre del oro', desc: 'Derriba a la máquina DORADA del evento CAZA DORADA.' },
  { id: 'furtivo', g: '?', c: '#a0a0d0', title: 'Te vi', desc: 'Derrota a un élite FURTIVO mientras está invisible.' },
];
export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
const BOSS_ACH = { 'TITÁN': 'titan', 'GOLIAT': 'goliat', 'MATRIARCA': 'matriarca', 'LEVIATÁN': 'leviatan', 'CÉRBERO': 'cerbero', 'LEGIÓN': 'legion', 'FÉNIX': 'fenix', 'KRAKEN': 'kraken' };
const ALL_BOSS_IDS = Object.values(BOSS_ACH), MINI_IDS = ['reina', 'asedio', 'alfa', 'centinela', 'excavadora', 'tejedora', 'tormenta', 'grua', 'escuadra', 'prisma', 'baluarte'];
export const MODES = { normal: 'NORMAL', infinito: 'INFINITO', jefes: 'JEFES SEGUIDOS' };

export class Progress {
  constructor(G) {
    this.G = G; this.top = { normal: [], infinito: [] }; this.got = {}; this.tot = {};
    try { const t = JSON.parse(localStorage.getItem(TOP) || 'null'); if (t) for (const m of Object.keys(MODES)) this.top[m] = Array.isArray(t[m]) ? t[m] : []; } catch (e) { /* sin almacenamiento */ }
    try { const a = JSON.parse(localStorage.getItem(ACH) || 'null'); if (a) { this.got = a.got || {}; this.tot = a.tot || {}; } } catch (e) { /* sin almacenamiento */ }
    this.resetRun();
  }
  get on() { return !this.G.demo; }
  save() { try { localStorage.setItem(ACH, JSON.stringify({ got: this.got, tot: this.tot })); } catch (e) { /* sin almacenamiento */ } }
  saveTop() { try { localStorage.setItem(TOP, JSON.stringify(this.top)); } catch (e) { /* sin almacenamiento */ } }
  resetRun() { this.run = { crits: 0, hoops: 0, shieldPick: false, bossT0: 0 }; }
  count() { return ACHIEVEMENTS.filter((a) => this.got[a.id]).length; }

  /* ───── logros ───── */
  unlock(id) {
    if (!this.on || this.got[id] || !ACH_BY_ID[id]) return false;
    this.got[id] = Date.now(); this.save(); const a = ACH_BY_ID[id];
    this.G.ui.achievement(a); this.G.audio.play('win', { vol: 0.45, pitch: 1.5 });
    const W = this.G.weapons, sk = W && W.skinsFor ? W.skinsFor(id) : []; if (sk.length) setTimeout(() => this.G.ui.hint('Nuevo color en APARIENCIA: ' + sk.join(' y '), 3), 2600);   // apariencia desbloqueada
    return true;
  }
  bump(k, n = 1) { if (!this.on) return 0; this.tot[k] = (this.tot[k] || 0) + n; this.save(); return this.tot[k]; }
  onKill(e, info, wid) {
    if (!this.on) return; const k = this.bump('kills'); if (this.G.missions) this.G.missions.ev('kill', { e, info, wid });
    this.unlock('first'); if (k >= 100) this.unlock('k100'); if (k >= 1000) this.unlock('k1000');
    if (info && info.kind === 'prop' && this.bump('thrown') >= 25) this.unlock('thrower');
    if (wid === 'shotgun' && this.bump('shotgun') >= 100) this.unlock('shotgun');
    if (wid === 'ray' && this.bump('ray') >= 50) this.unlock('ray');
    if (e.elite && this.bump('elites') >= 25) this.unlock('elites');
    if (e.elite === 'giant') this.unlock('gigante');
    if (e.type === 'bomber' && this.bump('bombers') >= 10) this.unlock('bombardero');
    if (e.type === 'warden' && e.prot && e.prot.length >= 3) this.unlock('protector');
    if (e.elite === 'stealth' && e.cloaked) this.unlock('furtivo');
    if (e.type === 'espejo' && info && info.zone === 'bateria') this.unlock('espejo');               // 5.4
    if (e.type === 'boss' && e.kind && this.bump('bk_' + e.kind) === 1) { const G = this.G, t = e.title || 'JEFE'; setTimeout(() => { if (G.state === 'playing' || G.state === 'upgrade') G.ui.toast('NUEVO EXPEDIENTE', 2.4, t + ' · léelo en HISTORIA › ARCHIVO'); }, 3800); }   // 5.4: EXPEDIENTES DE JEFES del archivo
    if (e.type === 'boss' && e.fury && this.G.stats && this.G.stats.taken - (e.furyT0 || 0) < 0.5) this.unlock('furia');
    if (e.type === 'boss') {
      const id = BOSS_ACH[e.title]; if (id) { this.unlock(id); this.tot['b_' + id] = 1; this.save(); if (ALL_BOSS_IDS.every((b) => this.tot['b_' + b] || this.got[b])) this.unlock('allbosses'); }
      if (id === 'leviatan' && this.G.player.stats.dmgTaken === this.G.waves.dmg0) this.unlock('levinohit');
    }
  }
  miniCount() { return MINI_IDS.filter((m) => this.tot['m_' + m]).length; }
  onMini(id) { if (!this.on) return; this.tot['m_' + id] = 1; this.save(); if (this.G.missions) this.G.missions.ev('mini'); if (MINI_IDS.every((m) => this.tot['m_' + m])) this.unlock('minis'); }
  onEgg() { if (this.on) this.unlock('egg'); }
  onPulse(kills) { if (this.on && kills >= 5) this.unlock('pulse5'); }
  onRush(done) { if (this.on && done) this.unlock('rush'); }
  onCombo(S) { if (!this.on) return; if (this.G.missions) this.G.missions.ev('combo', { mult: S.mult }); if (S.mult >= 5) this.unlock('combo5'); if (S.combo >= 30) this.unlock('streak'); }
  onCrit() { if (!this.on) return; if (this.G.missions) this.G.missions.ev('crit'); if (++this.run.crits >= 50) this.unlock('eagle'); }
  onHoop() { if (this.on && ++this.run.hoops >= 3) this.unlock('hoops'); }
  onPick(id) { if (id === 'shield' || id === 'sregen') this.run.shieldPick = true; }
  onWaveClear(n, perfect) {
    if (!this.on) return; if (this.G.rush) { if (this.G.missions) this.G.missions.ev('wave', { n: 0, perfect }); if (perfect && n >= 5) this.unlock('perfect'); return; }      // JEFES SEGUIDOS: solo cuenta 'sin daño'
    if (this.G.missions) this.G.missions.ev('wave', { n, perfect });
    if (perfect && n >= 5) this.unlock('perfect');
    if (n >= 10 && !this.run.shieldPick) this.unlock('noshield');
    if (n >= 25 && this.G.endless) this.unlock('endless');
    if (this.G.events && this.G.events.cur && /storm|blackout/.test(this.G.events.cur)) this.unlock('storm');
  }
  onCar() { if (!this.on) return; if (this.G.missions) this.G.missions.ev('car'); if (this.bump('cars') >= 5) this.unlock('demolish'); }
  onWorkshop(level) { if (level >= 5) this.unlock('mechanic'); }
  onUnlockAll() { this.unlock('arsenal'); }
  onRunEnd(win, rank) { if (!this.on) return; if (win) this.unlock('win'); if (rank === 'S') this.unlock('rankS'); }

  /* ───── tabla de puntuaciones ───── */
  // devuelve la posición (1 a 10) o 0 si no entró
  submit(mode, e) {
    if (!this.on || !(e.s > 0)) return 0; const L = this.top[mode] || (this.top[mode] = []);
    L.push(e); L.sort(mode === 'jefes' ? (a, b) => b.w - a.w || (a.t || 1e9) - (b.t || 1e9) || b.s - a.s : (a, b) => b.s - a.s || b.w - a.w); const pos = L.indexOf(e) + 1; L.length = Math.min(L.length, 10); this.saveTop();
    return pos <= 10 ? pos : 0;
  }
  rename(mode, e, name) { if (e) { e.n = name; this.saveTop(); } }
}
