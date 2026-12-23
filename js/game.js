// game.js — motor del juego: crea todos los módulos, maneja los estados (menú, jugando, pausa, mejoras, fin),
// el bucle principal, el arranque en PC / VR (Meta Quest 3), los menús, los ajustes y el modo demostración.
import * as THREE from 'three';
import { CFG, ARENAS, ARENA, chooseArena } from './config.js';
import { clamp, R } from './util.js';
import { FX } from './fx.js';
import { Physics } from './physics.js';
import { GameAudio } from './audio.js';
import { Voice } from './voice.js';
import { Tutorial } from './tutorial.js';
import { Missions, today } from './missions.js';
import { Input, ACTIONS, DEFAULT_KEYS, keyName } from './input.js';
import { Player } from './player.js';
import { Weapons } from './weapons.js';
import { Bolts } from './bolts.js';
import { Enemies } from './enemies.js';
import { Waves, FINAL_WAVE, setBossPicks, setBossForce, BOSS_ORDER, BOSS_ALT, RUSH, fmtT } from './waves.js';
import { MINI_DEMOS } from './minis.js';
import { Pickups } from './pickups.js';
import { Score } from './score.js';
import { UI } from './ui.js';
import { pickUpgrades, cardOf, BY_ID } from './upgrades.js';
import { Abilities } from './abilities.js';
import { RunStats, mmss } from './stats.js';
import { Progress, ACHIEVEMENTS, ACH_BY_ID, MODES } from './progress.js';
import { SKINS_W, SKINS_G } from './weapons.js';
import { Atmos } from './atmos.js';
import { WaveEvents, EVENTS } from './events.js';
import { Defenses, DEFS } from './defenses.js';
import { Destruct } from './destruct.js';
import { MixedReality } from './mr.js';
import { WEAPONS, WBY, WORKSHOP, shopInfo } from './arsenal.js';
import { fmt } from './hudutil.js';
import { Bestiary, BEASTS } from './bestiary.js';
import { MODS, MOD_BY, modMult, modNames, weekly as weeklyChallenge, weeklyBoard, weeklySubmit } from './mods.js';
import { Legacy } from './legacy.js';
import { Ghost } from './ghost.js';
import { Extras, EXTRA_DEF } from './extras.js';
import { Capture } from './capture.js';
import { Lab } from './lab.js';
import { GfxFx } from './gfxfx.js';
import { Play2 } from './play2.js';
import { Story } from './story.js';
import { Coop } from './coop.js';
import { encodeRun, decodeRun, pretty, clean as cleanCode, CODE_LEN, ALPHABET, codeStore, codeSave, newSeed } from './share.js';

const SKEY = 'patioUrbanoVR_ajustes', PENDING = 'patioUrbano.retoPendiente';
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _z = new THREE.Vector3();
const LETTERS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789';
const cleanIni = (v) => (String(v || '').toUpperCase().replace(/[^A-ZÑ0-9]/g, '') + '').slice(0, 3);
// Modo demostración: arranca directo en una oleada fuerte o contra un jefe, con mejoras ya puestas
export const DEMO_BOSSES = [
  { label: 'TITÁN · 5', wave: 5, boss: 'titan' }, { label: 'CÉRBERO · 5', wave: 5, boss: 'cerbero' }, { label: 'GOLIAT · 10', wave: 10, boss: 'goliat' }, { label: 'LEGIÓN · 10', wave: 10, boss: 'legion' },
  { label: 'MATRIARCA · 15', wave: 15, boss: 'matriarca' }, { label: 'FÉNIX · 15', wave: 15, boss: 'fenix' }, { label: 'LEVIATÁN · 20', wave: 20, boss: 'leviatan' }, { label: 'KRAKEN · 20', wave: 20, boss: 'kraken' },
  { label: 'MERCADER · 10', wave: 10, boss: 'mercader' }, { label: 'OMEGA · SECRETO', wave: 20, boss: 'omega' },
];
export const DEMOS = [
  { label: 'CAZA DORADA · OLEADA 8', wave: 8 }, { label: 'TORMENTA · OLEADA 12', wave: 12 }, { label: 'RONDA DE ÉLITES · OLEADA 14', wave: 14 },
  { label: 'RELÁMPAGO · OLEADA 13', wave: 13 }, { label: 'INFINITO · OLEADA 21', wave: 21, endless: true }, { label: 'DOS JEFES · OLEADA 30', wave: 30, endless: true },
];
const BKEY = 'patioUrbanoVR_jefes';
const DEMO_PICKS = ['dmg', 'rate', 'hp', 'shield', 'cool', 'pierce', 'regen', 'dmg', 'multi', 'drone', 'tough', 'arc', 'rate', 'aura', 'vamp', 'orbital', 'hp', 'boom'];

export function createGame(base) {
  const G = base, { renderer, scene, camera, rig } = G, params = new URLSearchParams(location.search);
  Object.assign(G, { head: new THREE.Vector3(0, CFG.EYE_H, CFG.START[1]), _v1: new THREE.Vector3(), time: 0, rtime: 0, timeScale: 1, state: 'menu', wave: 0, upgrades: {},
    cine: 0, godMode: params.has('god'), noLockNeeded: params.has('test') || navigator.webdriver === true, demo: false, srcE: null, fpsText: '', scrap: 0, hpMult: 1, enemyDmg: 1, scoreMultE: 1 });

  /* ───── protección: un error en una parte (un sonido, un enemigo, un efecto) no congela la partida ───── */
  const errSeen = new Map(); G.errors = 0;
  G.report = (where, e) => {
    G.errors++; const k = where + ':' + (e && e.message); const n = (errSeen.get(k) || 0) + 1; errSeen.set(k, n);
    if (n === 1 || n % 600 === 0) console.warn('[Patio Urbano] se ignoró un error en ' + where + (n > 1 ? ' (×' + n + ')' : '') + ':', e);
  };   // (va antes de crear los módulos: el visor de errores 89 se engancha aquí)
  /* ───── ajustes (se guardan en el navegador; la calidad gráfica NO: el juego siempre abre en ALTA) ───── */
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { /* sin almacenamiento */ }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};                        // datos dañados (null, número, lista): se usan los de fábrica
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);   // en Windows el ratón no tiene la aceleración del trackpad de Mac: sensibilidad base mayor
  const DEF = { sens: isMac ? 0.0022 : 0.0042, sensY: 0, invertY: false, smoothTurn: true, turnSpeed: 120, snapDeg: 30, volume: 0.9, music: 0.55, sfx: 1, haptics: 1, vrMenu: 1.3, fps: false,
    vignette: 'suave', seenMap: false, stance: 'pie', heightOff: 0, lefty: false, initials: 'JUG', keys: {}, padSens: 1, musicMode: 'dinamica', voice: true, autoGfx: false, calm: false, touchSens: 1, touchLayout: {}, coop: false, aimAssist: true, holsters: true, teleport: false, mods: [], skinW: 'std', skinG: 'clasico', impact: 'fuerte', ghost: true, bright: 1, ...EXTRA_DEF };
  if (saved.turnPref) saved.smoothTurn = saved.turnPref === 'smooth';                                    // ajustes de versiones anteriores
  // gráficos (no se guardan: siempre abre en ALTA): resolución, sombras, partículas, clima y reflejos
  const GFX_ALTA = { autoGfx: false, quality: 'alta', res: 1, shadows: 'alta', particles: 'high', weather: true, reflections: true, vrScale: CFG.VR_SCALE };
  const sameKind = (k, v) => typeof v === typeof DEF[k] && (typeof v !== 'number' || Number.isFinite(v)) && (typeof v !== 'object' || (v !== null && Array.isArray(v) === Array.isArray(DEF[k])));
  G.settings = { ...DEF, ...Object.fromEntries(Object.entries(saved).filter(([k, v]) => k in DEF && sameKind(k, v))), ...GFX_ALTA };   // un dato de otro tipo (texto en vez de número, etc.) se ignora
  { const S = G.settings, lim = (k, a, b) => { S[k] = clamp(S[k], a, b); };                                 // y los números fuera de rango se acomodan a lo que permite el menú
    lim('sens', 0.0007, 0.012); if (S.sensY) lim('sensY', 0.0007, 0.012); lim('turnSpeed', 45, 240); lim('snapDeg', 15, 90); lim('heightOff', -0.5, 1.2); lim('padSens', 0.4, 2.5); lim('touchSens', 0.3, 3);
    for (const k of ['volume', 'music', 'sfx', 'haptics']) lim(k, 0, 1); lim('bright', 0.6, 1.5); if (![1, 1.3, 1.6].includes(S.vrMenu)) S.vrMenu = 1.3; }
  G.settings.keys = { ...DEFAULT_KEYS, ...(saved.keys && typeof saved.keys === 'object' ? Object.fromEntries(Object.entries(saved.keys).filter(([, v]) => typeof v === 'string' && v)) : {}) };       // teclas reasignadas (se completan con las de fábrica)
  const NOSAVE = new Set(Object.keys(GFX_ALTA));
  const saveSettings = () => { try { localStorage.setItem(SKEY, JSON.stringify(Object.fromEntries(Object.entries(G.settings).filter(([k]) => !NOSAVE.has(k))))); } catch (e) { /* sin almacenamiento */ } };
  G.saveSettings = saveSettings;

  /* ───── módulos ───── */
  G.audio = new GameAudio(); Object.assign(G.audio.vol, { master: G.settings.volume, music: G.settings.music, sfx: G.settings.sfx }); G.audio.dynMode = G.settings.musicMode !== 'cancion'; G.voice = new Voice(G);
  G.fx = new FX(G);
  G.input = new Input(G);
  G.physics = new Physics(G);
  G.destruct = new Destruct(G);
  G.tutorial = new Tutorial(G);
  G.player = new Player(G);
  G.weapons = new Weapons(G);
  G.bolts = new Bolts(G);
  G.abilities = new Abilities(G); G.picks = []; G.rerolls = 2; G.continues = 0; G.endless = false; G.checkpoint = null;
  G.enemies = new Enemies(G);
  G.atmos = new Atmos(G);
  G.mrMode = new MixedReality(G);
  G.events = new WaveEvents(G);
  G.defenses = new Defenses(G);
  G.bestiary = new Bestiary(G);
  G.waves = new Waves(G);
  G.pickups = new Pickups(G);
  G.score = new Score(G);
  G.stats = new RunStats(G);
  G.progress = new Progress(G); G.legacy = new Legacy(G); G.ghost = new Ghost(G); G.missions = new Missions(G); G.weapons.applySkin();
  G.ui = new UI(G);
  G.gfx = new GfxFx(G); new Capture(G); new Lab(G); new Extras(G);                                       // funciones de la 4.8 (ver extras.js, capture.js y gfxfx.js)

  const cover = document.getElementById('cover'), BLANK = G.input._blank(); BLANK.lookDX = BLANK.lookDY = 0;
  new Play2(G);
  G.story = new Story(G); G.coop = new Coop(G);                                                                    // 102 · MODO HISTORIA (ver story.js y storydata.js)
  //, palancas, peligros, objetivos, granadas, escudo, dos manos y mira (ver play2.js)
  let pausedAt = 0, dyingT = 0, newRecord = false, startedAt = 0, playTime = 0, lastEntry = null, endCache = null;

  /* ───── enlaces que usan los demás módulos ───── */
  G.wantsLock = () => G.state === 'playing' && !renderer.xr.isPresenting && !G.touch;
  G.onLockLost = () => { if (G.state === 'playing' && !G.noLockNeeded) G.pause(); };
  G.onControllerChange = () => { if (renderer.xr.isPresenting && !G.arPhone) { G.weapons.attachVR(); G.ui.vr.attachWrist(); } };
  G.onHoop = (pos) => {
    G.score.add(500, pos, '¡CANASTA!'); G.player.energy = Math.min(100, G.player.energy + 35); G.audio.play('hoop'); G.progress.onHoop();
    G.fx.ring(pos, 0.3, 3.2, [1, 0.8, 0.3], 0.6); G.fx.sparks(pos, 30, { speed: 6, color: [1, 0.85, 0.35], size: 0.08, life: 1.0, grav: 4 });
    G.pickups.spawn(R.chance(0.5) ? 'shield' : 'health', pos); G.ui.toast('¡CANASTA!', 1.1, '+500 y energía');
  };
  G.toggleFps = () => { G.settings.fps = !G.settings.fps; saveSettings(); G.ui.refresh(); };

  /* ───── partida ───── */
  const prepare = () => { G.tutorial.stop(); G.enemies.clearAll(); G.bolts.clear(); G.pickups.clear(); G.physics.reset(); G.destruct.reset(); G.fx.debris.clear(); G.events.reset(); G.defenses.reset(); G.atmos.clearWeather(); G.timeScale = 1; G.hitstop = 0; G.time = 0; G.cine = 0; G.fx.hurt = 0; G.fx.shakeAmt = 0; G.ui.hideMenu(); G.ui.bossBar(false); };
  // arranca una partida: desde la oleada 1, desde un punto guardado (continuar) o con una preparación (demostración)
  function beginRun({ wave = 1, picks = [], endless = false, demo = false, cp = null, tutorial = false, boss = null, mini = null, rush = false, weekly = false, chal = null, story = false } = {}) {
    G._eliteHint = null;                                                                              // 5.3: la explicación de cada élite vuelve a salir en cada partida
    if (!story && G.story) G.story.stop(); if (G.coop) G.coop.reset(); if (G.capture) G.capture.abort();
    prepare(); G.extras.onRunStart(); G.gallery = null; G.secretDone = false; G.secretWon = false; if (G.play2) G.play2.onRunStart(); G.player.reset(); G.weapons.resetUpgrades(); G.abilities.reset(); G.score.reset(); G.upgrades = {}; G.picks = []; G.enemies.resetCounters(); G._shown = null;
    G.demo = demo; G.storyRun = !!story; G.endless = endless; G.miniFirst = !!mini; G.rush = !!rush; G.rushT = 0; if (rush) G.checkpoint = null; G.stats.reset(); G.progress.resetRun(); endCache = null; lastEntry = null; G.scrap = 0; G.scrapEarned = 0; G.scrapBanked = 0; G.hpMult = 1; G.enemyDmg = 1; G.scoreMultE = 1;
    if (G.missions.day !== today()) G.missions.load(); if (!cp) G.missions.c0 = G.missions.count;      // para decir al final cuántas misiones cumpliste en esta partida
    // jefes de esta partida: en cada nivel se alternan el clásico y el nuevo respecto a la partida anterior (la primera vez salen los nuevos)
    let bp = cp && cp.bp ? cp.bp.slice() : null;
    const wk = cp ? (cp.weekly && cp.weekly === weeklyChallenge().id ? weeklyChallenge() : null) : weekly && !demo && !rush && !story ? weeklyChallenge() : null; G.weekly = wk;
    const ch = cp ? cp.chal || null : !demo && !rush && !wk && !story ? chal : null; G.chal = ch;                                   // reto con código: mismas oleadas, jefes y modificadores que la partida de quien te lo pasó
    G.runSeed = cp && cp.seed != null ? cp.seed : ch ? ch.seed : !demo && !rush && !wk ? newSeed() : null;               // semilla de las oleadas (para poder compartir la partida)
    if (!bp && ch) bp = ch.bp.slice();
    if (!bp && wk) bp = [0, 1, 2, 3].map((i) => (wk.seed >>> (i + 3)) & 1);                                   // reto semanal: los mismos jefes toda la semana
    if (!bp) { let last = null; try { last = JSON.parse(localStorage.getItem(BKEY)); } catch (e) { /* sin datos */ } bp = Array.isArray(last) && last.length === 4 ? last.map((v) => (v ? 0 : 1)) : [1, 1, 1, 1]; if (!demo && !rush) try { localStorage.setItem(BKEY, JSON.stringify(bp)); } catch (e) { /* sin almacenamiento */ } }
    if (boss) { const a = BOSS_ALT.indexOf(boss), c = BOSS_ORDER.indexOf(boss); if (a >= 0) bp[a] = 1; if (c >= 0) bp[c] = 0; }
    setBossPicks(bp); G.bossPick = bp; setBossForce(demo && (boss === 'mercader' || boss === 'omega') ? boss : null);   // 5.4: antes estas dos demos salían con LEGIÓN y KRAKEN fuera del tianguis
    if (wave > 1) G.weapons.unlockUpTo(rush ? FINAL_WAVE : wave);
    if (demo) { G.scrap = 40 * wave; for (const id of G.weapons.unlocked) { G.weapons.lv[id].dmg = Math.min(5, Math.floor(wave / 6)); G.weapons.lv[id].rate = Math.min(5, Math.floor(wave / 8)); } }
    for (const id of picks) { const u = BY_ID[id]; if (!u || (G.upgrades[id] || 0) >= u.max) continue; u.apply(G); G.upgrades[id] = (G.upgrades[id] || 0) + 1; G.picks.push(id); G.progress.onPick(id); }
    if (cp) { G.rerolls = cp.rerolls; Object.assign(G.score, cp.score); G.player.stats = { ...cp.stats }; G.stats.restore(cp.rs); Object.assign(G.progress.run, cp.prog || {}); G.weapons.restore(cp.weap); G.scrap = cp.scrap || 0; G.player.heal(999); G.player.addShield(40); G.continues++; }
    else { G.rerolls = 2 + Math.floor((wave - 1) / 5); G.continues = 0; startedAt = G.rtime; if (wave > 1) { G.player.heal(999); G.player.addShield(60); } }
    if (rush) { G.rerolls = 3; G.scrap = 150; }                                                                 // JEFES SEGUIDOS: todas las armas, chatarra para el taller
    G.legacy.apply({ demo, weekly: !!wk, chal: !!ch, cp, tutorial });
    G.ghost.start({ demo: demo || story, cp });                                                                             // fantasma de tu mejor partida (ver ghost.js)                                         // mejoras permanentes (ver legacy.js)
    G.weapons.applySkin();
    applyMods(cp ? cp.mods || [] : wk ? wk.mods : ch ? ch.mods : demo || rush || tutorial || story ? [] : G.settings.mods || []);
    G.state = 'playing'; newRecord = false; G.audio.setMusic('calm', 1.2);
    if (story) G.waves.reset();                                                                         // modo historia: cada misión la arranca story.js
    else if (tutorial) { G.waves.reset(); G.tutorial.start(() => { G.stats.reset(); startedAt = G.rtime; G.waves.start(1); }); }          // primero el tutorial; al terminar empieza la oleada 1
    else G.waves.start(wave);
    if (!renderer.xr.isPresenting) G.input.lock();
    // 5.2: aviso único del mapa grande nuevo (después de que se acomoden los avisos de inicio)
    if (!G.settings.seenMap && !demo && !tutorial && !renderer.xr.isPresenting) setTimeout(() => { if (G.state === 'playing' && !renderer.xr.isPresenting && !G.settings.seenMap) { G.settings.seenMap = true; saveSettings(); G.ui.hint(G.touch ? 'Nuevo: toca el radar para ver el mapa de la arena' : 'Nuevo: ' + keyName(G.settings.keys.map || 'KeyG') + ' abre el mapa de la arena', 5); setTimeout(() => { if (G.state === 'playing') G.ui.hint('¿Muy clara u oscura la imagen? Ajusta el Brillo en la PAUSA', 5); }, 6500); } }, 9000);
  }
  G.beginRun = beginRun;

  // MODIFICADORES: reglas distintas con multiplicador de puntos (ver mods.js)
  function applyMods(ids) {
    G.mods = new Set(ids.filter((id) => MOD_BY[id])); G.modMult = modMult(G.mods); G.modTaken = G.mods.has('glass') ? 2 : 1;
    if (G.mods.has('glass')) G.weapons.dmgMult *= 1.5;
    G.events.setGravity(1);                                                                                   // con GRAVEDAD BAJA se queda baja
    if (G.mods.has('nomed')) for (const p of G.physics.props) if (p.kind === 'medkit' && !p.dead) { G.physics.killProp(p); p.respawnAt = Infinity; }
    if (G.mods.has('shotgun')) G.shotgunOnly();
    if (G.mods.size) setTimeout(() => { if (G.state === 'playing' && G.mods.size) G.ui.toast('MODIFICADORES · PUNTOS ×' + G.modMult.toFixed(2), 3, modNames(G.mods)); }, 900);
  }
  G.shotgunOnly = () => { const W = G.weapons; W.unlocked = new Set(['shotgun']); W.ammo.shotgun = WBY.shotgun.ammoMax; for (const w of W.w) W.setWeapon(w, 'shotgun'); if (W.hol) for (const h of W.hol) h.id = null; };
  G.mods = new Set(); G.modMult = 1; G.modTaken = 1;
  // la primera vez (en este navegador) se juega el tutorial antes de la oleada 1; también se puede pedir desde los menús
  G.newGame = (o = {}) => o.story ? G.story.begin(o.story) : o.rush ? beginRun({ wave: RUSH[0][1], rush: true }) : o.weekly ? beginRun({ weekly: true }) : o.chal ? beginRun({ chal: o.chal }) : beginRun({ tutorial: !!o.tutorial || (!o.noTut && !Tutorial.done() && !params.has('test') && !((G.progress.tot.kills || 0) > 0)) });   // solo a quien nunca ha jugado
  // reiniciar la partida en el mismo modo (jefes seguidos o la misma demostración)
  let lastDemo = null; G.restartRun = () => (G.story && G.story.active ? G.story.retry() : G.demo && lastDemo ? G.startDemo(lastDemo) : G.newGame(G.rush ? { rush: true } : G.weekly ? { weekly: true } : G.chal ? { chal: G.chal } : {}));
  G.startDemo = (d) => { lastDemo = d; G.audio.init(); cover.classList.add('gone'); document.body.classList.remove('covermenu'); beginRun({ wave: d.wave, endless: !!d.endless, demo: true, boss: d.boss || null, mini: d.mini || null, picks: DEMO_PICKS.slice(0, Math.min(DEMO_PICKS.length, Math.round(Math.min(d.wave, 24) * 0.7))) }); G.ui.toast('MODO DEMOSTRACIÓN', 2.0, 'No cuenta para récords ni logros'); };
  G.markPaused = () => { pausedAt = G.rtime; };           // al volver del modo foto a la pausa: la misma tecla ESC no debe reanudar la partida
  G.pause = (why = null) => { if (G.state !== 'playing') return; G.state = 'paused'; G.pauseWhy = why; pausedAt = G.rtime; dropHeld(); G.ui.showMenu(pauseMenu()); };
  // en VR no se puede seguir sin controles (si los soltaste, el visor cambia a tus manos): se avisa y la pausa sigue
  const needCtrl = () => renderer.xr.isPresenting && !G.input.controllersHeld();
  G.resume = () => {
    if (G.state !== 'paused') return;
    if (needCtrl()) { G.ui.toast('TOMA LOS CONTROLES', 2.0, 'Con las manos solo puedes usar los menús'); G.audio.play('lock'); return; }
    G.ui.hideMenu(); G.state = 'playing'; G.pauseWhy = null; if (!renderer.xr.isPresenting) G.input.lock();
  };
  G.toMenu = () => {
    if (G.capture) G.capture.abort();                                                     // por si quedó abierto el modo foto o el laboratorio
    if (G.story) G.story.stop();
    G.tutorial.stop(); G.voice.stop(); G.ghost.stop(); G.enemies.clearAll(); G.bolts.clear(); G.pickups.clear(); G.events.reset(); G.defenses.reset(); G.atmos.reset(); G.ui.bossBar(false); G.ui.hideMenu(); G.state = 'menu'; G.timeScale = 1; G.demo = false; G.audio.setMusic('off', 1.0); dropHeld();
    if (renderer.xr.isPresenting) { G.player.reset(); G.ui.showMenu(titleMenu()); } else { updateCover(); cover.classList.remove('gone'); }
  };
  G.gameOver = () => {
    if (G.state !== 'playing') return; G.state = 'dying'; dyingT = 2.0; G.timeScale = 0.3; dropHeld(); G.audio.play('lose'); G.audio.setMusic('off', 2.0); G.ui.toast('SISTEMA CAÍDO', 2.2); G.ui.bossBar(false);
    G.fx.explosion(_p.copy(G.head).add(_z.set(0, 0.4, 0)), 0.5, { shake: 0.8 });
  };
  G.victory = () => {
    if (G.state !== 'playing') return; G.state = 'win'; dropHeld(); G.timeScale = 1; playTime = G.rtime - startedAt; G.audio.play('win'); G.audio.setMusic('calm', 2.0); G.voice.say('Victoria', { urgent: true });
    G.score.add(2000, null, '', true); if (G.waves.secret && !G.secretWon) { G.secretWon = true; G.score.add(10000, null, '', true); }
    G.extras.onVictory(() => { if (G.state === 'win') G.ui.showMenu(endMenu(true)); });
  };
  // guarda el estado al EMPEZAR cada oleada (mejoras elegidas, puntaje y estadísticas) para poder continuar desde ahí si mueres
  G.saveCheckpoint = () => {
    const S = G.score; G.checkpoint = { wave: G.wave, picks: [...G.picks], rerolls: G.rerolls, score: { value: S.value, kills: S.kills, headshots: S.headshots, thrown: S.thrown, bonus: S.bonus, maxCombo: S.maxCombo }, stats: { ...G.player.stats }, endless: G.endless, demo: G.demo, bp: G.bossPick, rs: G.stats.snapshot(), prog: { ...G.progress.run }, weap: G.weapons.snapshot(), scrap: G.scrap, mods: [...(G.mods || [])], weekly: G.weekly ? G.weekly.id : null, seed: G.runSeed, chal: G.chal };
  };
  // continúa desde el inicio de la oleada donde caíste, con las mejoras que tenías en ese momento
  G.continueRun = () => { const cp = G.checkpoint; if (!cp) { G.newGame(); return; } const c = G.continues; beginRun({ wave: cp.wave, picks: cp.picks, endless: !!cp.endless, demo: !!cp.demo, cp }); G.continues = c + 1; };
  // victoria: seguir jugando en modo infinito (jefes que regresan más fuertes y oleadas cada vez más grandes)
  G.keepPlaying = () => { G.endless = true; endCache = null; G.ui.hideMenu(); G.state = 'playing'; G.timeScale = 1; G.audio.setMusic('calm', 1.2); if (!renderer.xr.isPresenting) G.input.lock(); G.openUpgrade(); };
  G.openUpgrade = (again = false) => {
    if (!again && G.state !== 'playing') return; G.state = 'upgrade'; dropHeld();
    if (!again && G.wave % 5 === 0 && G.wave > 0) { G.rerolls++; }                                              // un relanzamiento extra tras cada jefe
    const shown = G._shown || new Set(), cards = pickUpgrades(G, G.upgrades, 4, again ? shown : null); G._shown = new Set(cards.map((u) => u.id));
    const choose = (u) => { u.apply(G); G.upgrades[u.id] = (G.upgrades[u.id] || 0) + 1; G.picks.push(u.id); G.progress.onPick(u.id); G._shown = null; G.audio.play('pickup'); afterCards(); };
    const items = G.rerolls > 0 ? [{ label: () => 'RELANZAR OPCIONES  (' + G.rerolls + ')', onClick: () => { if (G.rerolls > 0) { G.rerolls--; G.audio.play('ui'); G.openUpgrade(true); } } }] : [];
    G.ui.showMenu({ title: 'ELIGE UNA MEJORA', lines: [(G.story && G.story.active ? 'Misión ' + (G.story.stepI + 1) + ' de ' + G.story.ch.steps.length + ' superada' : G.rush ? 'Jefe ' + G.waves.rushI + ' de ' + RUSH.length + ' derrotado · tiempo ' + fmtT(G.rushT) : 'Oleada ' + G.wave + ' superada') + ' · ' + Object.keys(G.upgrades).length + ' mejoras activas'], foot: () => (renderer.xr.isPresenting ? 'Apunta a una carta con el láser y aprieta el gatillo' : document.body.classList.contains('touchmode') ? 'Toca una carta para elegirla' : 'Teclas 1 · 2 · 3 · 4 o clic'), items,
      cards: cards.map((u) => cardOf(G, u, () => choose(u))) });
  };
  // después de las cartas: el TALLER (si alcanza la chatarra) y luego la siguiente oleada
  function afterCards() { if (Math.min(G.weapons.minCost(), G.defenses.minCost()) <= G.scrap) { G.ui.showMenu(workshopMenu()); return; } startNext(); }
  function startNext() { G.ui.hideMenu(); G.state = 'playing'; if (G.story && G.story.active) { G.story.nextStep(); return; } G.waves.next(); if (!renderer.xr.isPresenting) G.input.lock(); }
  // TALLER: cinco mejoras por arma hasta nivel 5, pagadas con chatarra; en la sección DEFENSAS, torretas y barreras
  function workshopMenu() {
    let wid = G.weapons.w[G.settings.lefty ? 0 : 1].wid, sec = 'weap'; const ids = () => WEAPONS.filter((W) => G.weapons.unlocked.has(W.id)).map((W) => W.id);
    const D = G.defenses, defCards = () => ['turret', 'barrier', 'repair'].map((k) => { const S = DEFS[k], n = k === 'repair' ? D.list.length : D.count(k), room = D.canBuy(k), can = room && S.cost <= G.scrap;
      return { tag: 'DEFENSA', rname: k === 'repair' ? (n ? n + ' ACTIVAS' : 'SIN DEFENSAS') : n + '/' + S.max, col: !room ? '#7e90b0' : can ? '#6dff8d' : '#7e90b0', title: S.short, desc: S.desc, off: !can,
        foot: !room ? (k === 'repair' ? 'COMPRA UNA DEFENSA PRIMERO' : 'MÁXIMO ' + S.max) : 'COSTO ' + S.cost + ' CHATARRA' + (can ? '' : ' · te falta ' + (S.cost - G.scrap)),
        onClick: () => { if (D.buy(k)) { G.audio.play('equip'); G.input.hapticBoth(0.4, 60); G.ui.toast(k === 'repair' ? 'DEFENSAS REFORZADAS' : S.short + ' COLOCADA', 1.1, k === 'repair' ? '+2 oleadas' : 'cerca de ti, hacia las compuertas'); } else G.audio.play('lock'); def.cards = cards(); G.ui.refresh(); } }; });
    const cards = () => sec === 'def' ? defCards() : WORKSHOP.map((k) => { const lv = G.weapons.level(wid, k), c = G.weapons.cost(wid, k), [t, d] = shopInfo(wid, k), can = c <= G.scrap;
      return { tag: WBY[wid].short, rname: 'NIVEL ' + lv + '/5', col: lv >= 5 ? '#ffb23a' : can ? '#6dff8d' : '#7e90b0', title: t, desc: d, foot: lv >= 5 ? 'NIVEL MÁXIMO' : 'COSTO ' + c + ' CHATARRA' + (can ? '' : ' · te falta ' + (c - G.scrap)), off: lv >= 5 || !can,
        onClick: () => { if (G.weapons.buy(wid, k)) { G.audio.play('equip'); G.input.hapticBoth(0.4, 60); G.ui.toast(t.toUpperCase() + ' ' + (lv + 1), 0.9, WBY[wid].short); } else G.audio.play('lock'); def.cards = cards(); G.ui.refresh(); } }; });
    const def = { title: () => 'TALLER · ' + G.scrap + ' CHATARRA', lines: [{ t: () => sec === 'def' ? 'Torretas y barreras: se colocan solas cerca de ti, del lado de las compuertas, y duran 3 oleadas.' : 'Mejora tus armas con la chatarra que sueltan los enemigos. Las mejoras duran toda la partida.', cls: 'small' }], cardH: 400,
      cards: cards(), items: [{ label: () => 'Sección  ' + (sec === 'def' ? 'DEFENSAS' : 'ARMAS'), dec: () => { sec = sec === 'def' ? 'weap' : 'def'; def.cards = cards(); }, inc: () => { sec = sec === 'def' ? 'weap' : 'def'; def.cards = cards(); } },
        { label: () => sec === 'def' ? 'Torretas ' + D.count('turret') + ' · barreras ' + D.count('barrier') : 'Arma  ' + WBY[wid].short, dec: () => { if (sec === 'def') return; const L = ids(); wid = L[(L.indexOf(wid) - 1 + L.length) % L.length]; def.cards = cards(); }, inc: () => { if (sec === 'def') return; const L = ids(); wid = L[(L.indexOf(wid) + 1) % L.length]; def.cards = cards(); } },
        { label: G.story && G.story.active ? 'CONTINUAR · MISIÓN ' + (G.story.stepI + 2) : G.rush ? 'SIGUIENTE JEFE · ' + (G.waves.rushI + 1) + '/' + RUSH.length : 'CONTINUAR · OLEADA ' + (G.wave + 1), primary: true, onClick: () => startNext() }], primary: () => startNext(), foot: 'Clic o gatillo en una mejora para comprarla' };
    return def;
  }
  G.menus_workshop = workshopMenu;
  G.afterCards = afterCards;
  function dropHeld() { for (let i = 0; i < 2; i++) { const h = G.physics.hands[i]; h.want = false; if (h.prop) G.physics.throwFrom(i, _z.set(0, 0, 0)); h.pulling = null; } }

  /* ───── menús ───── */
  const vrOn = () => renderer.xr.isPresenting;
  const back = { label: 'VOLVER', onClick: () => G.ui.pop() };
  const cyc = (arr, v, d = 1) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
  function settingsMenu() {
    const S = G.settings, a = [], vol = (k, lbl) => ({ label: () => lbl + '  ' + Math.round(S[k] * 100) + '%', dec: () => setVol(k, S[k] - 0.1), inc: () => setVol(k, S[k] + 0.1) });
    const setVol = (k, v) => { S[k] = Math.round(clamp(v, 0, 1) * 10) / 10; G.audio.setVolume(k === 'volume' ? 'master' : k, S[k]); saveSettings(); };
    a.push(vol('volume', 'Volumen'), vol('music', 'Música'), vol('sfx', 'Efectos'));
    a.push({ label: () => 'Voz de avisos  ' + (S.voice ? 'SÍ' : 'NO') + (G.voice.available ? '' : ' (sin voz)'), onClick: () => { S.voice = !S.voice; saveSettings(); if (S.voice) G.voice.say('Avisos por voz activados', { urgent: true }); else G.voice.stop(); } });
    a.push({ label: () => 'Música de combate  ' + (S.musicMode === 'cancion' ? 'CANCIÓN' : 'DINÁMICA'), onClick: () => { S.musicMode = S.musicMode === 'cancion' ? 'dinamica' : 'cancion'; G.audio.dynMode = S.musicMode !== 'cancion'; G.audio.setMusic(G.audio.musicWant, 1.0); saveSettings(); } });
    if (!G.touch) a.push({ label: () => 'Cooperativo local (jugador 2)  ' + (G.coop && G.coop.on ? 'SÍ' : 'NO'), onClick: () => G.coop.set(!G.coop.on) });
    a.push({ label: () => 'Tamaño de menús VR  ' + Math.round((S.vrMenu || 1.3) * 100) + '%', onClick: () => { const o = [1, 1.3, 1.6], k = o.indexOf(S.vrMenu); S.vrMenu = o[(k + 1) % o.length]; saveSettings(); if (G.ui.vr) G.ui.vr.applyScale(); } });
    a.push({ label: () => 'Vibración  ' + (S.haptics >= 1 ? '100%' : S.haptics > 0 ? '50%' : 'NO'), onClick: () => { S.haptics = S.haptics >= 1 ? 0.5 : S.haptics > 0 ? 0 : 1; saveSettings(); G.input.hapticBoth(0.6, 80); } });
    a.push({ label: 'ARENA: ' + ARENA.short + '…', onClick: () => G.ui.push(arenaMenu()) });
    if (!vrOn()) a.push({ label: 'CONTROLES Y MANDO…', onClick: () => G.ui.push(controlsMenu()) });
    a.push({ label: () => 'GRÁFICOS…  ' + ({ alta: 'ALTA', baja: 'BAJA', personal: 'PERSONAL' }[S.quality]), onClick: () => G.ui.push(gfxMenu()) });
    a.push({ label: () => 'Reducir destellos  ' + (S.calm ? 'SÍ' : 'NO'), onClick: () => { S.calm = !S.calm; saveSettings(); G.ui.toast(S.calm ? 'DESTELLOS REDUCIDOS' : 'DESTELLOS NORMALES', 1.6, S.calm ? 'Menos fogonazos, relámpagos tenues y sin parpadeos' : ''); } });
    a.push({ label: () => 'Impacto de golpes  ' + (S.impact === 'suave' ? 'SUAVE' : 'FUERTE'), onClick: () => { S.impact = S.impact === 'suave' ? 'fuerte' : 'suave'; saveSettings(); G.ui.toast(S.impact === 'suave' ? 'IMPACTO SUAVE' : 'IMPACTO FUERTE', 1.6, S.impact === 'suave' ? 'Sin micro pausa en críticos, menos empuje y menos piezas' : 'Tambaleo, empuje, micro pausa en críticos y piezas al morir'); } });
    a.push({ label: () => 'Aviso por la espalda  ' + (S.backWarn !== false ? 'SÍ' : 'NO'), onClick: () => { S.backWarn = S.backWarn === false; saveSettings(); } });   // 5.4
    a.push({ label: () => 'Fantasma de tu mejor partida  ' + (S.ghost !== false ? 'SÍ' : 'NO'), onClick: () => { S.ghost = S.ghost === false; saveSettings(); if (S.ghost === false) G.ghost.group.visible = false; } });
    a.push({ label: () => 'Medidor de FPS  ' + (S.fps ? 'SÍ' : 'NO') + (vrOn() ? '' : '  (F3)'), onClick: () => G.toggleFps() });
    a.push({ label: () => 'Iniciales  ' + S.initials, onClick: () => G.ui.push(initialsMenu()) });
    if (vrOn()) a.push({ label: 'COMODIDAD VR…', onClick: () => G.ui.push(comfortMenu()) });
    a.push({ label: 'MÁS OPCIONES…', onClick: () => G.ui.push(G.extras.settingsMenu()) });
    a.push(back);
    return { title: 'AJUSTES', grid: true, lines: [{ t: 'Los ajustes se guardan en este navegador. La calidad gráfica siempre empieza en ALTA. Música de combate: DINÁMICA se genera en el juego y cambia con la intensidad; CANCIÓN usa musica_combate.mp3.', cls: 'small' }], items: a, foot: vrOn() ? 'Y para volver' : 'Esc para volver' };
  }
  function comfortMenu() {
    const S = G.settings, a = [];
    a.push({ label: () => 'Giro  ' + (S.smoothTurn ? 'SUAVE' : 'POR PASOS'), onClick: () => { S.smoothTurn = !S.smoothTurn; saveSettings(); } });
    a.push(S.smoothTurn ? { label: () => 'Velocidad  ' + S.turnSpeed + '°/s', dec: () => { S.turnSpeed = Math.max(45, S.turnSpeed - 15); saveSettings(); }, inc: () => { S.turnSpeed = Math.min(240, S.turnSpeed + 15); saveSettings(); } }
      : { label: () => 'Paso de giro  ' + S.snapDeg + '°', onClick: () => { S.snapDeg = cyc([22.5, 30, 45, 60], S.snapDeg); saveSettings(); } });
    a.push({ label: () => 'Moverte  ' + (S.teleport ? 'TELETRANSPORTE' : 'PALANCA'), onClick: () => { S.teleport = !S.teleport; saveSettings(); G.ui.toast(S.teleport ? 'TELETRANSPORTE' : 'PALANCA', 1.8, S.teleport ? 'Empuja la palanca de moverte hacia adelante, apunta y suéltala' : 'La palanca te mueve de forma continua'); } });
    a.push({ label: () => 'Fundas en el cuerpo  ' + (S.holsters !== false ? 'SÍ' : 'NO'), onClick: () => { S.holsters = S.holsters === false; saveSettings(); } });
    a.push({ label: () => 'Viñeta  ' + ({ off: 'APAGADA', suave: 'SUAVE', fuerte: 'FUERTE' }[S.vignette]), onClick: () => { S.vignette = cyc(['off', 'suave', 'fuerte'], S.vignette); saveSettings(); } });
    a.push({ label: () => 'Mano dominante  ' + (S.lefty ? 'IZQUIERDA' : 'DERECHA'), onClick: () => { S.lefty = !S.lefty; saveSettings(); G.ui.vr.wristKey = null; G.ui.toast(S.lefty ? 'MODO ZURDO' : 'MODO DIESTRO', 1.4, S.lefty ? 'Palanca der.: moverte · Palanca izq.: girar' : 'Palanca izq.: moverte · Palanca der.: girar'); } });
    a.push({ label: () => 'Postura  ' + (S.stance === 'sentado' ? 'SENTADO' : 'DE PIE'), onClick: () => { S.stance = S.stance === 'sentado' ? 'pie' : 'sentado'; calibrate(); } });
    a.push({ label: () => 'Altura de ojos  ' + eyeH().toFixed(2) + ' m', dec: () => { S.heightOff = clamp(S.heightOff - 0.05, -0.5, 1.2); saveSettings(); }, inc: () => { S.heightOff = clamp(S.heightOff + 0.05, -0.5, 1.2); saveSettings(); } });
    a.push({ label: 'RECALIBRAR ALTURA', onClick: () => calibrate() }, back);
    return { title: 'COMODIDAD VR', grid: true, lines: [{ t: 'Sentado: el juego sube tu vista a la altura de una persona de pie. La viñeta oscurece los bordes al moverte o girar para reducir el mareo. Teletransporte: palanca adelante para apuntar el arco y suéltala para saltar. Fundas: lleva la mano a la cadera o detrás del hombro y aprieta agarre para sacar o guardar un arma.', cls: 'small' }], items: a, foot: 'Y para volver' };
  }
  // Gráficos por separado; ALTA y BAJA son atajos que ponen todo junto. No se guardan: el juego siempre abre en ALTA.
  function gfxMenu() {
    const S = G.settings, a = [], vr = vrOn(), pers = () => { S.quality = 'personal'; G.applyGfx(); };
    a.push({ label: () => 'Preajuste  ' + ({ alta: 'ALTA', baja: 'BAJA', personal: 'PERSONAL' }[S.quality]), onClick: () => G.setQuality(S.quality === 'alta' ? 'baja' : 'alta') });
    if (!vr) a.push({ label: () => 'Resolución  ' + Math.round(S.res * 100) + '%', dec: () => { S.res = clamp(Math.round((S.res - 0.1) * 10) / 10, 0.5, 1); pers(); }, inc: () => { S.res = clamp(Math.round((S.res + 0.1) * 10) / 10, 0.5, 1); pers(); } });
    else a.push({ label: () => 'Resolución VR  ' + Math.round(S.vrScale * 100) + '%*', dec: () => { S.vrScale = clamp(Math.round((S.vrScale - 0.1) * 10) / 10, 0.6, 1.3); }, inc: () => { S.vrScale = clamp(Math.round((S.vrScale + 0.1) * 10) / 10, 0.6, 1.3); } });
    a.push({ label: () => 'Brillo  ' + Math.round((S.bright || 1) * 100) + '%', dec: () => { S.bright = clamp(Math.round(((S.bright || 1) - 0.05) * 100) / 100, 0.6, 1.5); saveSettings(); }, inc: () => { S.bright = clamp(Math.round(((S.bright || 1) + 0.05) * 100) / 100, 0.6, 1.5); saveSettings(); } });   // 5.2: brillo de la imagen (se guarda)
    a.push({ label: () => 'Sombras  ' + ({ alta: 'ALTAS', media: 'MEDIAS', no: 'NO' }[S.shadows]), onClick: () => { S.shadows = cyc(['alta', 'media', 'no'], S.shadows); pers(); } });
    a.push({ label: () => 'Partículas  ' + ({ high: 'ALTAS', mid: 'MEDIAS', low: 'BAJAS' }[S.particles]), onClick: () => { S.particles = cyc(['high', 'mid', 'low'], S.particles); pers(); } });
    a.push({ label: () => 'Lluvia y clima  ' + (S.weather ? 'SÍ' : 'NO'), onClick: () => { S.weather = !S.weather; pers(); } });
    a.push({ label: () => 'Reflejos  ' + (S.reflections ? 'SÍ' : 'NO'), onClick: () => { S.reflections = !S.reflections; pers(); } });
    a.push({ label: () => 'Ajuste automático  ' + (S.autoGfx ? 'SÍ' : 'NO'), onClick: () => { S.autoGfx = !S.autoGfx; saveSettings(); } });
    if (!vr) a.push({ label: () => 'Suavizado  ' + (Q.aa === false ? 'NO' : 'SÍ') + ' (recarga)', onClick: () => { const u = new URL(location.href); u.searchParams.set('aa', Q.aa === false ? '1' : '0'); location.href = u.toString(); } });
    a.push(back);
    return { title: 'GRÁFICOS', grid: true, lines: [{ t: (vr ? '* La resolución de VR se aplica la próxima vez que entres a VR. ' : 'El suavizado de bordes cambia al recargar la página. ') + 'El brillo sí se guarda. Lo demás no: el juego siempre abre en ALTA (PC, VR y teléfono) y solo cambia si tú la bajas. El ajuste automático viene apagado; si lo enciendes, baja la calidad cuando el juego va lento' + (G.perf.steps ? ' (ya bajó ' + G.perf.steps + (G.perf.steps > 1 ? ' pasos)' : ' paso)') : '') + '.', cls: 'small' }], items: a, foot: vr ? 'Y para volver' : 'Esc para volver' };
  }
  // Controles de PC: sensibilidad horizontal y vertical por separado, invertir Y, mando de consola y teclas reasignables
  const sx = (v) => (v / 0.0022).toFixed(1) + '×';
  function controlsMenu() {
    const S = G.settings, a = [], sv = () => S.sensY || S.sens, setV = (v) => { v = clamp(v, 0.0007, 0.012); S.sensY = Math.abs(v - S.sens) < 0.0002 ? 0 : v; saveSettings(); };
    a.push({ label: () => 'Sensibilidad horizontal  ' + sx(S.sens), dec: () => { S.sens = Math.max(0.0007, S.sens - 0.0004); if (S.sensY && Math.abs(S.sensY - S.sens) < 0.0002) S.sensY = 0; saveSettings(); }, inc: () => { S.sens = Math.min(0.012, S.sens + 0.0004); if (S.sensY && Math.abs(S.sensY - S.sens) < 0.0002) S.sensY = 0; saveSettings(); } });
    a.push({ label: () => 'Sensibilidad vertical  ' + (S.sensY ? sx(S.sensY) : 'IGUAL'), dec: () => setV(sv() - 0.0004), inc: () => setV(sv() + 0.0004) });
    a.push({ label: () => 'Invertir eje vertical  ' + (S.invertY ? 'SÍ' : 'NO'), onClick: () => { S.invertY = !S.invertY; saveSettings(); } });
    a.push({ label: () => 'Mando: sensibilidad  ' + S.padSens.toFixed(1) + '×', dec: () => { S.padSens = clamp(Math.round((S.padSens - 0.1) * 10) / 10, 0.4, 2.5); saveSettings(); }, inc: () => { S.padSens = clamp(Math.round((S.padSens + 0.1) * 10) / 10, 0.4, 2.5); saveSettings(); } });
    a.push({ label: () => 'Teléfono: sensibilidad  ' + (S.touchSens || 1).toFixed(1) + '×', dec: () => { S.touchSens = clamp(Math.round(((S.touchSens || 1) - 0.1) * 10) / 10, 0.3, 3); saveSettings(); }, inc: () => { S.touchSens = clamp(Math.round(((S.touchSens || 1) + 0.1) * 10) / 10, 0.3, 3); saveSettings(); } });
    a.push({ label: () => 'Teléfono: ayuda de puntería  ' + (S.aimAssist !== false ? 'SÍ' : 'NO'), onClick: () => { S.aimAssist = S.aimAssist === false; saveSettings(); } });
    if (G.touch) a.push({ label: 'ACOMODAR BOTONES DEL TELÉFONO…', onClick: () => G.input.touch.startEdit(() => G.ui.refresh()) });   // 108 · mover y cambiar de tamaño cada botón
    a.push({ label: 'CAMBIAR TECLAS…', onClick: () => G.ui.push(keysMenu()) });
    a.push({ label: 'RESTAURAR TODO', onClick: () => { Object.assign(S, { sens: DEF.sens, sensY: 0, invertY: false, padSens: 1, touchSens: 1, keys: { ...DEFAULT_KEYS } }); saveSettings(); G.ui.toast('CONTROLES DE FÁBRICA', 1.3); } }, back);
    return { title: 'CONTROLES', grid: true, items: a, foot: 'Esc para volver',
      lines: [{ t: 'Mando de Xbox o PlayStation: palanca izq. moverte · palanca der. apuntar · RT/R2 disparar · LT/L2 agarrar · A/✕ esquivar · B/○ ventilar · X/□ tiempo bala · R3 pulso · Y/△ o RB/R1 arma siguiente · LB/L1 anterior · L3 correr · START pausa. En los menús: cruceta, A elige, B regresa.', cls: 'small' }] };
  }
  const RESERVED = new Set(['Escape', 'Tab', 'MetaLeft', 'MetaRight', 'F1', 'F5', 'F11', 'F12', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => ['Digit' + n, 'Numpad' + n])]);
  function keysMenu() {
    const S = G.settings, K = S.keys; let waiting = null, msg = '';
    const capture = (act, name) => {
      waiting = act; msg = ''; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();      // sin foco: Espacio / Enter no vuelven a pulsar el botón
      G.input.captureKey((code) => {
        waiting = null;
        if (code === 'Escape') msg = 'Sin cambios';
        else if (RESERVED.has(code)) { msg = keyName(code) + ' está reservada (Esc, Tab, flechas, 1–9 y F1/F5/F11/F12)'; G.audio.play('lock'); }
        else {
          const other = ACTIONS.find(([k]) => k !== act && K[k] === code);
          if (other) { K[other[0]] = K[act]; msg = '¡Conflicto! ' + keyName(code) + ' ya era «' + other[1] + '»: ahora «' + other[1] + '» usa ' + keyName(K[other[0]]); G.audio.play('lock'); }
          else { msg = name + ': ' + keyName(code); G.audio.play('equip'); }
          K[act] = code; saveSettings();
        }
        G.ui.refresh();
      });
    };
    const a = ACTIONS.map(([k, name]) => ({ label: () => name + '  ' + (waiting === k ? '… pulsa una tecla' : keyName(K[k])), onClick: () => capture(k, name) }));
    a.push({ label: 'RESTAURAR TECLAS', onClick: () => { S.keys = { ...DEFAULT_KEYS }; saveSettings(); G.ui.pop(); G.ui.push(keysMenu()); G.ui.toast('TECLAS DE FÁBRICA', 1.2); } }, back);
    return { title: 'TECLAS', grid: true, items: a, foot: 'Las flechas también mueven · 1–9 o la rueda eligen arma · Esc cancela',
      lines: [{ t: 'Elige una acción y pulsa la tecla nueva. Si otra acción ya la usaba, se intercambian.', cls: 'small' }, { t: () => msg, cls: 'small warn' }] };
  }
  const eyeH = () => camera.position.y + (G.settings.heightOff || 0);
  // sentado: sube la vista hasta la altura de pie (1.65 m); de pie: altura real
  function calibrate() { const S = G.settings, h = camera.position.y; S.heightOff = S.stance === 'sentado' && h > 0.3 ? clamp(CFG.EYE_H - h, 0, 1.2) : 0; saveSettings(); G.ui.toast('ALTURA AJUSTADA', 1.2, 'Vista a ' + eyeH().toFixed(2) + ' m del piso'); }
  function initialsMenu(entry) {
    const S = G.settings, a = [], ini = () => (S.initials + '   ').slice(0, 3), setAt = (i, d) => { const c = ini().split(''); const k = LETTERS.indexOf(c[i] === ' ' ? 'A' : c[i]); c[i] = LETTERS[(k + d + LETTERS.length) % LETTERS.length]; setIni(c.join('')); };
    const setIni = (v) => { S.initials = cleanIni(v) || 'JUG'; saveSettings(); if (entry) G.progress.rename(entry.mode, entry.e, S.initials); updateCover(); };
    a.push({ input: true, label: 'Escribe tus iniciales:', value: () => S.initials, max: 3, filter: cleanIni, onInput: (v) => { if (v.length) setIni(v); } });
    for (let i = 0; i < 3; i++) a.push({ label: () => 'Letra ' + (i + 1) + ':  ' + ini()[i], dec: () => setAt(i, -1), inc: () => setAt(i, 1) });
    a.push({ label: 'LISTO', primary: true, onClick: () => G.ui.pop() });
    return { title: 'INICIALES', lines: ['Así aparecerás en la tabla de puntuaciones', { t: () => ini().split('').join(' '), cls: 'big' }], items: a, primary: () => G.ui.pop() };
  }
  // misiones del día: avance de cada una (se renuevan cada día; cada una da +1000 puntos)
  function missionsMenu() {
    const M = G.missions; if (M.day !== today()) M.load();
    return { title: 'MISIONES DE HOY', lines: [{ t: M.count + ' de 3 cumplidas · se renuevan cada día · cada una da +1000 pts' + (G.demo ? ' · en la demostración no cuentan' : ''), cls: 'small' }],
      rows: { cols: [{ t: '', w: 50, a: 'center' }, { t: 'MISIÓN', w: 560 }, { t: 'AVANCE', w: 200, a: 'right' }], data: M.rows() }, items: [back], foot: vrOn() ? 'Y para volver' : 'Esc para volver' };
  }
  function achievementsMenu(page = 0) {
    const P = G.progress, per = 8, pages = Math.ceil(ACHIEVEMENTS.length / per); let pg = clamp(page, 0, pages - 1);
    const CNT = { k100: ['kills', 100], k1000: ['kills', 1000], thrower: ['thrown', 25], shotgun: ['shotgun', 100], ray: ['ray', 50], elites: ['elites', 25], bombardero: ['bombers', 10], demolish: ['cars', 5] };   // 5.4: avance de los logros que cuentan
    const prog = (a) => { const c = CNT[a.id]; if (!c || P.got[a.id]) return a.desc; const v = Math.min(c[1], (P.tot && P.tot[c[0]]) || 0); return a.desc + ' (' + v + '/' + c[1] + ')'; };
    const list = () => ACHIEVEMENTS.slice(pg * per, pg * per + per).map((a) => ({ ...a, desc: prog(a), got: !!P.got[a.id] }));
    return { title: () => 'LOGROS  ' + P.count() + ' / ' + ACHIEVEMENTS.length, badges: list, items: [{ label: () => 'Página  ' + (pg + 1) + ' / ' + pages, dec: () => { pg = (pg - 1 + pages) % pages; }, inc: () => { pg = (pg + 1) % pages; } }, back],
      lines: G.demo ? [{ t: 'En el modo demostración no se desbloquean logros.', cls: 'small' }] : [] };
  }
  function topMenu(mode = 'normal', hl = null) {
    let m = mode; const modes = Object.keys(MODES);
    const rows = () => { const L = G.progress.top[m] || []; if (m === 'jefes') return { cols: [{ t: '#', w: 50 }, { t: 'NOMBRE', w: 130 }, { t: 'JEFES', w: 110, a: 'center' }, { t: 'TIEMPO', w: 130, a: 'center' }, { t: 'PUNTAJE', w: 170, a: 'right' }, { t: 'ARENA', w: 140, a: 'center' }, { t: 'FECHA', w: 170, a: 'right' }],
      data: L.map((e, i) => [i + 1, e.n, e.w + '/' + RUSH.length, e.t ? fmtT(e.t) : '-', fmt(e.s), e.a || 'PATIO', e.d || '']), hl: hl && hl.mode === m ? L.indexOf(hl.e) : -1, empty: 'Todavía no hay partidas en este modo' };
      return { cols: [{ t: '#', w: 50 }, { t: 'NOMBRE', w: 130 }, { t: 'PUNTAJE', w: 180, a: 'right' }, { t: 'OLEADA', w: 120, a: 'center' }, { t: 'RANGO', w: 100, a: 'center' }, { t: 'ARENA', w: 140, a: 'center' }, { t: 'FECHA', w: 170, a: 'right' }],
      data: L.map((e, i) => [i + 1, e.n, fmt(e.s) + (e.x ? ' ×' + e.x : ''), e.w, e.r || '-', e.a || 'PATIO', e.d || '']), hl: hl && hl.mode === m ? L.indexOf(hl.e) : -1, empty: 'Todavía no hay partidas en este modo' }; };
    return { title: 'PUNTUACIONES', rows, items: [{ label: () => 'Modo  ' + MODES[m], dec: () => { m = cyc(modes, m, -1); }, inc: () => { m = cyc(modes, m, 1); } }, back], lines: [{ t: 'Top 10 guardado en este navegador · ×N = partida con modificadores', cls: 'small' }] };
  }
  // MODIFICADORES: se eligen antes de jugar; cada uno cambia las reglas y multiplica los puntos
  function modsMenu() {
    const S = G.settings, has = (id) => (S.mods || []).includes(id);
    let last = null; const tog = (id) => { last = id; const a = new Set(S.mods || []); if (a.has(id)) a.delete(id); else a.add(id); S.mods = MODS.map((m) => m.id).filter((x) => a.has(x)); saveSettings(); G.ui.refresh(); };
    const items = MODS.map((m) => ({ label: () => (has(m.id) ? '✓ ' : '· ') + m.name + '  ×' + m.x.toFixed(2), onClick: () => tog(m.id), sub: m.desc }));
    items.push({ label: 'QUITAR TODOS', onClick: () => { S.mods = []; saveSettings(); G.ui.refresh(); } }, back);
    return { title: 'MODIFICADORES', grid: true, lines: [{ t: 'Cambian las reglas de tus partidas normales e infinitas (no del tutorial, la demostración ni los jefes seguidos). No son niveles de dificultad: cada uno multiplica tus puntos.', cls: 'small' },
      { t: () => { const a = S.mods || []; return a.length ? 'Activos: ' + modNames(a) + ' · puntos ×' + modMult(a).toFixed(2) : 'Ninguno activo · puntos ×1.00'; }, cls: 'big' },
      { t: () => (last ? MOD_BY[last].name + ': ' + MOD_BY[last].desc : 'Toca un modificador para activarlo o quitarlo.'), cls: 'small', pc: false }], items };   // 5.4: en PC la descripción va dentro de cada botón
  }
  // RETO SEMANAL: mismas oleadas, jefes y modificadores para toda la semana; tabla solo en este dispositivo
  function weeklyMenu(play = () => G.newGame({ weekly: true })) {
    const w = weeklyChallenge(), L = weeklyBoard(w.id).list;
    const lines = [{ t: 'Semana ' + w.week + ' · ' + w.range, cls: 'big' }, { t: 'Modificadores: ' + modNames(w.mods) + ' · puntos ×' + modMult(w.mods).toFixed(2), cls: 'small' },
      { t: 'Toda la semana salen las mismas oleadas, jefes y eventos. El lunes cambia el reto y empieza una tabla nueva.', cls: 'small' }];
    if (L.length) L.forEach((r, i) => lines.push({ t: '#' + (i + 1) + '  ' + r.n + '  ' + fmt(r.s) + ' pts · oleada ' + r.w + ' · ' + r.r + ' · ' + r.d, cls: 'small' }));
    else lines.push({ t: 'Aún no hay puntajes esta semana en este dispositivo.', cls: 'small' });
    return { title: 'RETO SEMANAL', lines, items: [{ label: 'JUGAR EL RETO', primary: true, onClick: play }, back] };
  }
  function bestiaryMenu() { return G.bestiary.menu(back); }
  function legacyMenu() { return G.legacy.menu(back); }
  // RETO CON CÓDIGO: copia el código de tu última partida o escribe el de alguien más para jugar sus mismas oleadas
  function codeMenu(play = (ch) => G.newGame({ chal: ch })) {
    const st = codeStore(); let typed = st.typed || '', pos = 0, msg = '';
    const keep = () => { const s2 = codeStore(); s2.typed = typed; codeSave(s2); };
    const ch = () => decodeRun(typed), mine = st.mine;
    const show = () => (typed + '·'.repeat(CODE_LEN)).slice(0, CODE_LEN).split('').map((c, i) => (i === pos ? '[' + c + ']' : c) + (i % 4 === 3 && i < CODE_LEN - 1 ? ' ' : '')).join('');
    const setCh = (d) => { const t = (typed + '0'.repeat(CODE_LEN)).slice(0, CODE_LEN).split(''); const k = ALPHABET.indexOf(t[pos]); t[pos] = ALPHABET[(Math.max(0, k) + d + ALPHABET.length) % ALPHABET.length]; typed = t.join(''); keep(); };
    const go = () => {
      const c = ch(); if (!c) { msg = typed.length < CODE_LEN ? 'Al código le faltan ' + (CODE_LEN - typed.length) + ' caracteres.' : 'Ese código no es válido: revisa que esté bien escrito.'; G.audio.play('lock'); G.ui.refresh(); return; }
      if (c.arena !== ARENA.id) { try { localStorage.setItem(PENDING, c.code); } catch (e) { /* sin almacenamiento */ } G.ui.toast('CARGANDO ' + c.arenaName, 3, 'El reto se juega en esa arena'); chooseArena(c.arena); return; }
      play(c);
    };
    const info = () => { const c = ch(); if (!typed) return 'Escribe el código que te pasaron (14 caracteres; los guiones no importan).'; if (!c) return typed.length < CODE_LEN ? 'Faltan ' + (CODE_LEN - typed.length) + ' caracteres.' : 'Código no válido.';
      return 'Reto: ' + c.arenaName + ' · ' + (c.mods.length ? modNames(c.mods) : 'sin modificadores') + ' · meta ' + fmt(c.score) + ' pts (oleada ' + c.wave + ')' + (c.arena !== ARENA.id ? ' · cambia de arena y recarga' : ''); };
    const lines = [{ t: 'Cada partida usa una semilla: con el código, otra persona juega las mismas oleadas, jefes, eventos y modificadores, y al final ve si superó tu puntaje. Las mejoras permanentes no cuentan en estos retos.', cls: 'small' },
      { t: mine ? 'Tu último código: ' + pretty(mine.c) + '  (' + mine.a + ' · ' + fmt(mine.s) + ' pts · oleada ' + mine.w + ')' : 'Termina una partida para tener tu código.', cls: mine ? 'big' : 'small' },
      { t: () => (vrOn() ? 'Código: ' + show() : ''), cls: 'big', pc: false }, { t: () => msg || info(), cls: 'small' }];
    for (const r of st.played.slice(0, 3)) lines.push({ t: (r.ok ? '✓ ' : '· ') + pretty(r.c) + ': ' + fmt(r.s) + ' de ' + fmt(r.goal) + ' pts · ' + r.d, cls: 'small' });
    const items = [];
    if (mine && !vrOn()) items.push({ label: 'COPIAR MI CÓDIGO', onClick: () => { const t = pretty(mine.c); try { navigator.clipboard.writeText(t).then(() => { msg = 'Copiado: ' + t; G.ui.refresh(); }, () => { msg = 'No se pudo copiar; escríbelo: ' + t; G.ui.refresh(); }); } catch (e) { msg = 'Tu código: ' + t; } } });
    items.push({ input: true, label: 'Código de reto:', value: () => pretty(typed), max: CODE_LEN + 4, filter: (v) => v.toUpperCase(), onInput: (v) => { typed = cleanCode(v); msg = ''; keep(); G.ui.refresh(); const inp = G.ui.el.menu.querySelector('input'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } } });
    items.push({ label: () => 'Posición  ' + (pos + 1) + ' / ' + CODE_LEN, vrOnly: true, dec: () => { pos = (pos - 1 + CODE_LEN) % CODE_LEN; }, inc: () => { pos = (pos + 1) % CODE_LEN; } });
    items.push({ label: () => 'Carácter  ' + ((typed + '0'.repeat(CODE_LEN))[pos]), vrOnly: true, dec: () => { setCh(-1); msg = ''; }, inc: () => { setCh(1); msg = ''; } });
    if (mine) items.push({ label: 'USAR MI CÓDIGO', onClick: () => { typed = mine.c; keep(); msg = 'Vas a jugar tu propia partida otra vez para mejorarla.'; } });
    items.push({ label: 'JUGAR ESTE RETO', primary: true, onClick: go }, { label: 'BORRAR', onClick: () => { typed = ''; pos = 0; msg = ''; keep(); } }, back);
    return { title: 'RETO CON CÓDIGO', grid: true, lines, items, foot: vrOn() ? 'Y para volver' : 'Esc para volver' };
  }
  // APARIENCIA: colores de armas y guantes que se desbloquean con logros (se ven en las manos y en el visor)
  function looksMenu() {
    const S = G.settings, W = G.weapons, cur = (L, k) => L.find((s) => s.id === S[k]) || L[0];
    const why = (s) => (W.skinOk(s) ? '' : 'Se desbloquea con el logro «' + ACH_BY_ID[s.need].title + '»: ' + ACH_BY_ID[s.need].desc.replace(/\.$/, '').toLowerCase() + '.');
    const upd = () => { W.applySkin(); G.bestiary.preview(W.previewModel()); G.ui.refresh(); };
    const cyc = (L, k, d) => { let i = L.indexOf(cur(L, k)); i = (i + d + L.length) % L.length; S[k] = L[i].id; saveSettings(); upd(); };
    const lab = (L, k, t) => () => { const s = cur(L, k); return t + '  ' + s.name + (W.skinOk(s) ? '' : ' (bloqueado)'); };
    const n = () => [...SKINS_W, ...SKINS_G].filter((s) => W.skinOk(s)).length;
    G.bestiary.preview(W.previewModel());
    return { title: 'APARIENCIA', view: G.bestiary.canvas, grid: true,
      lines: [{ t: () => 'Desbloqueados ' + n() + ' de ' + (SKINS_W.length + SKINS_G.length) + ' · los logros te dan colores nuevos', cls: 'small' },
        { t: () => (why(cur(SKINS_W, 'skinW')) || why(cur(SKINS_G, 'skinG')) || 'Los guantes cambian el color de la mira, el destello y el medidor de cada mano.'), cls: 'small' }],
      items: [{ label: lab(SKINS_W, 'skinW', 'Armas'), dec: () => cyc(SKINS_W, 'skinW', -1), inc: () => cyc(SKINS_W, 'skinW', 1) }, { label: lab(SKINS_G, 'skinG', 'Guantes'), dec: () => cyc(SKINS_G, 'skinG', -1), inc: () => cyc(SKINS_G, 'skinG', 1) }, back] };
  }
  function demoMenu() {
    return { title: 'DEMOSTRACIÓN', grid: true, lines: [{ t: 'Arranca directo en una oleada fuerte o contra un jefe, con mejoras ya puestas. No cuenta para récords ni logros.', cls: 'small' }],
      items: [{ label: 'JEFES (' + DEMO_BOSSES.length + ')', primary: true, onClick: () => G.ui.push(bossDemoMenu()) }, { label: 'MINI JEFES (' + MINI_DEMOS.length + ')', onClick: () => G.ui.push(miniDemoMenu()) }, ...DEMOS.map((d) => ({ label: d.label, onClick: () => G.startDemo(d) })), back] };
  }
  function bossDemoMenu() {
    return { title: 'JEFES', grid: true, lines: [{ t: 'Cada oleada de jefe tiene un jefe clásico y uno nuevo: se alternan de una partida a otra.', cls: 'small' }], items: [...DEMO_BOSSES.map((d) => ({ label: d.label, onClick: () => G.startDemo(d) })), back] };
  }
  function miniDemoMenu() {
    return { title: 'MINI JEFES', grid: true, lines: [{ t: 'Enemigos enormes con nombre y ataques especiales, en las oleadas ' + [...new Set(MINI_DEMOS.map((d) => d.wave))].sort((a, b) => a - b).join(', ') + '. Ordenados por oleada.', cls: 'small' }], items: [...MINI_DEMOS.map((d) => ({ label: d.label, onClick: () => G.startDemo(d) })), back] };
  }
  // elegir arena: se guarda y se recarga (solo se construye la elegida); en VR, después hay que volver a entrar
  function arenaMenu() {
    return { title: 'ARENA', grid: false,
      lines: [...ARENAS.map((a) => ({ t: a.name + ': ' + a.desc, cls: 'small' })), { t: 'Cambiar de arena recarga el juego' + (vrOn() ? ' y sale de VR: luego pulsa otra vez ENTRAR EN VR.' : '.'), cls: 'small warn' }],
      items: [...ARENAS.map((a) => ({ label: (a.id === ARENA.id ? '✓  ' : '') + a.name, primary: a.id === ARENA.id, onClick: () => { if (a.id === ARENA.id) G.ui.back(); else { G.ui.toast('CARGANDO ' + a.name, 3); chooseArena(a.id); } } })), back], foot: vrOn() ? 'Y para volver' : 'Esc para volver' };
  }
  G.titleMenu = titleMenu;
  G.menus = { pauseMenu, codeMenu, legacyMenu, settingsMenu, achievementsMenu, topMenu, demoMenu, arenaMenu, missionsMenu, modsMenu, weeklyMenu, bestiaryMenu, titleMenu, looksMenu };
  // 5.2: brillo también desde la pausa (se ajusta viendo la arena detrás del menú)
  function brightItem() {
    const S = G.settings, step = (d) => { S.bright = clamp(Math.round(((S.bright || 1) + d) * 100) / 100, 0.6, 1.5); saveSettings(); };
    return { label: () => 'Brillo  ' + Math.round((S.bright || 1) * 100) + '%', dec: () => step(-0.05), inc: () => step(0.05) };
  }
  function pauseMenu() {
    const up = Object.entries(G.upgrades).filter(([, n]) => n > 0).map(([id, n]) => BY_ID[id].title + (n > 1 ? ' ×' + n : '')).join(' · ');
    const T = G.tutorial, where = T.on ? 'Tutorial · paso ' + clamp(T.i + 1, 1, T.STEPS.length) + ' de ' + T.STEPS.length : G.rush ? 'Jefes seguidos · jefe ' + Math.max(1, G.waves.rushI) + ' de ' + RUSH.length + ' · tiempo ' + fmtT(G.rushT) : 'Oleada ' + G.wave + ' · ' + fmt(G.score.value) + ' pts';
    const why = G.pauseWhy === 'hands' ? [{ t: () => needCtrl() ? 'Soltaste los controles: tómalos para seguir jugando. Con las manos puedes usar este menú (apunta y junta el índice con el pulgar).' : 'Controles listos: elige CONTINUAR.', cls: 'warn' }]
      : G.pauseWhy === 'system' ? [{ t: 'Pausa automática: abriste el menú del visor o te lo quitaste.', cls: 'small' }] : [];
    const ev = G.events && G.events.cur && EVENTS[G.events.cur], mods = G.mods && G.mods.size ? [...G.mods] : null;   // 5.4: recuerda el evento en curso y los modificadores activos
    const extra = [...(ev ? [{ t: 'Evento ' + ev.name + ': ' + ev.hint, cls: 'small' }] : []), ...(mods && !(G.story && G.story.active) ? [{ t: 'Modificadores: ' + modNames(mods) + ' · puntos ×' + modMult(mods).toFixed(2), cls: 'small' }] : [])];
    const def = { title: 'PAUSA', grid: true, lines: [where + ' · ' + ARENA.name + (G.demo ? ' · DEMO' : ''), ...why, ...extra, ...(up ? [{ t: 'Mejoras: ' + up, cls: 'small' }] : [])], primary: () => G.resume(), foot: vrOn() ? (G.settings.lefty ? 'Botón B para continuar' : 'Botón Y para continuar') : 'P o Esc para continuar',
      items: [{ label: 'CONTINUAR', primary: true, onClick: () => G.resume() }, brightItem(), ...(T.on ? [{ label: 'SALTAR TUTORIAL', onClick: () => { G.resume(); T.finish(true); } }] : []), { label: 'MISIONES ' + G.missions.count + '/3', onClick: () => G.ui.push(missionsMenu()) }, { label: 'AJUSTES', onClick: () => G.ui.push(settingsMenu()) }, { label: 'LOGROS', onClick: () => G.ui.push(achievementsMenu()) },
        { label: 'PUNTUACIONES', onClick: () => G.ui.push(topMenu(G.rush ? 'jefes' : G.endless ? 'infinito' : 'normal')) }, { label: 'MODO FOTO', vr: false, onClick: () => G.capture.startPhoto() }, ...(G.mr ? [] : [{ label: 'LABORATORIO GRÁFICO', onClick: () => G.lab.open() }]), ...(G.touch ? [] : [{ label: () => G.coop.on ? 'QUITAR JUGADOR 2' : 'AGREGAR JUGADOR 2 (DRON)', onClick: () => { G.coop.set(!G.coop.on); G.ui.refresh(); } }]), { label: 'REINICIAR PARTIDA', onClick: () => G.restartRun() }, { label: 'SALIR AL MENÚ', onClick: () => G.toMenu() }] };
    return G.story && G.story.active ? G.story.patchPause(def) : def;
  }
  function titleMenu() {
    const L = G.settings.lefty;
    return { title: 'PATIO URBANO VR', lines: [{ t: 'ASALTO NOCTURNO', cls: 'big' }, 'Gatillo: disparar · Grip: jalar, agarrar y lanzar objetos', L ? 'Palanca der.: moverte · Palanca izq.: girar' : 'Palanca izq.: moverte · Palanca der.: girar',
      (L ? 'X: esquivar · Y: tiempo bala · A: ventilar · B: pausa' : 'A: esquivar · B: tiempo bala · X: ventilar · Y: pausa') + ' · palanca de giro ↑: pulso', G.score.best ? 'Récord local: ' + fmt(G.score.best) + ' pts' : ''],
      primary: () => G.newGame(), grid: true, items: [{ label: 'COMENZAR', primary: true, onClick: () => G.newGame() }, { label: 'MODO HISTORIA', primary: true, onClick: () => G.ui.push(G.story.menu()) }, { label: 'TUTORIAL', onClick: () => G.newGame({ tutorial: true }) }, { label: 'RETO SEMANAL', onClick: () => G.ui.push(weeklyMenu()) }, { label: () => 'BESTIARIO  ' + G.bestiary.count() + '/' + BEASTS.length, onClick: () => G.ui.push(bestiaryMenu()) }, { label: 'APARIENCIA', onClick: () => G.ui.push(looksMenu()) }, { label: 'RETO CON CÓDIGO', onClick: () => G.ui.push(codeMenu()) }, { label: () => 'MEJORAS PERMANENTES  ' + G.legacy.owned() + '/' + G.legacy.total(), onClick: () => G.ui.push(legacyMenu()) }, { label: () => 'MODIFICADORES' + ((G.settings.mods || []).length ? ' ×' + modMult(G.settings.mods).toFixed(2) : ''), onClick: () => G.ui.push(modsMenu()) }, { label: 'JEFES SEGUIDOS', onClick: () => G.newGame({ rush: true }) }, { label: 'DEMOSTRACIÓN', onClick: () => G.ui.push(demoMenu()) }, ...(G.mr ? [] : [{ label: 'LABORATORIO GRÁFICO', onClick: () => { try { G.lab.fromCover(); } catch (e) { G.report('laboratorio gráfico', e); } } }]), { label: 'MISIONES ' + G.missions.count + '/3', onClick: () => G.ui.push(missionsMenu()) }, { label: 'ARENA: ' + ARENA.short, onClick: () => G.ui.push(arenaMenu()) },
        { label: () => 'LOGROS  ' + G.progress.count() + '/' + ACHIEVEMENTS.length, onClick: () => G.ui.push(achievementsMenu()) }, { label: 'PUNTUACIONES', onClick: () => G.ui.push(topMenu()) },
        { label: 'AJUSTES', onClick: () => G.ui.push(settingsMenu()) }, { label: 'MODO FIESTA', onClick: () => G.ui.push(G.extras.partyMenu()) }, { label: 'GALERÍA DE TIRO', onClick: () => G.play2.startGallery() }, { label: 'MÁS OPCIONES', onClick: () => G.ui.push(G.extras.settingsMenu()) }, { label: 'SALIR DE VR', onClick: () => { const s = renderer.xr.getSession(); if (s) s.end(); } }] };
  }
  // al terminar: puntaje, rango, top 10, mejor partida y logros (se calcula una sola vez por partida)
  function finishRun(win) {
    if (endCache) return endCache; const P = G.player, S = G.score, rank = S.rank(win), mode = G.rush ? 'jefes' : G.endless ? 'infinito' : 'normal', beaten = G.rush ? Math.max(0, G.waves.rushI - (win ? 0 : 1)) : 0;
    newRecord = G.demo ? false : S.commit(G.wave); const acc = P.stats.shots ? Math.round(100 * P.stats.hits / P.stats.shots) : 0;
    const e = { n: G.settings.initials, s: Math.round(S.value), w: G.rush ? beaten : G.wave, r: rank, d: new Date().toLocaleDateString('es-MX'), a: ARENA.short, ...(G.rush ? { t: Math.round(G.rushT) } : {}), ...(G.modMult !== 1 ? { x: G.modMult } : {}) };
    let pos = 0, wpos = 0; if (G.weekly && !G.demo) { wpos = weeklySubmit(G.weekly.id, e); lastEntry = null; } else { pos = G.progress.submit(mode, e); lastEntry = pos ? { mode, e } : null; }
    const best = G.demo ? false : G.stats.commitBest({ score: Math.round(S.value), wave: G.wave, rank, acc, kills: S.kills, combo: S.maxCombo, time: Math.round(playTime), mode, date: e.d });
    G.progress.onRunEnd(win && !G.rush, rank); if (G.rush) G.progress.onRush(win);
    // mejoras permanentes: la chatarra recogida pasa a la reserva (una sola vez aunque sigas en el infinito)
    const ghostNew = G.demo ? false : G.ghost.commit(S.value, G.wave);
    const banked = G.demo ? 0 : G.legacy.earn((G.scrapEarned || 0) - (G.scrapBanked || 0)); G.scrapBanked = G.scrapEarned || 0;
    // código para retar a otros con esta misma partida (no en la demostración, jefes seguidos ni el reto semanal)
    let code = null;
    if (!G.demo && !G.rush && !G.weekly && G.runSeed != null && G.wave >= 1) {
      code = encodeRun({ arena: ARENA.id, mods: [...(G.mods || [])], bp: G.bossPick, seed: G.runSeed, wave: G.wave, score: S.value });
      const st = codeStore(); st.mine = { c: code, a: ARENA.short, s: Math.round(S.value), w: G.wave, d: e.d };
      if (G.chal) { const rec = { c: G.chal.code, goal: G.chal.score, s: Math.round(S.value), w: G.wave, ok: S.value > G.chal.score, d: e.d }; if (G.chalLogged && st.played[0] && st.played[0].c === rec.c) st.played[0] = rec; else st.played.unshift(rec); st.played = st.played.slice(0, 5); G.chalLogged = true; }
      codeSave(st);
    }
    return (endCache = { rank, acc, pos, wpos, mode, best, beaten, banked, code, ghostNew });
  }
  function endMenu(win) {
    const S = G.score, f = finishRun(win), cp = G.checkpoint, can = !win && !G.rush && cp && cp.wave >= 2;
    const lines = [{ t: f.rank, cls: 'rank' }, { t: 'PUNTAJE  ' + fmt(S.value) + (G.endless ? '  ·  INFINITO (mejor oleada ' + Math.max(S.bestInf, G.wave) + ')' : ''), cls: 'big' }, newRecord ? '¡NUEVO RÉCORD!' + (f.pos ? ' · #' + f.pos + ' del top 10 (' + MODES[f.mode] + ')' : '') : f.pos ? 'Entraste al top 10: puesto #' + f.pos + ' (' + MODES[f.mode] + ')' : (G.rush ? (win ? 'Venciste a los 8 jefes en ' + fmtT(G.rushT) + '.' : 'Venciste a ' + f.beaten + ' de los 8 jefes · tiempo ' + fmtT(G.rushT) + '.') : win ? 'Derrotaste ' + (G.bossPick && G.bossPick[3] ? 'al Kraken' : 'al Leviatán') + ' y aseguraste el patio.' : 'Llegaste a la oleada ' + G.wave + '.')];
    if (G.rush && !G.demo) { const L = G.progress.top.jefes || [], b = L.find((x) => x.w >= RUSH.length && x.t); if (b) lines.push({ t: 'Mejor tiempo (8 jefes): ' + fmtT(b.t) + ' · ' + b.n, cls: 'small' }); }
    if (G.weekly) lines.push({ t: 'Reto semanal (' + G.weekly.range + '): ' + (f.wpos ? 'puesto #' + f.wpos + ' en este dispositivo' : 'no entraste al top 10 de esta semana'), cls: 'small' });
    if (G.mods && G.mods.size) lines.push({ t: 'Modificadores: ' + modNames(G.mods) + ' · puntos ×' + G.modMult.toFixed(2), cls: 'small' });
    if (G.chal) lines.push({ t: S.value > G.chal.score ? '¡Superaste el reto con código! Meta ' + fmt(G.chal.score) + ' pts (oleada ' + G.chal.wave + ')' : 'Reto con código: la meta era ' + fmt(G.chal.score) + ' pts (oleada ' + G.chal.wave + '); te faltaron ' + fmt(Math.max(0, G.chal.score - Math.round(S.value))), cls: S.value > G.chal.score ? 'big' : 'small' });
    if (f.ghostNew) lines.push({ t: 'Nuevo fantasma: tu siguiente partida en esta arena correrá contra esta.', cls: 'small' });
    if (f.code || f.banked) lines.push({ t: [f.code ? 'Tu código para retar a otros: ' + pretty(f.code) : '', f.banked ? 'reserva para mejoras permanentes +' + f.banked + ' (tienes ' + G.legacy.bank + ')' : ''].filter(Boolean).join(' · '), cls: 'small' });
    lines.push({ t: 'Arena: ' + ARENA.name, cls: 'small', vr: false });
    if (G.demo) lines.push({ t: 'Modo demostración: no cuenta para récords, logros ni misiones.', cls: 'small' });
    else { const M = G.missions, md = M.count - (M.c0 || 0); lines.push({ t: 'Misiones de hoy: ' + M.count + ' de 3' + (md > 0 ? ' · cumpliste ' + md + ' en esta partida' : M.count < 3 ? ' · siguiente: ' + ((t) => t.charAt(0).toLowerCase() + t.slice(1))(M.list.find((m) => !m.done).text) : ' · ¡todas listas!'), cls: 'small' }); }
    if (can) lines.push({ t: 'Puedes continuar desde el inicio de la oleada ' + cp.wave + ' con las mejoras que tenías en ese momento (tu puntaje vuelve al de entonces).', cls: 'small', vr: false });
    const items = G.rush ? [{ label: win ? 'JUGAR OTRA VEZ' : 'REINTENTAR', primary: true, onClick: () => G.newGame({ rush: true }) }, { label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }]
      : win ? [{ label: 'SEGUIR (MODO INFINITO)', primary: true, onClick: () => G.keepPlaying() }, { label: 'TERMINAR', onClick: () => G.toMenu() }]
      : can ? [{ label: 'CONTINUAR · OLEADA ' + cp.wave, primary: true, onClick: () => G.continueRun() }, { label: 'EMPEZAR DE CERO', onClick: () => G.restartRun() }]
        : [{ label: 'REINTENTAR', primary: true, onClick: () => G.restartRun() }, { label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }];
    items.push({ label: 'ESTADÍSTICAS', onClick: () => G.ui.push(statsMenu()) });
    if (!G.demo) items.push({ label: 'MISIONES ' + G.missions.count + '/3', onClick: () => G.ui.push(missionsMenu()) });
    if (f.code) items.push({ label: 'RETO CON CÓDIGO', vr: false, onClick: () => G.ui.push(codeMenu()) });                 // (en VR están en el menú principal)
    if (!G.demo) items.push({ label: 'MEJORAS PERMANENTES', vr: false, onClick: () => G.ui.push(legacyMenu()) });
    if (can) items.push({ label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }); else if (win && !G.rush) items.push({ label: 'JUGAR DE NUEVO', onClick: () => G.newGame() });
    if (lastEntry) { const le = lastEntry; items.push({ label: 'PUNTUACIONES', onClick: () => G.ui.push(topMenu(le.mode, le)) }, { label: () => 'INICIALES: ' + G.settings.initials, onClick: () => G.ui.push(initialsMenu(le)) }); }
    try { G.extras.endHook(win, f, lines, items); } catch (e) { G.report('fin de partida', e); }
    return { title: win ? (G.rush ? '¡JEFES SEGUIDOS COMPLETADO!' : '¡VICTORIA!') : 'FIN DE LA PARTIDA', primary: items[0].onClick, grid: true, foot: 'Tiempo ' + mmss(playTime) + ' · Récord local ' + fmt(S.best) + ' pts', lines,
      stats: [G.rush ? ['JEFES', f.beaten + ' / ' + RUSH.length] : ['OLEADA', G.wave], G.rush ? ['TIEMPO', fmtT(G.rushT)] : ['BAJAS', S.kills], ['PRECISIÓN', f.acc + '%'], ['MEJOR COMBO', S.maxCombo], ['DAÑO HECHO', fmt(G.stats.dealt)], ['DAÑO RECIBIDO', fmt(G.stats.taken)]], items };
  }
  function statsMenu() {
    const b = G.stats.best, lines = G.stats.lines(playTime).map((t) => ({ t }));
    if (b) lines.push({ t: 'Tu mejor partida: ' + fmt(b.score) + ' pts · oleada ' + b.wave + ' · rango ' + b.rank + ' · precisión ' + b.acc + '% · ' + b.date, cls: 'small' });
    return { title: 'ESTADÍSTICAS', lines, items: [back] };
  }

  /* ───── portada (PC): récord, top 10, logros y botones extra ───── */
  function updateCover() {
    const $ = (id) => document.getElementById(id), r = $('record'), P = G.progress, b = G.stats.best;
    if (r) r.textContent = G.score.best ? 'RÉCORD LOCAL: ' + fmt(G.score.best) + ' pts · oleada ' + G.score.bestWave + (b ? ' · mejor partida rango ' + b.rank : '') : '';
    const ach = $('achCount'); if (ach) ach.textContent = P.count() + ' / ' + ACHIEVEMENTS.length;
    const ini = $('iniIn'); if (ini && document.activeElement !== ini) ini.value = G.settings.initials;
    const K = G.settings.keys, kb = (a) => '<kbd>' + keyName(K[a]).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;')) + '</kbd>', pk = $('pcKeys');
    if (pk) pk.innerHTML = [[kb('up') + kb('left') + kb('down') + kb('right'), 'Moverse · ' + kb('sprint') + ' correr'], ['<kbd>Ratón</kbd>', 'Apuntar · <b>clic izquierdo</b>: disparar (alterna las 2 armas)'], ['<kbd>Clic der.</kbd>' + kb('grab'), 'Jalar / agarrar objetos · al soltar, lo lanzas'],
      [kb('dash'), 'Esquivar (instante de invulnerabilidad)'], [kb('slowmo'), 'Tiempo bala · ' + kb('vent') + ' ventilar armas'], [kb('pulse'), 'PULSO: onda que aturde y daña (se carga con tus bajas)'], ['<kbd>1</kbd>–<kbd>5</kbd>', 'Elegir arma · rueda, ' + kb('prev') + kb('next') + ' cambiar · 1–4 elige mejora'],
      [kb('pause'), 'Pausa · ' + kb('mute') + ' silenciar · ' + kb('fps') + ' medidor de FPS · ' + kb('map') + ' mapa de la arena'], ['<kbd>Mando</kbd>', 'Xbox o PlayStation: palancas, RT dispara, LT agarra (lista en Ajustes › Controles)']].map(([k, t]) => '<li>' + k + '<span>' + t + '</span></li>').join('');
    const mi = $('coverMis'); if (mi) { const M = G.missions; if (M.day !== today()) M.load(); mi.innerHTML = M.list.map((m) => '<li class="' + (m.done ? 'ok' : '') + '"><i>' + (m.done ? '✓' : '') + '</i><span>' + m.text + '</span><b>' + (m.done ? 'LISTA' : Math.floor(m.p) + ' / ' + m.n) + '</b><em style="width:' + Math.round(100 * Math.min(1, m.p / m.n)) + '%"></em></li>').join(''); }
    const tb = $('coverTop'); if (tb) { tb.innerHTML = ''; for (const m of Object.keys(MODES)) { const L = P.top[m] || [], d = document.createElement('div'); d.className = 'ctop'; const h = document.createElement('h3'); h.textContent = MODES[m]; d.appendChild(h); if (!L.length) { const p = document.createElement('p'); p.textContent = 'Sin partidas todavía'; d.appendChild(p); } L.slice(0, 5).forEach((e, i) => { const p = document.createElement('p'); p.innerHTML = '<b></b><span></span><em></em>'; p.children[0].textContent = (i + 1) + '. ' + e.n; p.children[1].textContent = m === 'jefes' ? (e.t ? fmtT(e.t) : fmt(e.s)) : fmt(e.s); p.children[2].textContent = m === 'jefes' ? e.w + '/' + RUSH.length + ' jefes' : 'oleada ' + e.w; d.appendChild(p); }); tb.appendChild(d); } }
  }
  G.updateCover = updateCover;
  const openFromCover = (def) => { G.audio.init(); G.ui.showMenu(def); document.body.classList.add('covermenu'); };
  const closeCoverMenu = () => { G.ui.hideMenu(); document.body.classList.remove('covermenu'); updateCover(); };
  G.coverButtons = () => {
    const $ = (id) => document.getElementById(id);
    const wrap = (def) => ({ ...def, back: closeCoverMenu, items: (def.items || []).map((it) => it === back || it.label === 'VOLVER' ? { label: 'VOLVER', onClick: closeCoverMenu } : it) });
    if ($('btnDemo')) $('btnDemo').onclick = () => openFromCover(wrap(demoMenu()));
    if ($('btnAch')) $('btnAch').onclick = () => openFromCover(wrap(achievementsMenu()));
    if ($('btnTop')) $('btnTop').onclick = () => openFromCover(wrap(topMenu()));
    if ($('btnSet')) $('btnSet').onclick = () => openFromCover(wrap(settingsMenu()));
    // cada modo arranca en el dispositivo en el que estás: en el visor entra a VR y empieza ahí mismo
    const start = (o) => (G.device === 'quest' && navigator.xr ? (G.vrPending = o || {}, G.startVR()) : G.isPhone ? G.startPhone(o) : G.startPC(o));
    G.coverStart = start;             // en un teléfono, el tutorial y los jefes seguidos arrancan en modo teléfono
    if ($('btnTut')) $('btnTut').onclick = () => { if (!$('btnPC').disabled) start({ tutorial: true }); };
    if ($('btnRush')) $('btnRush').onclick = () => { if (!$('btnPC').disabled) start({ rush: true }); };
    if ($('btnLooks')) $('btnLooks').onclick = () => openFromCover(wrap(looksMenu()));
    if ($('btnBeast')) $('btnBeast').onclick = () => openFromCover(wrap(bestiaryMenu()));
    if ($('btnMods')) $('btnMods').onclick = () => openFromCover(wrap(modsMenu()));
    const playCode = (c) => { if ($('btnPC').disabled) return; G.ui.hideMenu(); start({ chal: c }); };
    if ($('btnCode')) $('btnCode').onclick = () => openFromCover(wrap(codeMenu(playCode)));
    if ($('btnLegacy')) $('btnLegacy').onclick = () => openFromCover(wrap(legacyMenu()));
    if ($('btnLab')) $('btnLab').onclick = () => { if ($('btnPC').disabled && $('btnPhone').disabled) return; if (G.isPhone) setTouch(true); try { G.lab.fromCover(); } catch (e) { G.report('laboratorio gráfico', e); } };   // laboratorio gráfico (5.1)
    if ($('btnParty')) $('btnParty').onclick = () => openFromCover(wrap(G.extras.partyMenu()));
    if ($('btnGallery')) $('btnGallery').onclick = () => { if ($('btnPC').disabled) return; if (G.device === 'quest' && navigator.xr) { G.vrPending = { gallery: true }; G.startVR(); } else { if (G.isPhone) setTouch(true); G.play2.startGallery(); } };
    G.openCoverMenu = (def) => openFromCover(wrap(def));
    if ($('btnStory')) $('btnStory').onclick = () => { if (!$('btnPC').disabled) G.story.openMenu(); };
    const spend = G.story.pending(); if (spend != null) setTimeout(() => { if (G.state === 'menu' && !renderer.xr.isPresenting) G.openCoverMenu(G.story.brief(spend)); }, 300);
    if ($('btnMore')) $('btnMore').onclick = () => openFromCover(wrap(G.extras.settingsMenu()));
    let pend = null; try { pend = localStorage.getItem(PENDING); localStorage.removeItem(PENDING); } catch (e) { /* sin almacenamiento */ }      // venías de elegir un reto de otra arena
    if (pend) { const st = codeStore(); st.typed = pend; codeSave(st); setTimeout(() => { if (G.state === 'menu' && !renderer.xr.isPresenting) openFromCover(wrap(codeMenu(playCode))); }, 300); }
    if ($('btnWeek')) $('btnWeek').onclick = () => openFromCover(wrap(weeklyMenu(() => { if ($('btnPC').disabled) return; G.ui.hideMenu(); start({ weekly: true }); })));
    const ini = $('iniIn'); if (ini) { ini.value = G.settings.initials; ini.oninput = () => { ini.value = cleanIni(ini.value); if (ini.value) { G.settings.initials = ini.value; saveSettings(); } }; }
  };

  /* ───── arranque PC / VR ───── */
  const setTouch = (on) => { G.touch = !!on; G.input.touch.enable(on); };
  G.startPC = async (o) => { setTouch(false); G.audio.init(); document.body.classList.remove('covermenu'); cover.classList.add('gone'); G.newGame(o); };
  /* ───── modo teléfono: controles táctiles, pantalla completa horizontal y gráficos ligeros ───── */
  G.startPhone = async (o) => {
    setTouch(true); G.audio.init(); document.body.classList.remove('covermenu');
    try { const de = document.documentElement, fs = de.requestFullscreen || de.webkitRequestFullscreen; if (fs && !document.fullscreenElement) await Promise.resolve(fs.call(de, { navigationUI: 'hide' })).catch(() => {}); } catch (e) { /* opcional */ }
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* opcional (iPhone no lo permite) */ }
    // el teléfono también empieza en ALTA: la calidad solo baja si el jugador la cambia en Ajustes › Gráficos
    cover.classList.add('gone'); G.newGame(o);
  };
  G.startVR = async (mr = false) => {
    setTouch(false); const note = document.getElementById(mr ? 'mrNote' : 'vrNote'); G.mrWant = !!mr;
    try {
      const sp = navigator.xr.requestSession(mr ? 'immersive-ar' : 'immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
      G.audio.init(); renderer.xr.setReferenceSpaceType('local-floor'); G.vrScaleNow = +(params.get('vrscale') || G.settings.vrScale || CFG.VR_SCALE); renderer.xr.setFramebufferScaleFactor(G.vrScaleNow);
      const session = await sp; await renderer.xr.setSession(session); try { renderer.xr.setFoveation(CFG.VR_FOVEATION); } catch (e) { /* opcional */ }
    } catch (e) { G.mrWant = false; if (note) note.textContent = 'No se pudo iniciar ' + (mr ? 'la realidad mixta' : 'VR') + ': ' + (e && e.message ? e.message : e); console.warn(e); }
  };
  G.startMR = () => G.startVR(true);
  // 93 · REALIDAD AUMENTADA EN EL TELÉFONO (Android con ARCore): ves tu cuarto con la cámara, los enemigos salen de portales
  // alrededor de ti y caminas de verdad. Apuntas moviendo el teléfono; los botones de la pantalla siguen funcionando.
  G.startAR = async () => {
    const note = document.getElementById('arNote');
    try {
      setTouch(true); G.audio.init(); G.arPhone = true; G.mrWant = true;
      if (!G._arSel) { G._arSel = true; document.body.addEventListener('beforexrselect', (e) => e.preventDefault()); }   // un toque en los botones no cuenta como "toque en el cuarto"
      const session = await navigator.xr.requestSession('immersive-ar', { optionalFeatures: ['local-floor', 'dom-overlay'], domOverlay: { root: document.body } });
      const ef = session.enabledFeatures, floor = !ef || ef.includes('local-floor');
      G.arFloorY = floor ? 0 : 1.3;                                                                  // sin piso conocido: se supone el teléfono a 1.3 m del suelo
      renderer.xr.setReferenceSpaceType(floor ? 'local-floor' : 'local'); renderer.xr.setFramebufferScaleFactor(1);
      await renderer.xr.setSession(session);
    } catch (e) { G.arPhone = false; G.mrWant = false; if (note) note.textContent = 'No se pudo iniciar: ' + (e && e.message ? e.message : e); console.warn(e); }
  };
  renderer.xr.addEventListener('sessionstart', () => {
    const ses = renderer.xr.getSession && renderer.xr.getSession();
    // pausa automática al abrir el menú del Quest o quitarte el visor (la sesión deja de estar "visible")
    if (ses && ses.addEventListener) ses.addEventListener('visibilitychange', () => {
      const vis = ses.visibilityState; G.xrVisible = vis === 'visible';
      if (vis !== 'visible' && G.state === 'playing') G.pause('system');
    });
    G.xrVisible = true; G.noCtrlT = 0; try { G.mrMode.set(!!G.mrWant); } catch (e) { G.report('realidad mixta', e); }
    if (G.arPhone) {                                                                                  // teléfono en realidad aumentada: sin menús 3D; se juega con la pantalla
      cover.classList.add('gone'); document.body.classList.remove('covermenu'); document.body.classList.add('inar'); G.weapons.mountAR(); G.ui.hideMenu();
      if (G.state === 'menu') G.newGame(); else if (G.state === 'paused') G.resume();
      G.ui.toast('REALIDAD AUMENTADA', 2.6, 'Apunta moviendo el teléfono · camina para esquivar'); return;
    }
    const cur = G.ui.menu; cover.classList.add('gone'); document.body.classList.remove('covermenu'); G.weapons.mount(true); document.body.classList.add('invr');
    if (G.state === 'menu') {
      G.ui.hideMenu(); G.player.reset();
      const pend = G.vrPending; G.vrPending = null;
      if (pend && pend.gallery) G.play2.startGallery(); else if (pend) G.newGame(pend); else G.ui.showMenu(titleMenu());
    }           // (antes también reiniciaba la vida y las mejoras si entrabas a VR con una partida en pausa)
    else if (G.state === 'paused') G.ui.showMenu(pauseMenu()); else if (cur) G.ui.showMenu(cur);
  });
  renderer.xr.addEventListener('sessionend', () => {
    try { G.mrMode.set(false); } catch (e) { G.report('realidad mixta', e); } G.mrWant = false; G.arPhone = false; G.arFloorY = 0; document.body.classList.remove('inar'); document.body.classList.remove('invr'); G.weapons.mount(false); rig.position.y = 0; camera.position.set(0, CFG.EYE_H, 0); camera.quaternion.identity(); camera.rotation.set(0, 0, 0); camera.fov = 75; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); if (G.state === 'playing') G.pause(); else if (G.state === 'menu') { G.ui.hideMenu(); updateCover(); cover.classList.remove('gone'); } else if (G.ui.menu) G.ui.showMenu(G.ui.menu);
  });
  addEventListener('blur', () => { if (G.state === 'playing' && !renderer.xr.isPresenting && !G.noLockNeeded) G.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing' && !renderer.xr.isPresenting && !G.noLockNeeded) G.pause(); });

  /* ───── manos: agarrar / lanzar ───── */
  function hands(s, playing, vr) {
    const ph = G.physics;
    for (let i = 0; i < 2; i++) {
      const h = ph.hands[i]; let throwV = null;
      if (vr) { const H = G.input.hands[i]; if (H.present) { ph.setHand(i, H.pos, H.dir, H.vel, H.quat); throwV = H.vel; } }
      else if (i === 1) {
        camera.getWorldPosition(_p); camera.getWorldDirection(_d); _u.set(0.2, -0.17, -0.45); camera.localToWorld(_u);
        ph.setHand(1, _u, _d, G.player.vel, camera.getWorldQuaternion(_q)); throwV = _z.copy(_d).multiplyScalar(17).add(_p.set(G.player.vel.x, 1.9, G.player.vel.z));
      }
      h.want = playing && !!s.grab[i];
      if (h.prop && (s.grabReleased[i] || !playing)) ph.throwFrom(i, playing && throwV ? throwV : _p.set(0, 0, 0));
    }
  }

  /* ───── cámara del menú (órbita lenta alrededor del patio) ───── */
  function menuCamera(t) {
    const a = t * 0.05, r = CFG.ARENA_R * 0.48; rig.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); rig.rotation.set(0, Math.atan2(rig.position.x, rig.position.z), 0);
    camera.position.set(0, 5.2 + Math.sin(t * 0.2) * 0.4, 0); camera.rotation.set(0.04, 0, 0);
  }

  /* ───── un paso de lógica (sin dibujar) ───── */
  let hsCd = 0; G.hitstop = 0;
  G.hitStop = (t) => { if (G.settings.impact === 'suave' || G.demoFast || G.state !== 'playing' || G.cine > 0 || hsCd > 0) return; if (renderer.xr.isPresenting) t *= 0.7; G.hitstop = Math.max(G.hitstop, t); hsCd = 0.25; };
  G.tick = (rdt) => {
    G.rtime += rdt; const vr = renderer.xr.isPresenting; G.head.setFromMatrixPosition(camera.matrixWorld);
    const s = G.input.poll(rdt), playing = G.state === 'playing', live = playing || G.state === 'dying';
    try { G.extras.preTick(rdt, s); } catch (e) { G.report('giroscopio', e); }
    try { G.play2.preTick(rdt, s); } catch (e) { G.report('juego 4.8', e); }
    if (G.cine > 0) { G.cine -= rdt; if (G.cine <= 0 && G.state !== 'dying') G.timeScale = G.player.slow ? 0.38 : 1; }          // cámara lenta al caer el jefe
    if (hsCd > 0) hsCd -= rdt; const hs = G.hitstop > 0; if (hs) G.hitstop -= rdt;                // micro pausa de un golpe crítico (el mundo casi se detiene unos milisegundos)
    const gdt = live ? rdt * G.timeScale * (hs ? 0.05 : 1) : 0; if (live) G.time += gdt;
    if (s.pause && G.arPhone) { s.pause = false; const ses = renderer.xr.getSession(); if (ses) ses.end(); }        // en realidad aumentada, PAUSA = salir al juego normal del teléfono (y queda en pausa)
    if (s.pause) {                                                                                  // Esc / P / botón de pausa: en un submenú, regresa
      if (G.ui.menuOpen && G.ui.stack.length) G.ui.back();
      else if (playing) G.pause(); else if (G.state === 'paused' && G.rtime - pausedAt > 0.4) G.resume(); else if (G.ui.menu && G.ui.menu.back) G.ui.back();
    }
    if (s.nav || s.navOk || s.navBack) G.ui.padNav(s);                                              // mando de consola en menús y portada
    if (G.ui.menuOpen) G.ui.handleInput(s);
    if (G.touch) G.input.touch.update();
    // VR: si soltaste los controles (o el visor cambió a tus manos) durante la partida, pausa y avisa
    if (vr && playing) { if (!G.input.controllersHeld()) { G.noCtrlT = (G.noCtrlT || 0) + rdt; if (G.noCtrlT > 0.5) { G.pause('hands'); G.ui.toast('TOMA LOS CONTROLES', 2.4, 'Pausa: el juego se maneja con los controles del Quest'); G.input.hapticBoth(0.5, 80); } } else G.noCtrlT = 0; }
    else if (G.state === 'paused' && G.pauseWhy === 'hands' && G.ui.menu && G.input.controllersHeld() !== G._ctrlWas) { G._ctrlWas = G.input.controllersHeld(); G.ui.refresh(); }
    const sg = G.state === 'playing' ? s : BLANK;

    if (G.state === 'menu' && !vr && !G.freeCam) { menuCamera(G.rtime); rig.updateMatrixWorld(true); camera.getWorldPosition(G.head); }
    if (playing) G.player.update(gdt, rdt, sg);
    else if (!vr) rig.updateMatrixWorld(true);
    if (live) camera.getWorldPosition(G.head);

    try { G.weapons.holsters(s, playing, vr); } catch (e) { G.report('fundas', e); }
    try { hands(s, playing, vr); } catch (e) { G.report('manos', e); }
    try { G.physics.update(rdt, gdt); } catch (e) { G.report('física', e); }
    if (live) G.fx.streaks.clear();
    try { G.weapons.update(rdt, rdt, sg); } catch (e) { G.report('armas', e); }
    if (playing && G.rush && G.waves.phase === 'fight') G.rushT += rdt;                         // reloj de JEFES SEGUIDOS (solo durante las peleas)
    if (live) {                                                                                     // cada parte por separado: si una falla, las demás siguen
      try { G.tutorial.update(rdt); } catch (e) { G.report('tutorial', e); }
      try { G.bolts.update(gdt); } catch (e) { G.report('balas', e); }
      try { G.enemies.update(rdt, gdt); } catch (e) { G.report('enemigos', e); }
      try { G.waves.update(gdt); } catch (e) { G.report('oleadas', e); }
      try { G.events.update(gdt); } catch (e) { G.report('eventos', e); }
      try { G.defenses.update(gdt); } catch (e) { G.report('defensas', e); }
      try { G.destruct.update(gdt); } catch (e) { G.report('destrucción', e); }
      try { G.abilities.update(gdt); } catch (e) { G.report('habilidades', e); }
      try { G.pickups.update(gdt, G.time); } catch (e) { G.report('premios', e); }
      try { G.score.update(gdt); } catch (e) { G.report('puntaje', e); }
    }
    try { G.atmos.update(rdt, G.rtime); } catch (e) { G.report('clima', e); }
    try { G.fx.update(gdt, G.time); } catch (e) { G.report('efectos', e); }
    if (!vr && live) { const k = G.fx.shakeAmt; camera.rotation.z = (Math.random() - 0.5) * k * 0.06; camera.position.x += (Math.random() - 0.5) * k * 0.05; camera.position.y += (Math.random() - 0.5) * k * 0.05; }
    if (G.state === 'dying') { dyingT -= rdt; if (dyingT <= 0) { G.timeScale = 1; G.state = 'over'; playTime = G.rtime - startedAt; G.ui.showMenu(G.story && G.story.active ? G.story.deathMenu() : endMenu(false)); } }
    try { G.world.update(G.rtime, rdt, G.head, G.head); } catch (e) { G.report('escenario', e); }
    try { G.mrMode.update(rdt); } catch (e) { G.report('realidad mixta', e); }
    try { G.ghost.update(rdt); } catch (e) { G.report('fantasma', e); }
    try { camera.getWorldDirection(_d); _u.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(_q)); G.audio.listener(G.head, _d, _u); } catch (e) { G.report('sonido 3D', e); }
    try { G.ui.update(gdt, rdt, s); } catch (e) { G.report('interfaz', e); }
    try { musicTick(rdt); } catch (e) { G.report('música', e); }
    try { G.extras.update(rdt, gdt, s); } catch (e) { G.report('extras', e); }
    try { G.play2.update(gdt); } catch (e) { G.report('juego 4.8', e); }
    try { G.story.update(rdt); } catch (e) { G.report('modo historia', e); }
    try { G.coop.update(gdt, rdt); } catch (e) { G.report('jugador 2', e); }
    try { G.gfx.update(rdt, gdt); } catch (e) { G.report('gráficos 4.8', e); }
    if (G.state === 'photo') { try { G.capture.photoStep(rdt); } catch (e) { G.report('modo foto', e); } }
    if (G.lab.on) try { G.lab.update(rdt); } catch (e) { G.report('laboratorio gráfico', e); }
    if (G.world.wind) G.audio.wind(G.state === 'menu' ? 0.35 : G.state === 'paused' ? 0.18 : 0.55);         // azotea: viento constante con ráfagas
  };
  // música dinámica: más capas con más enemigos, jefe, eventos o poca vida; las fases del jefe aceleran el tempo
  function musicTick(rdt) {
    const W = G.waves, boss = G.ui.boss && !G.ui.boss.dead ? G.ui.boss : null, ph = boss ? boss.phase || 1 : 0, ev = G.events.cur;
    let k = 0.3; if (W.phase === 'fight') k = 0.4 + Math.min(0.32, W.remaining() * 0.022) + Math.min(0.12, G.wave * 0.006); else if (W.phase === 'intro') k = 0.34;
    if (boss) k = 0.8 + 0.07 * (ph - 1); if (ev === 'blitz' || ev === 'storm') k += 0.12; if (G.player.hp < 30 && G.player.alive) k += 0.1;
    const bpm = boss ? 112 + 7 * (ph - 1) : ev === 'blitz' ? 126 : 100 + Math.min(20, G.wave) * 0.6;
    G.audio.musicTick(rdt, clamp(k, 0, 1), { bpm, boss: !!boss, muffle: G.state === 'paused' || G.state === 'upgrade' });
  }

  /* ───── bucle de dibujo + resolución dinámica en PC + medidor de FPS ───── */
  const Q = renderer.userData && renderer.userData.quality || {}, prMax = Q.prMax || Math.min(window.devicePixelRatio || 1, 2);
  let last = 0, acc = 0, nF = 0, pr = prMax, fT = 0, fN = 0;
  const applyPR = (v) => { pr = v; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); };
  /* Calidad (a elección del jugador, no cambia sola): ALTA = todo al máximo · BAJA = sin sombras ni clima, menos partículas, resolución reducida y ajuste dinámico para ganar fluidez */
  G.setQuality = (q) => {
    const low = q === 'baja'; Object.assign(G.settings, low ? { quality: 'baja', res: 0.8, shadows: 'no', particles: 'low', weather: false, reflections: false } : { quality: 'alta', res: 1, shadows: 'alta', particles: 'high', weather: true, reflections: true }); G.applyGfx();
  };
  let shadowsNow = 'alta';
  G.applyGfx = () => {
    const S = G.settings, moon = G.world.lights && G.world.lights.moon, W = G.world;
    if (S.shadows !== shadowsNow) {                                          // sombras: altas (2048), medias (1024) o ninguna
      const on = S.shadows !== 'no', toggled = on !== renderer.shadowMap.enabled; renderer.shadowMap.enabled = on;
      if (moon) { moon.castShadow = on; const sz = S.shadows === 'media' ? 1024 : Q.shadow || 2048; moon.shadow.mapSize.set(sz, sz); if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; } }
      if (toggled) scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); }); shadowsNow = S.shadows;
    }
    G.fxK = { high: 1, mid: 0.6, low: 0.3 }[S.particles] || 1; if (W.motesMesh) W.motesMesh.geometry.instanceCount = Math.round((Q.motes || 420) * G.fxK);
    if (W.puddles) W.puddles.visible = S.reflections; if (W.ripples) W.ripples.visible = S.reflections && G.atmos && G.atmos.r > 0.02;
    if (!S.weather && G.atmos) { G.atmos.setRain(0); G.atmos.setFog(0); }
    if (!renderer.xr.isPresenting) applyPR(Math.min(prMax, prMax * S.res)); acc = 0; nF = 0;
  };
  G.fxK = 1;
  /* Ajuste automático de rendimiento: si durante varios segundos los cuadros tardan más de lo debido (VR: la frecuencia del
     visor; PC: 50 FPS), baja la calidad por pasos y avisa. Solo baja, y solo en esta sesión: al volver a abrir, el juego está en ALTA. */
  const perf = { acc: 0, n: 0, bad: 0, cool: 0, steps: 0 };
  G.perf = perf;
  function perfGovern(raw) {
    perf.acc += raw; perf.n++; if (perf.acc < 1) return;
    const avg = perf.acc / perf.n, vr = renderer.xr.isPresenting, ses = vr && renderer.xr.getSession(), hz = (ses && ses.frameRate) || 72, target = vr ? 1 / hz : 1 / 50;
    perf.acc = 0; perf.n = 0; perf.last = avg;
    if (perf.cool > 0) { perf.cool--; return; }
    perf.bad = avg > target * 1.18 ? perf.bad + 1 : Math.max(0, perf.bad - 1);
    if (perf.bad < 4) return; perf.bad = 0; perf.cool = 6;
    const S = G.settings, steps = [
      () => S.particles === 'high' && ((S.particles = 'mid'), 'Partículas: medias'),
      () => S.shadows === 'alta' && ((S.shadows = 'media'), 'Sombras: medias'),
      () => S.reflections && ((S.reflections = false), 'Reflejos apagados'),
      () => S.particles === 'mid' && ((S.particles = 'low'), 'Partículas: bajas'),
      () => S.shadows === 'media' && ((S.shadows = 'no'), 'Sombras apagadas'),
      () => S.weather && ((S.weather = false), 'Lluvia y clima apagados'),
      () => !vr && S.res > 0.65 && ((S.res = Math.max(0.6, Math.round((S.res - 0.15) * 20) / 20)), 'Resolución: ' + Math.round(S.res * 100) + '%'),
    ];
    for (const f of steps) { const msg = f(); if (msg) { S.quality = 'personal'; perf.steps++; G.applyGfx(); G.ui.toast('CALIDAD AJUSTADA', 2.2, msg + ' (para mantener la fluidez)'); return; } }
  }
  G.frame = (tms) => {
    const now = tms / 1000, raw = last ? now - last : 0.016; last = now;
    try { G.tick(clamp(raw, 0, 0.05)); } catch (e) { G.report('cuadro', e); }      // (si algo falla, el cuadro se dibuja igual y el bucle sigue)
    try { G.bestiary.render(clamp(raw, 0, 0.1)); } catch (e) { G.report('bestiario', e); }
    try { G.gfx.render(); } catch (e) { G.report('dibujo', e); }
    if (G.settings.autoGfx && G.state === 'playing' && raw > 0 && raw < 0.5) perfGovern(raw);
    if (G.settings.fps && raw < 1) {
      fT += raw; fN++;
      if (fT >= 0.5) { const inf = renderer.info.render, vr = renderer.xr.isPresenting, res = vr ? Math.round((G.vrScaleNow || CFG.VR_SCALE) * 100) : Math.round(renderer.getPixelRatio() / (window.devicePixelRatio || 1) * 100); G.fpsText = Math.round(fN / fT) + ' FPS · ' + (1000 * fT / fN).toFixed(1) + ' ms · ' + inf.calls + ' llamadas · ' + Math.round(inf.triangles / 1000) + 'k triángulos · resolución ' + res + '%'; fT = 0; fN = 0; }
    }
    if (G.settings.quality === 'baja' && !renderer.xr.isPresenting && G.state !== 'menu' && raw < 0.5) {   // solo en el preajuste BAJA: resolución dinámica entre 0.5 y 0.9
      acc += raw; nF++; if (nF >= 40) { const avg = acc / nF; acc = 0; nF = 0; const np = avg > 0.021 ? Math.max(0.5, pr - 0.1) : avg < 0.0125 ? Math.min(Math.min(prMax, 0.9), pr + 0.05) : pr; if (Math.abs(np - pr) > 0.01) applyPR(np); }
    }
  };
  if (Q.lowStart) G.setQuality('baja');

  updateCover();
  return G;
}
