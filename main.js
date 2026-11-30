// main.js — arranque: renderizador, escena, cámara, escenario y juego. Portada → PC o VR (Meta Quest 3).
import * as THREE from 'three';
import { CFG } from './js/config.js';
import { buildWorld } from './js/world.js';
import { createGame } from './js/game.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const canvas = $('scene');
// calidad: automática según la GPU (las integradas de laptops Windows van mucho mejor con una configuración ligera); se puede forzar con ?q=baja|alta o desde Ajustes
function detectGPU() {
  let r = ''; try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'), e = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (e) r = String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)); const l = gl && gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } catch (e) { /* sin datos */ }
  return r;
}
let saved = {}; try { saved = JSON.parse(localStorage.getItem('patioUrbanoVR_ajustes') || '{}'); } catch (e) { /* sin almacenamiento */ }
const gpu = detectGPU(), weakGPU = /intel|uhd|iris|hd graphics|swiftshader|llvmpipe|basic render|microsoft|software|mali|adreno|powervr/i.test(gpu) || (navigator.hardwareConcurrency || 8) <= 4;
const want = (params.get('q') || saved.quality || 'auto').toLowerCase(), isLow = want.startsWith('baj') || want === 'low' || (want === 'auto' && weakGPU);
const quality = isLow
  ? { tier: 'low', shadow: +(params.get('shadow') || 1024), aniso: 2, motes: 160, prMax: 1.0, prMin: 0.6, aa: false, softShadow: false, gpu }
  : { tier: 'high', shadow: +(params.get('shadow') || 2048), aniso: 8, motes: 420, prMax: Math.min(window.devicePixelRatio || 1, 2), prMin: 0.6, aa: true, softShadow: true, gpu };
quality.pixelRatio = quality.prMax;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.aa, powerPreference: 'high-performance' });
renderer.setPixelRatio(quality.pixelRatio); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = quality.softShadow ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 1200);
const rig = new THREE.Group(); rig.name = 'rig_jugador'; rig.add(camera); scene.add(rig);
camera.position.set(0, CFG.EYE_H, 0); rig.position.set(CFG.START[0], 0, CFG.START[1]);

addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

try {
  const world = await buildWorld({ scene, renderer, quality });
  renderer.userData = { quality };
  $('ldMsg').textContent = 'Preparando física, armas y enemigos…';
  const G = createGame({ canvas, renderer, scene, camera, rig, world });

  /* herramientas de prueba (capturas y pruebas automáticas) */
  G.setView = (x, y, z, yawDeg, pitchDeg) => { G.freeCam = true; rig.position.set(x, 0, z); camera.position.set(0, y, 0); G.player.yaw = THREE.MathUtils.degToRad(yawDeg); G.player.pitch = THREE.MathUtils.degToRad(pitchDeg); rig.rotation.set(0, G.player.yaw, 0); camera.rotation.set(G.player.pitch, 0, 0); rig.updateMatrixWorld(true); };
  G.step = (dt = 0.016, n = 1) => { for (let i = 0; i < n; i++) G.tick(dt); };
  G.render = () => renderer.render(scene, camera);
  window.__game = Object.assign(G, { THREE });

  /* portada: botones */
  $('btnPC').disabled = false; $('btnPC').onclick = () => G.startPC();
  const note = $('vrNote'), vrb = $('btnVR');
  vrb.onclick = () => G.startVR();
  if (navigator.xr && navigator.xr.isSessionSupported) {
    navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
      if (ok) { vrb.disabled = false; note.textContent = 'Meta Quest 3 · WebXR'; }
      else note.textContent = 'Ábrelo en el navegador del Meta Quest 3';
    }).catch(() => { note.textContent = 'WebXR no disponible aquí'; });
  } else note.textContent = 'WebXR no disponible en este navegador';

  document.querySelector('.ld-bar').classList.add('done'); $('ldMsg').textContent = 'Listo';
  renderer.setAnimationLoop(G.frame);
  window.__ready = true;
} catch (err) {
  console.error(err); $('ldMsg').textContent = 'Error al cargar: ' + (err && err.message ? err.message : err); $('ldMsg').style.color = '#ff7a7a';
  window.__error = String(err && err.stack || err);
}
