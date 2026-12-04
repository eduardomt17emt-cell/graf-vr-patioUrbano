// game.js — motor del juego: crea todos los módulos, maneja los estados (menú, jugando, pausa, mejoras, fin),
// el bucle principal, el arranque en PC / VR (Meta Quest 3) y los menús.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, R, deg } from './util.js';
import { FX } from './fx.js';
import { Physics } from './physics.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Weapons } from './weapons.js';
import { Bolts } from './bolts.js';
import { Enemies } from './enemies.js';
import { Waves, FINAL_WAVE } from './waves.js';
import { Pickups } from './pickups.js';
import { Score } from './score.js';
import { UI } from './ui.js';
import { pickUpgrades, cardOf, BY_ID } from './upgrades.js';
import { Abilities } from './abilities.js';
import { fmt } from './hudutil.js';

const SKEY = 'patioUrbanoVR_ajustes';
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _z = new THREE.Vector3();

export function createGame(base) {
  const G = base, { renderer, scene, camera, rig } = G, params = new URLSearchParams(location.search);
  Object.assign(G, { head: new THREE.Vector3(0, CFG.EYE_H, CFG.START[1]), _v1: new THREE.Vector3(), time: 0, rtime: 0, timeScale: 1, state: 'menu', wave: 0, upgrades: {},
    cine: 0, godMode: params.has('god'), noLockNeeded: params.has('test') || navigator.webdriver === true });
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { /* sin almacenamiento */ }
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);   // en Windows el ratón no tiene la aceleración del trackpad de Mac: sensibilidad base mayor
  // giro SUAVE por defecto en VR (el giro por pasos de 30° "salta" y marea)
  G.settings = { quality: 'alta', sens: saved.sens || (isMac ? 0.0022 : 0.0042), smoothTurn: saved.turnPref ? saved.turnPref === 'smooth' : true, volume: saved.volume != null ? saved.volume : 0.9 };
  const saveSettings = () => { try { const { quality, smoothTurn, ...rest } = G.settings; rest.turnPref = smoothTurn ? 'smooth' : 'snap'; localStorage.setItem(SKEY, JSON.stringify(rest)); } catch (e) { /* sin almacenamiento */ } };

  /* ───── módulos ───── */
  G.audio = new GameAudio(); G.audio.vol.master = G.settings.volume;
  G.fx = new FX(G);
  G.input = new Input(G);
  G.physics = new Physics(G);
  G.player = new Player(G);
  G.weapons = new Weapons(G);
  G.bolts = new Bolts(G);
  G.abilities = new Abilities(G); G.picks = []; G.rerolls = 2; G.continues = 0; G.endless = false; G.checkpoint = null;
  G.enemies = new Enemies(G);
  G.waves = new Waves(G);
  G.pickups = new Pickups(G);
  G.score = new Score(G);
  G.ui = new UI(G);

  const cover = document.getElementById('cover'), BLANK = G.input._blank(); BLANK.lookDX = BLANK.lookDY = 0;
  let pausedAt = 0, dyingT = 0, newRecord = false, startedAt = 0, playTime = 0;

  /* ───── enlaces que usan los demás módulos ───── */
  G.wantsLock = () => G.state === 'playing' && !renderer.xr.isPresenting;
  G.onLockLost = () => { if (G.state === 'playing' && !G.noLockNeeded) G.pause(); };
  G.onControllerChange = () => { if (renderer.xr.isPresenting) { G.weapons.attachVR(); G.ui.vr.attachWrist(); } };
  G.onHoop = (pos) => {
    G.score.add(500, pos, '¡CANASTA!'); G.player.energy = Math.min(100, G.player.energy + 35); G.audio.play('hoop');
    G.fx.ring(pos, 0.3, 3.2, [1, 0.8, 0.3], 0.6); G.fx.sparks(pos, 30, { speed: 6, color: [1, 0.85, 0.35], size: 0.08, life: 1.0, grav: 4 });
    G.pickups.spawn(R.chance(0.5) ? 'shield' : 'health', pos); G.ui.toast('¡CANASTA!', 1.1, '+500 y energía');
  };

  /* ───── partida ───── */
  G.newGame = () => {
    G.enemies.clearAll(); G.bolts.clear(); G.pickups.clear(); G.score.reset(); G.player.reset(); G.weapons.resetUpgrades(); G.physics.reset(); G.abilities.reset(); G.upgrades = {}; G.picks = []; G.rerolls = 2; G.continues = 0; G.endless = false; G.checkpoint = null; G.timeScale = 1; G.time = 0; G.cine = 0; G.fx.debris.clear();
    G.fx.hurt = 0; G.fx.shakeAmt = 0; G.state = 'playing'; newRecord = false; startedAt = G.rtime; G.ui.hideMenu(); G.ui.bossBar(false);
    G.audio.setMusic('calm', 1.2); G.waves.start();
    if (!renderer.xr.isPresenting) G.input.lock();
  };
  G.pause = () => {
    if (G.state !== 'playing') return; G.state = 'paused'; pausedAt = G.rtime; dropHeld(); G.ui.showMenu(pauseMenu());
  };
  G.resume = () => { if (G.state !== 'paused') return; G.ui.hideMenu(); G.state = 'playing'; if (!renderer.xr.isPresenting) G.input.lock(); };
  G.toMenu = () => {
    G.enemies.clearAll(); G.bolts.clear(); G.pickups.clear(); G.ui.bossBar(false); G.ui.hideMenu(); G.state = 'menu'; G.timeScale = 1; G.audio.setMusic('off', 1.0); dropHeld();
    if (renderer.xr.isPresenting) { G.player.reset(); G.ui.showMenu(titleMenu()); } else { updateRecord(); cover.classList.remove('gone'); }
  };
  G.gameOver = () => {
    if (G.state !== 'playing') return; G.state = 'dying'; dyingT = 2.0; G.timeScale = 0.3; dropHeld(); G.audio.play('lose'); G.audio.setMusic('off', 2.0); G.ui.toast('SISTEMA CAÍDO', 2.2); G.ui.bossBar(false);
    G.fx.explosion(_p.copy(G.head).add(_z.set(0, 0.4, 0)), 0.5, { shake: 0.8 });
  };
  G.victory = () => {
    if (G.state !== 'playing') return; G.state = 'win'; dropHeld(); G.timeScale = 1; playTime = G.rtime - startedAt; G.audio.play('win'); G.audio.setMusic('calm', 2.0);
    G.score.add(2000, null, '', true); newRecord = G.score.commit(G.wave); G.ui.showMenu(endMenu(true));
  };
  // guarda el estado al EMPEZAR cada oleada (mejoras elegidas, puntaje y estadísticas) para poder continuar desde ahí si mueres
  G.saveCheckpoint = () => {
    const S = G.score; G.checkpoint = { wave: G.wave, picks: [...G.picks], rerolls: G.rerolls, score: { value: S.value, kills: S.kills, headshots: S.headshots, thrown: S.thrown, bonus: S.bonus, maxCombo: S.maxCombo }, stats: { ...G.player.stats }, endless: G.endless };
  };
  const prepare = () => { G.enemies.clearAll(); G.bolts.clear(); G.pickups.clear(); G.physics.reset(); G.fx.debris.clear(); G.timeScale = 1; G.time = 0; G.cine = 0; G.fx.hurt = 0; G.fx.shakeAmt = 0; G.ui.hideMenu(); G.ui.bossBar(false); };
  // continúa desde el inicio de la oleada donde caíste, con las mejoras que tenías en ese momento
  G.continueRun = () => {
    const cp = G.checkpoint; if (!cp) { G.newGame(); return; }
    prepare(); G.player.reset(); G.weapons.resetUpgrades(); G.abilities.reset(); G.score.reset(); G.upgrades = {}; G.picks = [];
    for (const id of cp.picks) { const u = BY_ID[id]; if (!u) continue; u.apply(G); G.upgrades[id] = (G.upgrades[id] || 0) + 1; G.picks.push(id); }
    G.rerolls = cp.rerolls; G.endless = !!cp.endless; Object.assign(G.score, cp.score); G.player.stats = { ...cp.stats }; G.player.heal(999); G.player.addShield(40);
    G.continues++; G.state = 'playing'; newRecord = false; G.audio.setMusic('calm', 1.0); G.waves.start(cp.wave); if (!renderer.xr.isPresenting) G.input.lock();
  };
  // victoria: seguir jugando en modo infinito (jefes con más vida y oleadas cada vez más grandes)
  G.keepPlaying = () => { G.endless = true; G.ui.hideMenu(); G.state = 'playing'; G.timeScale = 1; G.audio.setMusic('calm', 1.2); if (!renderer.xr.isPresenting) G.input.lock(); G.openUpgrade(); };
  G.openUpgrade = (again = false) => {
    if (!again && G.state !== 'playing') return; G.state = 'upgrade'; dropHeld();
    if (!again && G.wave % 5 === 0 && G.wave > 0) { G.rerolls++; }                                              // un relanzamiento extra tras cada jefe
    const shown = G._shown || new Set(), cards = pickUpgrades(G, G.upgrades, 4, again ? shown : null); G._shown = new Set(cards.map((u) => u.id));
    const choose = (u) => { u.apply(G); G.upgrades[u.id] = (G.upgrades[u.id] || 0) + 1; G.picks.push(u.id); G._shown = null; G.audio.play('pickup'); G.ui.hideMenu(); G.state = 'playing'; G.waves.next(); if (!renderer.xr.isPresenting) G.input.lock(); };
    const items = G.rerolls > 0 ? [{ label: () => 'RELANZAR OPCIONES  (' + G.rerolls + ')', onClick: () => { if (G.rerolls > 0) { G.rerolls--; G.audio.play('ui'); G.openUpgrade(true); } } }] : [];
    G.ui.showMenu({ title: 'ELIGE UNA MEJORA', lines: ['Oleada ' + G.wave + ' superada · ' + Object.keys(G.upgrades).length + ' mejoras activas'], foot: 'Teclas 1 · 2 · 3 · 4 o clic / gatillo', items,
      cards: cards.map((u) => cardOf(G, u, () => choose(u))) });
  };
  function dropHeld() { for (let i = 0; i < 2; i++) { const h = G.physics.hands[i]; h.want = false; if (h.prop) G.physics.throwFrom(i, _z.set(0, 0, 0)); h.pulling = null; } }

  /* ───── menús ───── */
  const updateRecord = () => { const r = document.getElementById('record'); if (r) r.textContent = G.score.best ? 'RÉCORD LOCAL: ' + fmt(G.score.best) + ' pts · oleada ' + G.score.bestWave : ''; };
  const settingsItems = () => {
    const vr = renderer.xr.isPresenting, a = [];
    if (!vr) a.push({ label: () => 'Sensibilidad  ' + (G.settings.sens / 0.0022).toFixed(1) + '×', dec: () => { G.settings.sens = Math.max(0.0007, G.settings.sens - 0.0004); saveSettings(); }, inc: () => { G.settings.sens = Math.min(0.012, G.settings.sens + 0.0004); saveSettings(); } });
    if (!vr) a.push({ label: () => 'Calidad  ' + (G.settings.quality === 'alta' ? 'ALTA' : 'BAJA (más fluido)'), onClick: () => G.setQuality(G.settings.quality === 'alta' ? 'baja' : 'alta') });
    a.push({ label: () => 'Volumen  ' + Math.round(G.audio.vol.master * 100) + '%', dec: () => { G.settings.volume = clamp(G.audio.vol.master - 0.1, 0, 1); G.audio.setVolume('master', G.settings.volume); saveSettings(); }, inc: () => { G.settings.volume = clamp(G.audio.vol.master + 0.1, 0, 1); G.audio.setVolume('master', G.settings.volume); saveSettings(); } });
    if (vr) a.push({ label: () => 'Giro (VR):  ' + (G.settings.smoothTurn ? 'SUAVE' : 'POR PASOS'), onClick: () => { G.settings.smoothTurn = !G.settings.smoothTurn; saveSettings(); } });
    return a;
  };
  function pauseMenu() {
    const up = Object.entries(G.upgrades).filter(([, n]) => n > 0).map(([id, n]) => BY_ID[id].title + (n > 1 ? ' ×' + n : '')).join(' · ');
    return { title: 'PAUSA', lines: ['Oleada ' + G.wave + ' · ' + fmt(G.score.value) + ' pts', ...(up ? [{ t: 'Mejoras: ' + up, cls: 'small' }] : [])], primary: () => G.resume(), foot: renderer.xr.isPresenting ? 'Botón Y para continuar' : 'P o Esc para continuar',
      items: [{ label: 'CONTINUAR', primary: true, onClick: () => G.resume() }, ...settingsItems(), { label: 'REINICIAR PARTIDA', onClick: () => G.newGame() }, { label: 'SALIR AL MENÚ', onClick: () => G.toMenu() }] };
  }
  function titleMenu() {
    return { title: 'PATIO URBANO VR', lines: [{ t: 'ASALTO NOCTURNO', cls: 'big' }, 'Gatillo: disparar · Grip: jalar, agarrar y lanzar objetos', 'Palanca izq.: moverte · Palanca der.: girar', 'A: esquivar · B: tiempo bala · X: ventilar · Y: pausa', G.score.best ? 'Récord local: ' + fmt(G.score.best) + ' pts' : ''],
      primary: () => G.newGame(), items: [{ label: 'COMENZAR', primary: true, onClick: () => G.newGame() }, ...settingsItems(), { label: 'SALIR DE VR', onClick: () => { const s = renderer.xr.getSession(); if (s) s.end(); } }] };
  }
  function endMenu(win) {
    const P = G.player, S = G.score, acc = P.stats.shots ? Math.round(100 * P.stats.hits / P.stats.shots) : 0, rank = S.rank(win), cp = G.checkpoint, can = !win && cp && cp.wave >= 2;
    if (!win) newRecord = S.commit(G.wave);
    const t = Math.round(playTime), mm = String(Math.floor(t / 60)).padStart(2, '0'), ss = String(t % 60).padStart(2, '0');
    const lines = [{ t: rank, cls: 'rank' }, { t: 'PUNTAJE  ' + fmt(S.value), cls: 'big' }, newRecord ? '¡NUEVO RÉCORD!' : (win ? 'Derrotaste al Leviatán y aseguraste el patio.' : 'Llegaste a la oleada ' + G.wave + '.')];
    if (can) lines.push('Puedes continuar desde el inicio de la oleada ' + cp.wave + ' con las mejoras que tenías en ese momento (tu puntaje vuelve al de entonces).');
    const items = win ? [{ label: 'SEGUIR JUGANDO (INFINITO)', primary: true, onClick: () => G.keepPlaying() }, { label: 'JUGAR DE NUEVO', onClick: () => G.newGame() }, { label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }]
      : can ? [{ label: 'CONTINUAR · OLEADA ' + cp.wave, primary: true, onClick: () => G.continueRun() }, { label: 'EMPEZAR DE CERO', onClick: () => G.newGame() }, { label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }]
        : [{ label: 'REINTENTAR', primary: true, onClick: () => G.newGame() }, { label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }];
    return { title: win ? '¡VICTORIA!' : 'FIN DE LA PARTIDA', primary: items[0].onClick, foot: 'Tiempo ' + mm + ':' + ss + ' · Récord local ' + fmt(S.best) + ' pts', lines,
      stats: [['OLEADA', G.wave], ['BAJAS', S.kills], ['PRECISIÓN', acc + '%'], ['MEJOR COMBO', S.maxCombo], ['PRECISOS', S.headshots], ['CONTINUACIONES', G.continues]], items };
  }

  /* ───── arranque PC / VR ───── */
  G.startPC = async () => { G.audio.init(); cover.classList.add('gone'); G.newGame(); };
  G.startVR = async () => {
    const note = document.getElementById('vrNote');
    try {
      const sp = navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
      G.audio.init(); renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(+(params.get('vrscale') || CFG.VR_SCALE));
      const session = await sp; await renderer.xr.setSession(session); try { renderer.xr.setFoveation(CFG.VR_FOVEATION); } catch (e) { /* opcional */ }
    } catch (e) { if (note) note.textContent = 'No se pudo iniciar VR: ' + (e && e.message ? e.message : e); console.warn(e); }
  };
  renderer.xr.addEventListener('sessionstart', () => {
    cover.classList.add('gone'); G.ui.hideMenu(); G.weapons.mount(true); G.player.reset(); document.body.classList.add('invr');
    if (G.state === 'menu') G.ui.showMenu(titleMenu()); else if (G.state === 'paused') G.ui.showMenu(pauseMenu());
  });
  renderer.xr.addEventListener('sessionend', () => {
    document.body.classList.remove('invr'); G.weapons.mount(false); camera.position.set(0, CFG.EYE_H, 0); camera.quaternion.identity(); camera.rotation.set(0, 0, 0); camera.fov = 75; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); if (G.state === 'playing') G.pause(); else if (G.state === 'menu') { G.ui.hideMenu(); cover.classList.remove('gone'); } else if (G.ui.menu) G.ui.showMenu(G.ui.menu);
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
        ph.setHand(1, _u, _d, G.player.vel, camera.quaternion); throwV = _z.copy(_d).multiplyScalar(17).add(_p.set(G.player.vel.x, 1.9, G.player.vel.z));
      }
      h.want = playing && !!s.grab[i];
      if (h.prop && (s.grabReleased[i] || !playing)) ph.throwFrom(i, playing && throwV ? throwV : _p.set(0, 0, 0));
    }
  }

  /* ───── cámara del menú (órbita lenta alrededor del patio) ───── */
  function menuCamera(t) {
    const a = t * 0.05, r = 25; rig.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); rig.rotation.set(0, Math.atan2(rig.position.x, rig.position.z), 0);
    camera.position.set(0, 4.8 + Math.sin(t * 0.2) * 0.4, 0); camera.rotation.set(0.04, 0, 0);
  }

  /* ───── un paso de lógica (sin dibujar) ───── */
  G.tick = (rdt) => {
    G.rtime += rdt; const vr = renderer.xr.isPresenting; G.head.setFromMatrixPosition(camera.matrixWorld);
    const s = G.input.poll(rdt), playing = G.state === 'playing', live = playing || G.state === 'dying';
    if (G.cine > 0) { G.cine -= rdt; if (G.cine <= 0 && G.state !== 'dying') G.timeScale = G.player.slow ? 0.38 : 1; }          // cámara lenta al caer el jefe
    const gdt = live ? rdt * G.timeScale : 0; if (live) G.time += gdt;
    if (s.pause) { if (playing) G.pause(); else if (G.state === 'paused' && G.rtime - pausedAt > 0.4) G.resume(); }
    if (G.ui.menuOpen) G.ui.handleInput(s);
    const sg = G.state === 'playing' ? s : BLANK;

    if (G.state === 'menu' && !vr && !G.freeCam) { menuCamera(G.rtime); rig.updateMatrixWorld(true); camera.getWorldPosition(G.head); }
    if (playing) G.player.update(gdt, rdt, sg);
    else if (!vr) rig.updateMatrixWorld(true);
    if (live) camera.getWorldPosition(G.head);

    hands(s, playing, vr);
    G.physics.update(rdt, gdt);
    if (live) G.fx.streaks.clear();
    G.weapons.update(rdt, rdt, sg);
    if (live) { G.bolts.update(gdt); G.enemies.update(rdt, gdt); G.waves.update(gdt); G.abilities.update(gdt); G.pickups.update(gdt, G.time); G.score.update(gdt); }
    G.fx.update(gdt, G.time);
    if (!vr) { const k = G.fx.shakeAmt; camera.rotation.z = (Math.random() - 0.5) * k * 0.06; camera.position.x += (Math.random() - 0.5) * k * 0.05; camera.position.y += (Math.random() - 0.5) * k * 0.05; }
    if (G.state === 'dying') { dyingT -= rdt; if (dyingT <= 0) { G.timeScale = 1; G.state = 'over'; playTime = G.rtime - startedAt; G.ui.showMenu(endMenu(false)); } }
    G.world.update(G.rtime, rdt, G.head, G.head);
    camera.getWorldDirection(_d); _u.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(_q)); G.audio.listener(G.head, _d, _u);
    G.ui.update(gdt, rdt, s);
  };

  /* ───── bucle de dibujo + resolución dinámica en PC ───── */
  const Q = renderer.userData && renderer.userData.quality || {}, prMax = Q.prMax || Math.min(window.devicePixelRatio || 1, 2);
  let last = 0, acc = 0, nF = 0, pr = prMax;
  const applyPR = (v) => { pr = v; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); };
  /* Calidad (a elección del jugador, no cambia sola): ALTA = resolución completa + sombras suaves de 2048 · BAJA = sin sombras, resolución reducida y ajuste dinámico para ganar fluidez */
  G.setQuality = (q) => {
    G.settings.quality = q === 'baja' ? 'baja' : 'alta'; const low = G.settings.quality === 'baja', moon = G.world.lights && G.world.lights.moon;
    renderer.shadowMap.enabled = !low; if (moon) { moon.castShadow = !low; if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; } }
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    applyPR(low ? Math.min(prMax, 0.8) : prMax); acc = 0; nF = 0;
  };
  G.frame = (tms) => {
    const now = tms / 1000, raw = last ? now - last : 0.016; last = now;
    G.tick(clamp(raw, 0, 0.05)); renderer.render(scene, camera);
    if (G.settings.quality === 'baja' && !renderer.xr.isPresenting && G.state !== 'menu' && raw < 0.5) {   // solo en BAJA: resolución dinámica entre 0.5 y 0.9
      acc += raw; nF++; if (nF >= 40) { const avg = acc / nF; acc = 0; nF = 0; const np = avg > 0.021 ? Math.max(0.5, pr - 0.1) : avg < 0.0125 ? Math.min(Math.min(prMax, 0.9), pr + 0.05) : pr; if (Math.abs(np - pr) > 0.01) applyPR(np); }
    }
  };
  if (Q.lowStart) G.setQuality('baja');

  // Resumen de ajustes iniciales en la portada
  updateRecord();
  return G;
}
