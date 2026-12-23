// sw.js — funcionamiento sin internet (PWA) de Patio Urbano VR.
// · Código (HTML, JS, CSS): primero la red, así siempre se juega la versión más nueva; sin conexión, la copia guardada.
// · Texturas, cielo, música e iconos: primero la copia guardada (no cambian entre versiones).
// · Una versión nueva se instala en segundo plano y la página ofrece recargar (nunca se fuerza a media partida).
const VERSION = '5.3';
const CACHE = 'patio-urbano-' + VERSION;
const CORE = [
  './', 'index.html', 'main.js', 'style.css', 'manifest.webmanifest',
  'assets/libs/three/three.module.min.js', 'assets/libs/three/addons/loaders/RGBELoader.js', 'assets/libs/three/addons/utils/BufferGeometryUtils.js', 'assets/libs/cannon-es.js',
  ...['postprocessing/EffectComposer', 'postprocessing/Pass', 'postprocessing/MaskPass', 'postprocessing/RenderPass', 'postprocessing/ShaderPass', 'postprocessing/OutputPass', 'postprocessing/UnrealBloomPass', 'postprocessing/GTAOPass', 'shaders/GTAOShader', 'shaders/PoissonDenoiseShader', 'math/SimplexNoise', 'shaders/CopyShader', 'shaders/LuminosityHighPassShader', 'shaders/OutputShader'].map((n) => 'assets/libs/three/addons/' + n + '.js'),   // efectos de imagen (sin estos, sin internet no cargaba el juego tras una actualización)
  ...['abilities', 'arena_azotea', 'arena_estacionamiento', 'arena_ferroviario', 'arena_patio', 'arena_subestacion', 'story', 'storydata', 'coop', 'lab', 'portraits', 'papel', 'rim', 'icons', 'companions', 'arena_tianguis', 'arenakit', 'arsenal', 'atmos', 'audio', 'bestiary', 'billboards', 'bolts', 'bossbase', 'bosses', 'bosses2', 'bosses3', 'bossmoves', 'extras', 'capture', 'gfxfx', 'play2', 'enemies4', 'enemies5', 'enemies6', 'config', 'destruct', 'elites', 'enemies', 'enemies2', 'enemies3', 'enemybase', 'events', 'fx', 'game', 'hudutil',
    'input', 'minis', 'missions', 'mr', 'defenses', 'mods', 'legacy', 'share', 'ghost', 'music', 'physics', 'pickups', 'player', 'progress', 'score', 'sky', 'stats', 'streaks', 'textures', 'touch', 'tutorial', 'ui', 'upgrades', 'util', 'voice', 'vrui', 'waves', 'weapons', 'world'].map((n) => 'js/' + n + '.js'),
];
const ASSETS = [
  'assets/textures/sky/hora_azul_4k.webp', 'assets/textures/ground/piso_color.jpg', 'assets/textures/ground/piso_normal.jpg', 'assets/textures/ground/piso_rugosidad.webp', 'assets/hdr/hora_azul_512.hdr',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png',
  'assets/audio/musica_calma.mp3', 'assets/audio/musica_combate.mp3',
];
const CODE = /\.(js|css|html|webmanifest)$|\/$/;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE.map((u) => new Request(u, { cache: 'no-cache' })));                                 // el código tiene que quedar completo
    // archivos grandes: se reutiliza la copia de la versión anterior (no cambian; si alguno cambia, se le cambia el nombre) y si alguno falla se guarda al usarlo
    await Promise.all(ASSETS.map(async (u) => {
      try { const old = await caches.match(u); if (old) { await c.put(u, old); return; } const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await c.put(u, r); } catch (err) { /* se reintenta al usarlo */ }
    }));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('patio-urbano-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'VERSION' && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});

// respuesta parcial (206) desde la copia completa: la música se pide por partes (Range)
async function ranged(req, full) {
  const buf = await full.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  let a = m && m[1] ? +m[1] : 0, b = m && m[2] ? +m[2] : buf.byteLength - 1;
  if (m && !m[1] && m[2]) { a = Math.max(0, buf.byteLength - +m[2]); b = buf.byteLength - 1; }                // bytes=-N (los últimos N)
  b = Math.min(b, buf.byteLength - 1);
  if (a > b) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
  return new Response(buf.slice(a, b + 1), { status: 206, statusText: 'Partial Content',
    headers: { 'Content-Type': full.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${a}-${b}/${buf.byteLength}`, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const nav = req.mode === 'navigate', key = nav ? 'index.html' : url.pathname.slice(self.registration.scope.length - location.origin.length) || './';

  if (nav || CODE.test(url.pathname)) {                                                                     // código: red primero (con espera máxima), luego la copia
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const net = fetch(req, { cache: 'no-cache' }).catch(() => fetch(req));                              // 'no-cache': pregunta al servidor si cambió (si no, usa lo que ya tiene)
        const r = await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('lento')), nav ? 4000 : 6000))]);
        if (r && r.ok && r.type === 'basic') c.put(nav ? 'index.html' : req, r.clone());
        return r;
      } catch (err) {
        const hit = (await c.match(nav ? 'index.html' : req, { ignoreSearch: true })) || (await caches.match(key, { ignoreSearch: true }));
        if (hit) return hit; throw err;
      }
    })());
    return;
  }

  e.respondWith((async () => {                                                                              // archivos grandes: la copia primero
    const c = await caches.open(CACHE), range = req.headers.get('range');
    const hit = await c.match(req.url, { ignoreSearch: true, ignoreVary: true });
    if (hit) return range ? ranged(req, hit) : hit;
    if (range) {                                                                                            // sin copia: se responde desde la red y se guarda el archivo completo aparte
      e.waitUntil(fetch(req.url).then((r) => (r.ok && r.status === 200 ? c.put(req.url, r) : null)).catch(() => {}));
      return fetch(req);
    }
    const r = await fetch(req); if (r.ok && r.status === 200 && r.type === 'basic') c.put(req, r.clone()); return r;
  })());
});
