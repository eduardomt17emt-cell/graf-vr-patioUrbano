// main.js — arranque: renderizador, escena, cámara, escenario y juego. Portada → PC o VR (Meta Quest 3).
// Barra de carga con avance real, funcionamiento sin internet (PWA) y aviso de versión nueva.
import * as THREE from 'three';
import { CFG, ARENAS, ARENA, chooseArena } from './js/config.js';
import { buildWorld } from './js/world.js';

export const VERSION = '5.0.1';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const canvas = $('scene');
const forced = (params.get('device') || '').toLowerCase();   // para probar: ?device=pc | phone | quest
const isQuest = forced ? forced === 'quest' : /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
// teléfono o tableta (pantalla táctil, sin ser el visor): se destaca el botón JUGAR EN TELÉFONO y se carga más ligero
const isPhone = forced ? forced === 'phone' : !isQuest && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) || (matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches));
if (isPhone) document.body.classList.add('isphone');
// calidad: SIEMPRE arranca en ALTA; el jugador puede cambiarla desde Ajustes › Gráficos (se aplica al instante) o con ?q=baja
const lowStart = /^baj|^low/i.test(params.get('q') || '');
const quality = { tier: 'high', shadow: +(params.get('shadow') || 2048), aniso: 8, motes: 420, prMax: Math.min(window.devicePixelRatio || 1, isPhone ? 1.75 : 2), aa: isPhone ? params.get('aa') === '1' : params.get('aa') !== '0', decal: isQuest || lowStart || isPhone ? 2048 : 3072 };
quality.pixelRatio = quality.prMax; quality.lowStart = lowStart;

// barra de carga con porcentaje real (descargas en bytes + pasos de construcción)
const bar = $('ldBar'), msg = $('ldMsg'); let shown = 0;
const progress = (f, text) => { shown = Math.max(shown, Math.min(1, f)); bar.style.width = (shown * 100).toFixed(0) + '%'; if (text) msg.textContent = text + ' ' + Math.round(shown * 100) + '%'; };
document.querySelector('.ld-bar').classList.add('det'); progress(0.02, 'Cargando…');
const T0 = performance.now(), times = window.__loadTimes = {}; const mark = (k) => { times[k] = Math.round(performance.now() - T0); };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.aa, powerPreference: 'high-performance' }); }
catch (err) {                                                    // sin WebGL la carga se quedaba en 2% sin decir nada
  msg.textContent = 'Este navegador o dispositivo no tiene gráficos 3D (WebGL) activados. Prueba con Chrome, Edge, Firefox o Safari actualizados.'; msg.style.color = '#ff7a7a';
  window.__error = String(err && err.stack || err); throw err;
}
renderer.setPixelRatio(quality.pixelRatio); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 1200);
const rig = new THREE.Group(); rig.name = 'rig_jugador'; rig.add(camera); scene.add(rig);
camera.position.set(0, CFG.EYE_H, 0); rig.position.set(CFG.START[0], 0, CFG.START[1]);

addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* portada: elegir arena (se puede cambiar mientras carga: guarda la elección y recarga; solo se arma la elegida) */
{
  const sel = $('arenaSel'), desc = $('arenaDesc');
  if (sel && desc) {
    for (const a of ARENAS) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ar' + (a.id === ARENA.id ? ' on' : ''); b.textContent = a.name; b.setAttribute('aria-pressed', String(a.id === ARENA.id));
      b.onmouseenter = b.onfocus = () => { desc.textContent = a.desc; }; b.onmouseleave = b.onblur = () => { desc.textContent = ARENA.desc; };
      b.onclick = () => { if (a.id !== ARENA.id) { desc.textContent = 'Cargando ' + a.name + '…'; chooseArena(a.id); } };
      sel.appendChild(b);
    }
    desc.textContent = ARENA.desc;
  }
}

try {
  // el código del juego se descarga mientras bajan las texturas (en paralelo)
  const gameP = import('./js/game.js');
  const world = await buildWorld({ scene, renderer, quality, progress }); mark('mundo');
  renderer.userData = { quality };
  const { createGame } = await gameP; progress(0.9, 'Preparando física, armas y enemigos…'); await new Promise((r) => setTimeout(r, 0));
  const G = createGame({ canvas, renderer, scene, camera, rig, world }); mark('juego');
  progress(0.97, 'Compilando sombreadores…'); await new Promise((r) => setTimeout(r, 0));
  try { renderer.compile(scene, camera); } catch (e) { /* opcional */ } mark('compilado');
  // 107 · iluminación de 1k en computadora con calidad ALTA, ya con el juego abierto (no retrasa la carga)
  if (!isPhone && !isQuest && world.upgradeEnv) setTimeout(() => { try { if (G.settings.quality !== 'baja') world.upgradeEnv(); } catch (e) { /* se queda la de 512 */ } }, 3500);

  /* herramientas de prueba (capturas y pruebas automáticas) */
  G.setView = (x, y, z, yawDeg, pitchDeg) => { G.freeCam = true; rig.position.set(x, 0, z); camera.position.set(0, y, 0); G.player.yaw = THREE.MathUtils.degToRad(yawDeg); G.player.pitch = THREE.MathUtils.degToRad(pitchDeg); rig.rotation.set(0, G.player.yaw, 0); camera.rotation.set(G.player.pitch, 0, 0); rig.updateMatrixWorld(true); };
  G.step = (dt = 0.016, n = 1) => { for (let i = 0; i < n; i++) G.tick(dt); };
  G.render = () => renderer.render(scene, camera);
  window.__game = Object.assign(G, { THREE, VERSION });

  /* portada: botones */
  G.isPhone = isPhone;
  // cada botón de jugar solo aparece en su dispositivo: PC en computadora, TELÉFONO en teléfono o tableta, VR en el visor
  // (en una computadora, VR solo aparece si hay un visor conectado de verdad, por ejemplo un Quest con Link)
  G.device = isQuest ? 'quest' : isPhone ? 'phone' : 'pc';
  document.body.classList.add('dev-' + G.device);
  $('btnPC').disabled = false; $('btnPC').onclick = () => G.startPC(); G.coverButtons();
  $('btnPC').hidden = G.device !== 'pc';
  const ph = $('btnPhone'); if (ph) { ph.disabled = false; ph.onclick = () => G.startPhone(); ph.hidden = G.device !== 'phone'; }
  const note = $('vrNote'), vrb = $('btnVR'), vrHint = $('vrHint');
  vrb.onclick = () => G.startVR();
  vrb.hidden = true;
  const showVRHint = (t) => { if (vrHint && G.device === 'pc') { vrHint.textContent = t; vrHint.hidden = false; } };
  if (navigator.xr && navigator.xr.isSessionSupported) {
    navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
      // en el teléfono nunca (Android dice que sí por los visores de cartón, pero el juego no está hecho para eso)
      if (ok && G.device !== 'phone') { vrb.disabled = false; vrb.hidden = false; note.textContent = isQuest ? 'Meta Quest 3 · WebXR' : 'visor conectado · WebXR'; if (vrHint) vrHint.hidden = true; }
      else if (isQuest) { vrb.hidden = false; note.textContent = 'Activa WebXR en el navegador del visor'; }
      else showVRHint('¿Tienes un Meta Quest 3? Abre esta misma página en el navegador del visor para jugar en VR.');
    }).catch(() => { if (isQuest) { vrb.hidden = false; note.textContent = 'WebXR no disponible aquí'; } else showVRHint('¿Tienes un Meta Quest 3? Abre esta misma página en el navegador del visor para jugar en VR.'); });
    // realidad mixta (passthrough): solo aparece si el visor la soporta, como el Quest 3
    const mrb = $('btnMR');
    if (mrb) { mrb.onclick = () => G.startMR(); navigator.xr.isSessionSupported('immersive-ar').then((ok) => { if (ok && G.device !== 'phone') mrb.hidden = false; }).catch(() => {}); }
    // 93 · realidad aumentada en teléfonos Android: solo si la activas en MÁS OPCIONES (es de prueba)
    const arb = $('btnAR'); let arOK = false;
    G.refreshAR = () => { if (arb) arb.hidden = !(arOK && isPhone && G.settings.arPhone); };
    if (arb) { arb.onclick = () => G.startAR(); navigator.xr.isSessionSupported('immersive-ar').then((ok) => { arOK = !!ok; G.refreshAR(); }).catch(() => {}); }
  } else { if (isQuest) { vrb.hidden = false; note.textContent = 'WebXR no disponible en este navegador'; } else showVRHint('¿Tienes un Meta Quest 3? Abre esta misma página en el navegador del visor para jugar en VR.'); }

  progress(1, 'Listo'); msg.textContent = 'Listo · ' + (times.compilado / 1000).toFixed(1) + ' s'; document.querySelector('.ld-bar').classList.add('done');
  const vv = $('ver'); if (vv) vv.textContent = 'Versión ' + VERSION;
  renderer.setAnimationLoop(G.frame);
  window.__ready = true;
  registerSW(G);
  // con el juego ya en pantalla, se descarga en segundo plano el código de los jefes (lo necesitan desde la oleada 5)
  const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));   // (con tope: en VR casi nunca hay tiempo libre)
  setTimeout(() => idle(() => G.enemies.loadBosses().catch(() => {})), 1200);
} catch (err) {
  console.error(err); msg.textContent = 'Error al cargar: ' + (err && err.message ? err.message : err); msg.style.color = '#ff7a7a';
  window.__error = String(err && err.stack || err);
}

/* ───── funcionar sin internet (PWA): el service worker guarda el juego después de la primera carga ───── */
function registerSW(G) {
  if (!('serviceWorker' in navigator) || params.has('nosw') || (navigator.webdriver && !params.has('sw'))) return;
  if (location.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading || !window.__swAsked) return; reloading = true; location.reload(); });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const verOf = (w) => new Promise((res) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => res(e.data); w.postMessage({ type: 'VERSION' }, [ch.port2]); setTimeout(() => res(null), 2000); });
    const offer = async (w) => {                                          // hay una versión nueva esperando: se ofrece recargar (nunca se fuerza a media partida)
      if (!navigator.serviceWorker.controller) return;                    // primera visita: el juego queda guardado sin avisar nada
      const v = await verOf(w); window.__swWaiting = v;
      if (v === VERSION) { w.postMessage({ type: 'SKIP_WAITING' }); return; }   // esta página ya es la versión nueva (llegó por la red): solo se actualiza la copia sin conexión
      const b = $('updBanner'); if (!b) return; b.classList.remove('hidden'); $('updBtn').textContent = 'RECARGAR' + (v ? ' · v' + v : '');
      $('updBtn').onclick = () => { window.__swAsked = true; w.postMessage({ type: 'SKIP_WAITING' }); $('updBtn').textContent = 'Actualizando…'; };
      if (G.renderer.xr.isPresenting) G.ui.hint('Hay una versión nueva del juego: se instalará al recargar la página', 5);
    };
    window.__swReg = reg; if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    // busca versión nueva al volver a la pestaña y cada 30 minutos
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch((e) => console.warn('Sin modo sin conexión:', e));
}
