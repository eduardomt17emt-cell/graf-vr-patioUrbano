// run.mjs — pruebas automáticas del juego (las corre GitHub en cada cambio, ver .github/workflows/pruebas.yml).
// Abre el juego en Chromium sin ventana y revisa tres formas de jugar:
//   · ESCRITORIO: las 5 arenas, los 8 jefes, oleadas fuertes, menús nuevos y que no aparezca ningún error.
//   · TELÉFONO: controles táctiles y que la barra de armas no quede debajo de los botones.
//   · VISOR: un Meta Quest 3 simulado (IWER) entra a VR, dispara con el gatillo y abre el menú.
// Se corre con:  node tests/run.mjs        (desde la carpeta del repositorio)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), OUT = path.join(HERE, 'out');
const require = createRequire(path.join(HERE, 'package.json'));
const { chromium, devices } = require('playwright');
fs.mkdirSync(OUT, { recursive: true });

/* ───── servidor local de archivos ───── */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.hdr': 'application/octet-stream', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(f);
  // para el visor simulado: el Quest 3 de prueba se instala antes de que cargue el juego
  if (u === '/' && /xr=1/.test(req.url)) body = Buffer.from(String(body).replace('<script type="importmap">', '<script type="module" src="/tests/.build/iwer.js"></script>\n  <script type="importmap">'));
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';

/* ───── utilidades ───── */
const results = []; let failed = 0;
const gh = !!process.env.GITHUB_ACTIONS;
function ok(name, pass, info = '') {
  results.push({ name, pass, info }); if (!pass) failed++;
  console.log((pass ? '  ✔ ' : '  ✘ ') + name + (info ? '  — ' + info : ''));
  if (!pass && gh) console.log('::error title=' + name.replace(/[:,\n]/g, ' ') + '::' + String(info || 'falló').replace(/\n/g, ' ').slice(0, 900));
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function open(ctxOpts, query, label) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')));
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/favicon|404|net::ERR|AudioContext|speechSynthesis/i.test(t)) errs.push('console: ' + t.slice(0, 300)); if (m.type() === 'warning' && /se ignoró un error/.test(t)) errs.push('game: ' + t.slice(0, 300)); });
  await page.goto(BASE + '?test&nosw' + (query ? '&' + query : ''), { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
  const e = await page.evaluate(() => window.__error || null);
  ok(label + ': carga', !e, e || '');
  return { ctx, page, errs };
}
// avanza la partida N cuadros de dt segundos (sin esperar al reloj real)
const step = (page, n, dt = 1 / 30) => page.evaluate(([n, dt]) => { const G = window.__game; for (let i = 0; i < n; i++) { G.tick(dt); if (i % 15 === 0) G.render(); } return { state: G.state, wave: G.wave, errors: G.errors, hp: G.player.hp }; }, [n, dt]);
const errCount = (page) => page.evaluate(() => window.__game.errors || 0);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') }).catch(() => {});


// MODO HISTORIA: juega un capítulo entero saltando los diálogos y despejando cada misión (con jefes reales)
async function storyRun(page, ch) {
  await page.evaluate((c) => { const G = window.__game; G.toMenu(); G.godMode = true; G.story.save.diff = 'normal'; window.__spk = 0; if (!G.voice.__spy) { G.voice.__spy = true; Object.defineProperty(G.voice, 'available', { get: () => true, configurable: true }); try { window.speechSynthesis.speak = () => { if (G.story.active) window.__spk++; }; window.speechSynthesis.cancel = () => {}; } catch (e) { /* sin voz */ } } G.startPC({ story: { ch: c } }); }, ch);   // 5.2: el modo historia no debe hablar
  const seen = { steps: [], chips: 0, cut: 0, upg: 0, boss: [] };
  for (let i = 0; i < 900; i++) {
    const st = await page.evaluate(() => {
      const G = window.__game, S = G.story, W = G.waves, out = { state: G.state, step: S.stepI, act: S.active, phase: W.phase, errors: G.errors, chip: !!S.chip, boss: G.ui.boss ? G.ui.boss.kind || G.ui.boss.type : null };
      if (G.extras.credEl && !G.extras.credEl.classList.contains('hidden')) G.extras.credEl.click();
      if (S.dlg && S.dlg.block) { out.gunsHidden = G.weapons.w.every((w) => !w.group.visible); S.skipAll(); out.cut = 1; }
      else if (G.state === 'upgrade' && G.ui.menu) { const m = G.ui.menu; if (m.cards && m.cards.length && /MEJORA/.test(String(typeof m.title === 'function' ? m.title() : m.title))) m.cards[0].onClick(); else m.primary(); out.upg = 1; }
      else if (G.state === 'playing' && W.phase === 'fight') { W.queue = W.queue.filter((t) => t === 'boss' && !G.enemies.bossesReady); for (const e of [...G.enemies.list]) { if (e.type === 'boss' && e.hp > e.maxHp * 0.3 && !e._hit) { e._hit = 1; e.hp = e.maxHp * 0.3; continue; } G.enemies.kill(e, { kind: 'chain' }, e.center(new G.THREE.Vector3())); } }
      for (let k = 0; k < 20; k++) G.tick(1 / 30); G.render(); out.menu = !!G.ui.menu && !(S.dlg && S.dlg.block);
      return out;
    });
    if (st.cut) { seen.cut++; if (st.gunsHidden === false) seen.gunsShown = (seen.gunsShown || 0) + 1; } if (st.upg) seen.upg++; if (st.chip) seen.chips++; if (st.boss && !seen.boss.includes(st.boss)) seen.boss.push(st.boss);
    if (!seen.steps.includes(st.step)) seen.steps.push(st.step);
    if (st.errors) return { ...seen, fail: 'errores ' + st.errors, st };
    if (st.state === 'win' && st.menu) break;
  }
  const end = await page.evaluate(() => { const G = window.__game, m = G.ui.menu, t = m ? String(typeof m.title === 'function' ? m.title() : m.title) : ''; if (G.extras.credEl && !G.extras.credEl.classList.contains('hidden')) G.extras.credEl.click(); return { state: G.state, title: t, stars: G.story.save.stars, errors: G.errors }; });
  await page.waitForTimeout(400);
  const end2 = await page.evaluate(() => { const G = window.__game, m = G.ui.menu; return m ? String(typeof m.title === 'function' ? m.title() : m.title) : ''; });
  const spoke = await page.evaluate(() => window.__spk || 0);
  return { ...seen, end, end2, spoke };
}

/* ════════ 1) ESCRITORIO ════════ */
const ARENAS = ['patio', 'azotea', 'estacionamiento', 'tianguis', 'ferroviario', 'subestacion'];
for (const arena of ARENAS) {
  console.log('\nESCRITORIO · ' + arena);
  const { ctx, page, errs } = await open({ viewport: { width: 1280, height: 720 } }, 'arena=' + arena, 'Escritorio ' + arena);
  try {
    const q = await page.evaluate(() => { const S = window.__game.settings; return { q: S.quality, auto: S.autoGfx, sh: S.shadows }; });
    ok(arena + ': empieza en calidad ALTA y sin ajuste automático', q.q === 'alta' && q.auto === false && q.sh === 'alta', JSON.stringify(q));
    if (arena === 'patio') {
      const b = await page.evaluate(() => { const vis = (id) => { const b = document.getElementById(id); return !!b && !b.hidden && b.offsetParent !== null; }; return { pc: vis('btnPC'), phone: vis('btnPhone'), vr: vis('btnVR'), dev: window.__game.device }; });
      ok('computadora: solo aparece JUGAR EN PC (sin teléfono)', b.dev === 'pc' && b.pc && !b.phone, JSON.stringify(b));
    }
    await page.evaluate(() => { const G = window.__game; G.godMode = true; G.startPC(); G.input.keys.add('KeyW'); G.input.mouse.left = true; });
    let r = await step(page, 900);
    ok(arena + ': oleadas 1 y 2 sin errores', r.errors === 0 && r.state !== 'menu', JSON.stringify(r));
    if (arena === 'patio') {
      // todos los jefes (cada uno 40 s de pelea con disparos)
      for (const boss of ['titan', 'cerbero', 'goliat', 'legion', 'matriarca', 'fenix', 'leviatan', 'kraken', 'mercader', 'omega']) {
        await page.evaluate((b) => { const G = window.__game; const W = { titan: 5, cerbero: 5, goliat: 10, legion: 10, matriarca: 15, fenix: 15, leviatan: 20, kraken: 20, mercader: 10, omega: 20 }[b]; G.startDemo({ wave: W, boss: b }); G.input.mouse.left = true; }, boss);
        r = await step(page, 1200);
        ok('jefe ' + boss + ' sin errores', r.errors === 0, JSON.stringify(r));
      }
      await page.evaluate(() => window.__game.startDemo({ wave: 30, endless: true }));
      r = await step(page, 900); ok('infinito oleada 30 (2 jefes) sin errores', r.errors === 0, JSON.stringify(r));
      // 113 · cooperativo local: el jugador 2 maneja el dron con las flechas y ENTER
      await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 3 }); G.coop.set(true); G.input.keys.delete('KeyW'); G.input.mouse.left = false; for (let i = 0; i < 30; i++) G.tick(1 / 60); G.input.keys.add('ArrowUp'); G.input.keys.add('Enter'); G.input.keys.delete('KeyW'); G.input.mouse.left = false; window.__p0 = { x: G.coop.group.position.x, z: G.coop.group.position.z, hx: G.head.x, hz: G.head.z }; });
      r = await step(page, 300);
      const co = await page.evaluate(() => { const G = window.__game, C = G.coop, p = C.group.position, a = window.__p0; const moved = Math.hypot(p.x - a.x, p.z - a.z), p1 = Math.hypot(G.head.x - a.hx, G.head.z - a.hz);
        C.hurt(999, true); const down = C.down > 0; for (let i = 0; i < 420; i++) G.tick(1 / 60); const back = C.down <= 0 && C.hp > 0;
        G.input.keys.delete('ArrowUp'); G.input.keys.delete('Enter'); C.set(false); return { on: true, vis: C.group.visible, shots: C.stats.shots, moved: +moved.toFixed(1), p1: +p1.toFixed(2), down, back, hud: !!document.getElementById('coopHud'), errors: G.errors }; });
      ok('cooperativo local: el dron se mueve, dispara, cae y regresa (el jugador 1 no se mueve con las flechas)', co.shots > 5 && co.moved > 2 && co.p1 < 1 && co.down && co.back && co.errors === 0, JSON.stringify({ ...co, ...r }));
      await shot(page, 'escritorio_patio');
      // menús de la portada y de pausa (se abren y se cierran todos los botones)
      const menus = await page.evaluate(() => {
        const G = window.__game, bad = []; G.toMenu();
        for (const id of [...document.querySelectorAll('#cover .cta2 button')].map((b) => b.id)) {
          try { document.getElementById(id).click(); G.render(); G.ui.hideMenu && G.ui.hideMenu(); } catch (e) { bad.push(id + ': ' + e.message); }
        }
        return { bad, errors: G.errors };
      });
      const arBtn = await page.evaluate(() => { const b = document.getElementById('btnAR'); return { exists: !!b, hidden: !b || b.hidden, fn: typeof window.__game.startAR }; });
      ok('botón de realidad aumentada oculto en PC', arBtn.exists && arBtn.hidden && arBtn.fn === 'function', JSON.stringify(arBtn));
      ok('botones de la portada abren sus menús', !menus.bad.length && menus.errors === 0, JSON.stringify(menus));
      // funciones nuevas (si existen)
      const extra = await page.evaluate(() => { const G = window.__game; return { errlog: !!(G.errLog), party: !!(G.party), breakT: !!(G.breaks) }; });
      ok('visor de errores, modo fiesta y descansos presentes', extra.errlog && extra.party && extra.breakT, JSON.stringify(extra));
      // enemigos nuevos, objetivos, granadas, palancas y peligros (con todo a la vez durante 30 s)
      const p2 = await page.evaluate(() => {
        const G = window.__game, P = G.play2; G.startDemo({ wave: 15 }); G.input.mouse.left = true;
        for (const t of ['splitter', 'engineer', 'mimic', 'mole', 'weaver', 'pulsar', 'bomber', 'warden', 'magnet', 'espejo']) for (let k = 0; k < 2; k++) G.enemies.spawn(t, k);
        P.startObj('gen', G.wave); P.throwDesk(); for (const L of P.lev) P.pull(L); for (const h of P.hz) { if (h.k === 'tr') h.t = 0.01; if (h.k === 'al') P.alarm(h); }
        return { lev: P.lev.length, hz: P.hz.length, nades: P.nades.length, obj: !!P.obj, n: G.enemies.list.length };
      });
      ok('palancas, peligros, granada y objetivo listos', p2.lev === 2 && p2.hz === 4 && p2.nades === 1 && p2.obj, JSON.stringify(p2));
      r = await step(page, 900); ok('enemigos nuevos, objetivos, palancas y peligros sin errores', r.errors === 0, JSON.stringify(r));
      for (const k of ['bombs', 'zone']) { await page.evaluate((k) => { const G = window.__game; G.play2.endObj(null); G.play2.startObj(k, G.wave); }, k); r = await step(page, 300); ok('objetivo ' + k + ' sin errores', r.errors === 0, JSON.stringify(r)); }
      // rifle de precisión con mira (zoom)
      const sn = await page.evaluate(() => { const G = window.__game, W = G.weapons; W.unlockUpTo(20); W.ammo && (W.ammo.sniper = 24); W.select(1, 'sniper'); return W.w[1].wid; });
      await page.evaluate(() => { const G = window.__game; G.input.mouse.right = true; }); r = await step(page, 120);
      const zf = await page.evaluate(() => { const G = window.__game; const z = { fov: G.zoomFov, wid: G.weapons.w[1].wid }; G.input.mouse.right = false; return z; });
      ok('rifle de precisión dispara y hace zoom sin errores', r.errors === 0 && (zf.wid !== 'sniper' || zf.fov > 0), JSON.stringify({ sn, zf, r }));
      // 5.3: élites nuevos (gigante, eléctrico, gélido), mini jefe NÚCLEO TORMENTA, FURIA FINAL de un jefe y modificadores nuevos
      await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 12 }); for (const el of ['giant', 'shock', 'frost']) G.enemies.spawn('brute', 0, { elite: el }); });
      r = await step(page, 240); ok('élites gigante, eléctrico y gélido sin errores', r.errors === 0, JSON.stringify(r));
      await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 6, mini: 'tormenta' }); });
      r = await step(page, 450); const mt = await page.evaluate(() => window.__game.enemies.list.some((e) => e.mini === 'tormenta' && !e.dead));
      ok('mini jefe NÚCLEO TORMENTA aparece y pelea sin errores', r.errors === 0 && mt, JSON.stringify({ r, mt }));
      await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 5 }); });
      for (let k = 0; k < 60; k++) { const on = await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 10; i++) G.tick(1 / 30); return !!(G.ui.boss && G.ui.boss.state === 'fight'); }); if (on) break; }
      const fu = await page.evaluate(() => { const G = window.__game, B = G.ui.boss; if (!B) return { boss: false }; B.hp = B.maxHp * 0.19; for (let i = 0; i < 90; i++) G.tick(1 / 30); return { boss: true, fury: !!B.fury, errors: G.errors }; });
      ok('FURIA FINAL del jefe al 20 % sin errores', fu.boss && fu.fury && fu.errors === 0, JSON.stringify(fu));
      // 5.4: ataque de furia propio del jefe, mini jefes PRISMA y BALUARTE, evento CAZA DORADA y modificadores nuevos
      const fm = await page.evaluate(() => { const G = window.__game, B = G.ui.boss; if (!B || B.dead) return { boss: false }; for (let i = 0; i < 160; i++) { G.tick(1 / 30); B.hp = Math.max(B.hp, B.maxHp * 0.1); } return { boss: true, moved: B.fmT !== undefined && B.fmT > 5, errors: G.errors }; });
      ok('ataque de FURIA propio del jefe sin errores', !fm.boss || (fm.moved && fm.errors === 0), JSON.stringify(fm));
      for (const [mi, w] of [['prisma', 7], ['baluarte', 17]]) {
        await page.evaluate(([mi, w]) => { const G = window.__game; G.startDemo({ wave: w, mini: mi }); }, [mi, w]);
        r = await step(page, 450); const mp = await page.evaluate((mi) => window.__game.enemies.list.some((e) => e.mini === mi && !e.dead), mi);
        ok('mini jefe ' + mi.toUpperCase() + ' aparece y pelea sin errores', r.errors === 0 && mp, JSON.stringify({ r, mp }));
      }
      await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 8 }); G.events.end(); G.events.begin('golden'); });
      r = await step(page, 240); const gd = await page.evaluate(() => { const G = window.__game, e = G.events.gold; return { gold: !!e, mat: !!(e && e.meshes[0].material === G._goldMat) }; });
      ok('evento CAZA DORADA: sale la máquina dorada sin errores', r.errors === 0 && gd.gold && gd.mat, JSON.stringify({ r, gd }));
      await page.evaluate(() => { const G = window.__game; G.toMenu(); G.settings.mods = ['precise', 'chain']; G.newGame(); G.godMode = true; });
      r = await step(page, 600); await page.evaluate(() => { const G = window.__game; G.settings.mods = []; });
      ok('modificadores PUNTERÍA y REACCIÓN EN CADENA sin errores', r.errors === 0, JSON.stringify(r));
      // galería de tiro: 60 s completos
      await page.evaluate(() => { const G = window.__game; G.play2.startGallery(); G.input.mouse.left = true; });
      r = await step(page, 1900);
      const gal = await page.evaluate(() => { const G = window.__game; return { state: G.state, gallery: !!G.gallery, menu: !!(G.ui.menu && /GALER/.test(G.ui.menu.title)) }; });
      ok('galería de tiro termina con resultados y sin errores', r.errors === 0 && gal.state === 'over' && !gal.gallery && gal.menu, JSON.stringify({ gal, r }));
      // modo foto y tarjeta de resultado
      const ph = await page.evaluate(() => { const G = window.__game; G.toMenu(); return { cap: !!G.capture, gfx: !!G.gfx, errors: G.errors }; });
      ok('modo foto, tarjeta y efectos presentes', ph.cap && ph.gfx && ph.errors === 0, JSON.stringify(ph));
      // revisión a fondo: cada arma dispara 3 s
      await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 8 }); G.weapons.unlockUpTo(99); G.input.mouse.left = true; });
      const wbad = [];
      for (const wid of await page.evaluate(() => [...window.__game.weapons.unlocked])) {
        await page.evaluate((id) => { const G = window.__game, W = G.weapons; if (W.ammo[id] !== undefined) W.ammo[id] = 999; W.select(1, id); }, wid);
        const e0 = await errCount(page); r = await step(page, 90); if (r.errors !== e0) wbad.push(wid);
      }
      ok('todas las armas disparan sin errores', !wbad.length && r.errors === 0, JSON.stringify({ wbad, r }));
      // revisión a fondo: se presiona cada opción de cada menú (hasta 3 niveles), sin las que borran datos o salen
      const fz = await page.evaluate(() => {
        const G = window.__game, U = G.ui, bad = [], seen = new Set(); let n = 0;
        window.prompt = () => null; window.confirm = () => false; window.alert = () => {};
        const SKIP = /BORRAR|ELIMINAR|RECARGA|EN LÍNEA|SALIR|COPIAR|COMPARTIR|PANTALLA|IMPORT|EXPORT|DESCARG|GRABA|NOMBRE|AGREGAR JUGADOR|RESTABLEC|REINICIAR|CÓDIGO DE|REALIDAD AUMENT|GIROSC/i;
        const txt = (l) => { try { return String(typeof l === 'function' ? l() : l); } catch (e) { bad.push('etiqueta: ' + e.message); return '?'; } };
        const reset = (root) => { if (G.state !== 'menu') G.toMenu(); for (let i = 0; i < 3; i++) G.tick(1 / 30); U.showMenu(G.menus[root]()); };
        const walk = (root, path) => { reset(root); for (const i of path) { const it = U.menu.items[i]; it.onClick ? it.onClick() : it.inc && it.inc(); } return U.menu; };
        const explore = (root, path, depth) => {
          let def; try { def = walk(root, path); } catch (e) { bad.push(root + path.join('.') + ': ' + e.message); return; }
          const items = (def && def.items) || [];
          for (let i = 0; i < items.length && n < 500; i++) {
            const lb = txt(items[i].label); if (SKIP.test(lb) || items[i].onInput) continue;
            try {
              const d = walk(root, path), it = d.items[i]; n++;
              if (it.inc) { it.inc(); U.refresh(); it.dec(); U.refresh(); continue; }
              it.onClick && it.onClick(); U.refresh && U.refresh(); G.render();
              for (let k = 0; k < 30; k++) G.tick(1 / 30);
              const nd = U.menu; const key = nd && nd.title ? txt(nd.title) : '';
              if (nd && nd !== d && depth < 3 && G.state === 'menu' && key && key !== 'ARENA' && !seen.has(key)) { seen.add(key); explore(root, [...path, i], depth + 1); }
            } catch (e) { bad.push(root + ' › ' + lb + ': ' + e.message); }
          }
        };
        for (const root of ['titleMenu', 'settingsMenu', 'looksMenu', 'modsMenu', 'demoMenu']) { seen.add(root); explore(root, [], 1); }
        G.toMenu(); return { n, bad: bad.slice(0, 8), errors: G.errors };
      });
      ok('cada opción de los menús funciona sin errores (' + fz.n + ' probadas)', !fz.bad.length && fz.errors === 0 && fz.n > 40, JSON.stringify(fz));
      // revisión a fondo: modo foto entra, se mueve y sale; continuar desde punto de control; memoria estable
      const ph2 = await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 3 }); for (let i = 0; i < 30; i++) G.tick(1 / 30); G.pause && G.pause(); const ok1 = (G.capture.startPhoto(), G.state); for (let i = 0; i < 30; i++) { G.tick(1 / 30); G.render(); } G.capture.endPhoto && G.capture.endPhoto(); return { inPhoto: ok1, after: G.state, errors: G.errors }; });
      ok('modo foto entra y sale sin errores', ph2.inPhoto === 'photo' && ph2.errors === 0, JSON.stringify(ph2));
      // laboratorio gráfico (5.1): cada vista y cada capa, y al salir la escena queda igual que antes
      const lab = await page.evaluate(() => {
        const G = window.__game, sc = G.scene, R = G.renderer; G.startDemo({ wave: 9 }); for (let i = 0; i < 150; i++) G.tick(1 / 30); G.pause();
        const before = { bg: !!sc.background, fog: !!sc.fog, env: !!sc.environment, sh: R.shadowMap.enabled, post: G.settings.post, kids: sc.children.length };
        const moon0 = G.world.lights.moon.position.clone();
        const far0 = G.camera.far;
        G.lab.open(); const opened = G.lab.on && !!document.getElementById('labPanel');
        const mo = G.world.lights.moon, sh0 = [mo.shadow.mapSize.x, mo.shadow.bias, mo.shadow.normalBias]; G.lab.shadowRes(256); G.lab.toggle('acne'); for (let i = 0; i < 4; i++) { G.tick(1 / 30); G.render(); } const shOk = mo.shadow.mapSize.x === 256 && mo.shadow.bias === 0; G.lab.toggle('acne');
        const ci = document.querySelectorAll('#labPanel .lcam input'); if (ci.length === 2) { ci[1].value = 12; ci[1].oninput(); } const camOk = G.camera.far === 12;
        const sun = G.lab.sunSet(140, 12); const sunOk = Math.abs(G.lab.sunGet().el - 12) <= 1 && G.world.lights.moon.position.distanceTo(moon0) > 5 && !!G.lab.sunArrow;
        for (const m of ['wire', 'normal', 'depth', 'clay', 'flat', 'lambert', 'phong', 'albedo', 'uv', 'over', 'final']) { G.lab.setMode(m); for (let i = 0; i < 4; i++) { G.tick(1 / 30); G.render(); } }
        for (const l of ['axes', 'cols', 'shcam', 'ortho', 'shadows', 'fog', 'env', 'lights']) { G.lab.toggle(l); for (let i = 0; i < 4; i++) { G.tick(1 / 30); G.render(); } G.lab.toggle(l); }
        G.lab.toggle('ortho'); G.lab.toggle('cols'); G.lab.setMode('wire'); for (let i = 0; i < 13; i++) { G.tick(1 / 30); G.render(); }
        G.lab.toggle('ortho'); G.lab.toggle('cols'); G.lab.setMode('final'); document.querySelector('#labPanel .lpick').click(); const sel = G.lab.sel, g = sel && sel.group, p0 = g && g.position.clone(), s0 = g && g.scale.x;
        const ins = [...document.querySelectorAll('#labPanel .ltr .lsl input')]; if (ins.length === 7) { ins[0].value = 2; ins[0].oninput(); ins[6].value = 2; ins[6].oninput(); } const moved = g ? g.position.distanceTo(p0) > 1.9 && Math.abs(g.scale.x - s0 * 2) < 1e-6 : false;
        for (let i = 0; i < 13; i++) { G.tick(1 / 30); G.render(); }
        G.lab.setMode('normal'); document.querySelector('#labPanel .lsplit').click(); for (let i = 0; i < 6; i++) { G.tick(1 / 30); G.gfx.render(); } const split = G.lab.split && !!document.getElementById('labSplit') && !G.renderer.getScissorTest() && G.scene.children.length > 0; document.querySelector('#labPanel .lsplit').click(); const splitOff = !G.lab.split && !document.getElementById('labSplit'); G.lab.setMode('final');
        document.querySelector('#labPanel .ltour').click(); const tm = new Set(); for (let i = 0; i < 240; i++) { G.tick(0.1); if (i % 10 === 0) { G.render(); tm.add(G.lab.mode); } } const tour = G.lab.tourOn && tm.size >= 3; G.lab.tour(false); const tourOff = !G.lab.tourOn && G.lab.mode === 'final' && !document.body.classList.contains('labtour');
        const stats = document.querySelector('#labPanel .lstats').textContent; G.lab.close(); const restored = g ? g.position.distanceTo(p0) < 1e-6 && Math.abs(g.scale.x - s0) < 1e-6 : false;
        const after = { bg: !!sc.background, fog: !!sc.fog, env: !!sc.environment, sh: R.shadowMap.enabled, post: G.settings.post, kids: sc.children.length };
        return { opened, same: JSON.stringify(before) === JSON.stringify(after), before, after, ov: !!sc.overrideMaterial, ortho: G.camera.projectionMatrix.elements[15], state: G.state, stats: /Llamadas de dibujo\s+\d+/.test(stats), matrix: /matriz del modelo/.test(stats), moved, restored, tour, tourOff, split, splitOff, sunOk, sunBack: G.world.lights.moon.position.distanceTo(moon0) < 1e-6 && !G.lab.sunArrow, camOk, camBack: G.camera.far === far0, shOk, shBack: mo.shadow.mapSize.x === sh0[0] && mo.shadow.bias === sh0[1] && mo.shadow.normalBias === sh0[2], errors: G.errors };
      });
      ok('laboratorio gráfico: vistas, capas, recorrido, pantalla dividida, luz, sombras y transformaciones sin errores y la escena queda como estaba', lab.opened && lab.same && !lab.ov && lab.ortho === 0 && lab.state === 'paused' && lab.stats && lab.matrix && lab.moved && lab.restored && lab.tour && lab.tourOff && lab.split && lab.splitOff && lab.sunOk && lab.sunBack && lab.shOk && lab.shBack && lab.camOk && lab.camBack && lab.errors === 0, JSON.stringify(lab));
      const mem = [];
      for (let k = 0; k < 3; k++) { await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 10 }); G.input.mouse.left = true; }); await step(page, 300); mem.push(await page.evaluate(() => { const m = window.__game.renderer.info.memory; return m.geometries + m.textures; })); }
      ok('la memoria de gráficos no crece entre partidas', mem[2] <= mem[0] * 1.25 + 30, JSON.stringify(mem));
      const perf = await page.evaluate(() => { const G = window.__game; G.startDemo({ wave: 25, endless: true }); for (let i = 0; i < 60; i++) G.tick(1 / 30); const t = performance.now(); for (let i = 0; i < 120; i++) G.tick(1 / 30); return Math.round((performance.now() - t) / 120 * 100) / 100; });
      console.log('  rendimiento: ' + perf + ' ms por cuadro de lógica en oleada 25');
    }
    ok(arena + ': consola sin errores', !errs.length, errs.slice(0, 4).join(' || '));
    if (arena !== 'patio') await shot(page, 'escritorio_' + arena);
    if (arena === 'patio' || arena === 'subestacion') {
      const chI = arena === 'patio' ? 0 : 5, sr = await storyRun(page, chI);
      await shot(page, 'historia_' + arena);
      ok('historia cap. ' + (chI + 1) + ': se juega completo sin errores (escenas sin voz y sin pistolas, misiones, mejoras y jefe)', !sr.fail && sr.end.state === 'win' && /COMPLETAD/.test(sr.end.title + sr.end2) && sr.cut >= 4 && sr.spoke === 0 && (sr.gunsShown || 0) <= 1, JSON.stringify(sr).slice(0, 600));
      const m = await page.evaluate(() => { const G = window.__game, S = G.story, bad = []; G.story.stop(); G.toMenu();
        try { const d = S.menu(); G.ui.showMenu(d); for (const it of d.items) if (it.onClick && it.label !== 'VOLVER') { it.onClick(); G.ui.hideMenu(); G.ui.showMenu(d); } G.ui.push(S.archiveMenu()); G.ui.push(S.castMenu()); G.ui.hideMenu(); } catch (e) { bad.push(e.message); }
        return { bad, errors: G.errors }; });
      ok('historia: menús (capítulos, archivo y personajes) sin errores', !m.bad.length && m.errors === 0, JSON.stringify(m));
    }
  } catch (e) { ok(arena + ': la prueba terminó', false, e.message); }
  await ctx.close();
}

/* 105 · sombras de contacto (GTAO): se fuerzan con ?ao=1 porque en las pruebas van apagadas por lentitud */
{
  console.log('\nESCRITORIO · sombras de contacto');
  const { ctx, page, errs } = await open({ viewport: { width: 960, height: 540 } }, 'ao=1', 'Sombras de contacto');
  try {
    await page.evaluate(() => { const G = window.__game; G.godMode = true; G.startPC(); });
    const r = await step(page, 240);
    const ao = await page.evaluate(() => { const g = window.__game.gfx; return { has: !!g.ao, on: !!(g.ao && g.ao.enabled), broken: !!g.postBroken }; });
    ok('sombras de contacto activas en calidad ALTA y sin errores', r.errors === 0 && ao.has && ao.on && !ao.broken, JSON.stringify({ ...r, ...ao }));
    await shot(page, 'sombras_contacto');
  } catch (e) { ok('sombras de contacto', false, String(e)); }
  if (errs.length) console.log(errs.slice(0, 5).join('\n'));
  await ctx.close();
}

/* ════════ 2) TELÉFONO ════════ */
for (const dev of ['Pixel 7 landscape', 'iPhone 13 landscape']) {
  console.log('\nTELÉFONO · ' + dev);
  const d = devices[dev] || devices['Pixel 5 landscape'];
  const { ctx, page, errs } = await open({ ...d }, '', 'Teléfono ' + dev);
  try {
    const cb = await page.evaluate(() => { const vis = (id) => { const b = document.getElementById(id); return !!b && !b.hidden && b.offsetParent !== null; }; return { pc: vis('btnPC'), phone: vis('btnPhone'), vr: vis('btnVR'), dev: window.__game.device }; });
    ok(dev + ': solo aparece JUGAR EN TELÉFONO (sin PC ni VR)', cb.dev === 'phone' && cb.phone && !cb.pc && !cb.vr, JSON.stringify(cb));
    await page.evaluate(() => { const G = window.__game; G.godMode = true; return G.startPhone(); });
    await page.evaluate(() => { const G = window.__game, Wp = G.weapons; for (const id of ['sword', 'shotgun', 'disc', 'rifle', 'bow', 'launcher', 'flamer', 'ray']) try { Wp.unlock ? Wp.unlock(id) : Wp.unlocked.add(id); } catch (e) { Wp.unlocked.add(id); } });
    await step(page, 120);
    await page.waitForTimeout(1500);
    const q = await page.evaluate(() => window.__game.settings.quality);
    ok(dev + ': el teléfono empieza en calidad ALTA', q === 'alta', q);
    const lay = await page.evaluate(() => {
      const R = (el) => el.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const ws = [...document.querySelectorAll('#wbar > div')].map((d) => ({ t: d.textContent, r: R(d) })), bs = [...document.querySelectorAll('#touch.show .tbtn')].map((b) => ({ t: b.dataset.a, r: R(b) }));
      const over = []; for (const w of ws) for (const b of bs) if (hit(w.r, b.r)) over.push(w.t + ' bajo ' + b.t);
      const out = ws.filter((w) => w.r.left < 0 || w.r.right > innerWidth + 1 || w.r.bottom > innerHeight + 1).map((w) => w.t);
      return { n: ws.length, nb: bs.length, over, out, w: innerWidth, h: innerHeight };
    });
    ok(dev + ': barra de armas sin chocar con los botones', lay.n === 10 && lay.nb >= 8 && !lay.over.length && !lay.out.length, JSON.stringify(lay));
    // tocar el arma 9 la elige
    const picked = await page.evaluate(async () => { const d = document.querySelectorAll('#wbar > div')[8], r = d.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.touchscreen.tap(picked[0], picked[1]); await step(page, 10); await page.waitForTimeout(300); await step(page, 10);
    const wid = await page.evaluate(() => window.__game.weapons.w[1].wid);
    ok(dev + ': tocar un arma en la barra la elige', wid === 'ray', wid);
    await shot(page, 'telefono_' + dev.split(' ')[0]);
    const r = await step(page, 600); ok(dev + ': se juega sin errores', r.errors === 0, JSON.stringify(r));
    // 108 · acomodar botones: elegir DISPARAR, agrandarlo, moverlo con el dedo y guardar
    const ed = await page.evaluate(() => {
      const G = window.__game, T = G.input.touch; G.pause();
      let done = false; T.startEdit(() => { done = true; });
      const b = T.root.querySelector('.tb-fire'), r0 = b.getBoundingClientRect(); T.select(b); T.editCmd('plus'); T.editCmd('plus');
      const ev = (t, x, y) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, clientX: x, clientY: y }));
      ev('pointerdown', r0.left + 30, r0.top + 30); ev('pointermove', r0.left - 30, r0.top - 10); ev('pointerup', r0.left - 30, r0.top - 10);
      const L = G.settings.touchLayout.fire || {}; T.editCmd('ok');
      const r1 = b.getBoundingClientRect(), saved = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /ajustes|settings/i.test(k)) || '{}') || '{}');
      const out = { done, s: L.s, dx: L.dx, grew: r1.width > r0.width * 1.1, moved: r1.left < r0.left - 20, kept: !!(saved.touchLayout && saved.touchLayout.fire), bar: !!document.getElementById('tEditBar'), errors: G.errors };
      G.settings.touchLayout = {}; T.applyLayout(); G.resume && G.resume(); return out;
    });
    ok(dev + ': acomodar botones (mover, agrandar y guardar)', ed.done && ed.s > 1.2 && ed.dx < -40 && ed.grew && ed.moved && !ed.bar && ed.errors === 0, JSON.stringify(ed));
    ok(dev + ': consola sin errores', !errs.length, errs.slice(0, 4).join(' || '));
  } catch (e) { ok(dev + ': la prueba terminó', false, e.message); }
  await ctx.close();
}

/* ════════ 3) VISOR SIMULADO (Quest 3) ════════ */
if (fs.existsSync(path.join(HERE, '.build', 'iwer.js'))) {
  console.log('\nVISOR · Quest 3 simulado');
  const { ctx, page, errs } = await open({ viewport: { width: 1280, height: 720 } }, 'xr=1', 'Visor');
  try {
    const sup = await page.evaluate(() => navigator.xr && navigator.xr.isSessionSupported('immersive-vr'));
    ok('visor: el navegador ve un Quest 3', !!sup, String(sup));
    await page.click('#btnVR', { timeout: 15000 }).catch(() => page.evaluate(() => window.__game.startVR()));
    await page.waitForFunction(() => window.__game.renderer.xr.isPresenting, null, { timeout: 20000 });
    ok('visor: entra a VR', true);
    await page.waitForTimeout(1500);
    const q = await page.evaluate(() => ({ q: window.__game.settings.quality, auto: window.__game.settings.autoGfx }));
    ok('visor: calidad ALTA y sin ajuste automático', q.q === 'alta' && !q.auto, JSON.stringify(q));
    // empezar partida y disparar con el gatillo derecho
    await page.evaluate(() => { const G = window.__game; G.godMode = true; if (G.state === 'menu') G.newGame(); });
    await page.waitForTimeout(800);
    const before = await page.evaluate(() => window.__game.player.stats.shots || 0);
    await page.evaluate(() => { const c = window.__xrDevice.controllers.right; c.updateButtonValue('trigger', 1); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const c = window.__xrDevice.controllers.right; c.updateButtonValue('trigger', 0); });
    const after = await page.evaluate(() => window.__game.player.stats.shots || 0);
    ok('visor: el gatillo dispara', after > before, before + ' → ' + after);
    await page.waitForTimeout(6000);
    const st = await page.evaluate(() => ({ state: window.__game.state, errors: window.__game.errors, quality: window.__game.settings.quality }));
    ok('visor: juega 6 s sin errores y sin bajar la calidad', st.errors === 0 && st.quality === 'alta', JSON.stringify(st));
    // laboratorio gráfico en el visor: se abre desde la pausa, cambia los materiales de la escena pero no los del panel flotante, y al regresar todo vuelve
    const vl = await page.evaluate(async () => {
      const G = window.__game, wait = (ms) => new Promise((r) => setTimeout(r, ms)); G.pause(); await wait(300); G.lab.open(); await wait(300);
      const open = { on: G.lab.on, vr: G.lab.inVR, menu: String(G.ui.menu && G.ui.menu.title) }; G.lab.setMode('wire'); G.lab.toggle('cols'); await wait(800);
      let wire = 0; G.scene.traverse((o) => { if (o.isMesh && o.visible && o.material && o.material.wireframe) wire++; }); const panelOk = !G.ui.vr.panel.material.wireframe;
      const mi = G.ui.menu.items.find((x) => /VISTA DESDE ARRIBA/.test(typeof x.label === 'function' ? x.label() : x.label)); if (mi) mi.onClick(); await wait(600); const mini = !!(G.lab.mini && G.lab.mini.on && G.lab.mini.grp.parent);
      G.ui.back(); await wait(800); let left = 0; G.scene.traverse((o) => { if (o.isMesh && o.material === G.lab.ov?.wire) left++; });
      return { open, wire, panelOk, mini, miniGone: !G.lab.mini, closed: !G.lab.on, left, helpers: G.lab.helpers.length, menu: String(G.ui.menu && G.ui.menu.title), errors: G.errors };
    });
    ok('visor: laboratorio gráfico abre, cambia la vista sin tocar el panel, muestra la maqueta desde arriba y se cierra al regresar', vl.open.on && vl.open.vr && vl.wire > 10 && vl.panelOk && vl.mini && vl.miniGone && vl.closed && vl.left === 0 && vl.helpers === 0 && vl.errors === 0, JSON.stringify(vl));
    ok('visor: consola sin errores', !errs.length, errs.slice(0, 4).join(' || '));
    // 93 · realidad aumentada del teléfono (el Quest simulado también da 'immersive-ar'): entra, dispara con el botón de la pantalla y sale con PAUSA
    await page.evaluate(async () => { const s = window.__game.renderer.xr.getSession(); if (s) await s.end(); });
    await page.waitForFunction(() => !window.__game.renderer.xr.isPresenting, null, { timeout: 15000 });
    await page.evaluate(() => window.__game.startAR());
    await page.waitForFunction(() => window.__game.renderer.xr.isPresenting && window.__game.arPhone, null, { timeout: 20000 });
    await page.waitForTimeout(1000);
    const ar0 = await page.evaluate(() => { const G = window.__game; G.godMode = true; G.input.touch.hold.fire = true; return G.player.stats.shots; });
    const arS = await step(page, 240);
    const ar = await page.evaluate(() => { const G = window.__game; G.input.touch.hold.fire = false; return { shots: G.player.stats.shots, gun: G.weapons.w[1].group.parent === G.camera, hud: !document.getElementById('hud').classList.contains('hidden'), mr: !!G.mr }; });
    ok('teléfono AR: entra, el arma va en la cámara y el botón dispara', arS.errors === 0 && ar.gun && ar.mr && ar.shots > ar0, JSON.stringify({ ar0, ar, arS }));
    await page.evaluate(() => { window.__game.input.touch.edge.pause = true; }); await step(page, 5);
    await page.waitForFunction(() => !window.__game.renderer.xr.isPresenting, null, { timeout: 15000 });
    const arEnd = await page.evaluate(() => ({ ar: !!window.__game.arPhone, state: window.__game.state, errors: window.__game.errors }));
    ok('teléfono AR: PAUSA sale y deja la partida en pausa', !arEnd.ar && arEnd.state === 'paused' && arEnd.errors === 0, JSON.stringify(arEnd));
    ok('teléfono AR: consola sin errores', !errs.length, errs.slice(0, 4).join(' || '));
  } catch (e) { ok('visor: la prueba terminó', false, e.message + ' ' + errs.slice(0, 3).join(' || ')); }
  await ctx.close();
} else console.log('\n(sin Quest 3 simulado: falta tests/.build/iwer.js)');

await browser.close(); server.close();
const sum = '### Pruebas del juego\n\n' + results.map((r) => (r.pass ? '✅ ' : '❌ ') + r.name + (r.info && !r.pass ? ' — `' + r.info.slice(0, 300) + '`' : '')).join('\n') + '\n\n**' + (results.length - failed) + ' de ' + results.length + ' pasaron.**\n';
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, sum);
fs.writeFileSync(path.join(OUT, 'resumen.md'), sum);
console.log('\n' + (results.length - failed) + ' de ' + results.length + ' pruebas pasaron.');
if (gh) console.log('::notice title=Resultado::' + (results.length - failed) + ' de ' + results.length + ' pruebas pasaron');
process.exit(failed ? 1 : 0);
