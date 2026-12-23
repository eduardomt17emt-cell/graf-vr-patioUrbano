// hudutil.js — funciones de dibujo 2D compartidas por el HUD de PC y los paneles de VR (radar, rectángulos, texto).
import { ELITES } from './elites.js';
import { clamp } from './util.js';
import { CFG } from './config.js';

export const fmt = (n) => Math.round(n).toLocaleString('es-MX');

export function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

// Texto con salto de línea automático. Devuelve la altura usada.
export function wrapText(c, text, x, y, maxW, lineH, align = 'left') {
  const words = String(text).split(' '); let line = '', yy = y; c.textAlign = align;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lineH; } else line = t;
  }
  if (line) { c.fillText(line, x, yy); yy += lineH; }
  return yy - y;
}

// Radar circular: el jugador al centro, "arriba" = hacia donde mira. Enemigos como puntos de color.
const eliteCss = (k) => { const c = ELITES[k].col; return 'rgb(' + c.map((v) => Math.round(Math.min(1, v) * 255)).join(',') + ')'; };
const RC = { medusa: '#8dff3a', mine: '#ff9a3a', brute: '#ff7a1a', turret: '#ff4fa0', boss: '#b58cff', leaper: '#d46bff', guardian: '#4fb6ff', sniper: '#ff3a3a', medic: '#6dffb0', artillery: '#ffc13a', swarm: '#ff5a7a', phantom: '#8cf4ff', thief: '#ffe14a', mimic: '#c89a5a', splitter: '#5dff8a', engineer: '#ffd23a', mole: '#ffb020', weaver: '#e6efff', pulsar: '#a066ff', bomber: '#ff8c2a', warden: '#46e0ff', magnet: '#ff4a4a', espejo: '#d8ecff' };
export function drawRadar(c, cx, cy, rad, G, t) {
  const RANGE = 56, s = rad / RANGE;
  c.save(); c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.clip();
  // 5.2: fondo casi opaco (antes se veían las ventanas a través y costaba leerlo)
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(14,40,78,.86)'); g.addColorStop(1, 'rgba(4,10,24,.93)'); c.fillStyle = g; c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  // dirección de la mirada
  const hd = G.head; G.camera.getWorldDirection(G._v1); let fx = G._v1.x, fz = G._v1.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; const rx = -fz, rz = fx;
  const P = (x, z) => { const dx = x - hd.x, dz = z - hd.z; return [cx + (dx * rx + dz * rz) * s, cy - (dx * fx + dz * fz) * s]; };
  // 5.2: plano de la arena (obstáculos vistos desde arriba), dibujado una vez y girado con la mirada
  const M = arenaMap(G); if (M) { const k = M.k, ox = -M.L - hd.x, oz = -M.L - hd.z; c.save(); c.transform(s * rx * k, -s * fx * k, s * rz * k, -s * fz * k, cx + s * (rx * ox + rz * oz), cy - s * (fx * ox + fz * oz)); c.drawImage(M.cv, 0, 0); c.restore(); }
  c.strokeStyle = 'rgba(120,200,255,.2)'; c.lineWidth = 1; for (const k of [0.33, 0.66]) { c.beginPath(); c.arc(cx, cy, rad * k, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(cx - rad, cy); c.lineTo(cx + rad, cy); c.moveTo(cx, cy - rad); c.lineTo(cx, cy + rad); c.stroke();
  // compuertas de salida de enemigos (naranja; parpadean cuando sale uno)
  if (G.world && G.world.gates) for (const gt of G.world.gates) { const [px, py] = P(gt.outX, gt.outZ); c.globalAlpha = 0.55 + 0.45 * Math.min(1, gt.flash || 0); c.fillStyle = '#ff9a3a'; c.beginPath(); c.moveTo(px, py - 4); c.lineTo(px + 4, py); c.lineTo(px, py + 4); c.lineTo(px - 4, py); c.closePath(); c.fill(); c.globalAlpha = 1; }
  // objetivos: generador, bombas, zona y chip de memoria del modo historia (rombo con pulso; en la orilla si están lejos)
  const goal = (x, z, col) => { let [px, py] = P(x, z); const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy), lim = rad - 7; if (d > lim) { px = cx + dx / d * lim; py = cy + dy / d * lim; }
    const pk = 0.5 + 0.5 * Math.sin(t * 5); c.strokeStyle = col; c.lineWidth = 2; c.globalAlpha = 0.5 + 0.5 * pk; c.beginPath(); c.arc(px, py, 6 + pk * 3, 0, 7); c.stroke(); c.globalAlpha = 1;
    c.fillStyle = col; c.beginPath(); c.moveTo(px, py - 5); c.lineTo(px + 5, py); c.lineTo(px, py + 5); c.lineTo(px - 5, py); c.closePath(); c.fill(); };
  const O = G.play2 && G.play2.obj; if (O) { if (O.p && O.k !== 'bombs') goal(O.p.x, O.p.z, '#ffd34d'); if (O.b) for (const bb of O.b) if (!bb.done) goal(bb.p.x, bb.p.z, '#ff5a3a'); }
  const ch = G.story && G.story.active && G.story.chip; if (ch && ch.p) goal(ch.p.x, ch.p.z, G.story.ch ? G.story.ch.accent : '#7fe9ff');
  // límite de la arena (círculo de radio ARENA_R centrado en el origen)
  c.strokeStyle = 'rgba(80,190,255,.65)'; c.lineWidth = 2; c.beginPath();
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, [px, py] = P(Math.cos(a) * CFG.ARENA_R, Math.sin(a) * CFG.ARENA_R); i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
  // premios
  if (G.pickups) for (const it of G.pickups.items) { if (it.kind === 'scrap') continue; const [px, py] = P(it.x, it.z); c.fillStyle = it.kind === 'health' ? '#5dffa0' : it.kind === 'shield' ? '#7aa2ff' : it.kind === 'coolant' ? '#7fe9ff' : '#cf8dff'; c.fillRect(px - 2, py - 2, 4, 4); }
  // enemigos
  for (const e of G.enemies.list) {
    if (e.dead || (e.phased && !e.marked) || e.cloaked) continue; const [px, py] = P(e.group.position.x, e.group.position.z), r = e.type === 'boss' ? 6 : e.mini ? 5.2 : (e.type === 'brute' || e.type === 'guardian' || e.type === 'artillery') ? 4.5 : 3.2;   // el FANTASMA en fase no sale en el radar
    c.fillStyle = e.mini ? '#ffd23a' : RC[e.type] || '#f55'; c.beginPath(); if (e.type === 'turret' || e.type === 'artillery') c.rect(px - r, py - r, r * 2, r * 2); else if (e.type === 'sniper' || e.type === 'leaper') { c.moveTo(px, py - r - 1); c.lineTo(px + r + 1, py + r); c.lineTo(px - r - 1, py + r); c.closePath(); } else if (e.type === 'medic') { c.rect(px - 1.6, py - r, 3.2, r * 2); c.rect(px - r, py - 1.6, r * 2, 3.2); } else if (e.type === 'espejo') { for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.5236; c[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * (r + 0.8), py + Math.sin(a) * (r + 0.8)); } c.closePath(); } else if (e.type === 'bomber') { c.moveTo(px, py - r - 1); c.lineTo(px + r + 2.5, py + r); c.lineTo(px, py + r * 0.3); c.lineTo(px - r - 2.5, py + r); c.closePath(); } else c.arc(px, py, r, 0, 7); c.fill();   // 5.4: hexágono = ESPEJO, ala = BOMBARDERO
    if (e.elite && ELITES[e.elite]) { c.strokeStyle = eliteCss(e.elite); c.lineWidth = 1.6; c.beginPath(); c.arc(px, py, r + 2.4, 0, 7); c.stroke(); }   // 5.3: élites con un aro de su color
    if (e.golden) { const k = (t * 1.4) % 1; c.strokeStyle = 'rgba(255,200,60,' + (1 - k).toFixed(2) + ')'; c.lineWidth = 2.4; c.beginPath(); c.arc(px, py, r + 2 + k * 11, 0, 7); c.stroke(); }   // 5.4: la máquina DORADA late en el radar
    if (e.marked) { const k = (t * 1.8) % 1; c.strokeStyle = 'rgba(255,225,90,' + (1 - k).toFixed(2) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(px, py, r + 3 + k * 9, 0, 7); c.stroke(); }
  }
  // jugador (triángulo)
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(cx, cy - 7); c.lineTo(cx + 5, cy + 5); c.lineTo(cx - 5, cy + 5); c.closePath(); c.fill();
  // barrido
  const a = (t * 1.6) % (Math.PI * 2); c.strokeStyle = 'rgba(120,230,255,.22)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); c.stroke();
  c.restore(); c.strokeStyle = 'rgba(120,210,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
}

// plano de la arena para el radar: contorno y obstáculos (cajas y columnas de las colisiones) en un canvas de 256 px
let MAP = null;
export function arenaMap(G) {
  const W = G.world; if (!W || !W.colliders) return null; if (MAP && MAP.w === W) return MAP;
  const R = CFG.ARENA_R || 44, L = R + 4, N = 256, k = (2 * L) / N, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
  c.translate(N / 2, N / 2); c.scale(1 / k, 1 / k);                                           // de metros a píxeles del plano (x → derecha, z → abajo)
  c.fillStyle = 'rgba(40,90,150,.28)'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
  c.fillStyle = 'rgba(150,190,235,.5)'; c.strokeStyle = 'rgba(190,225,255,.55)'; c.lineWidth = 0.25;
  for (const o of W.colliders) {
    if (o.dyn) continue;                                                                         // los objetos que se mueven (barriles, cajas) no van en el plano
    if (o.k === 'b' && o.hx > 0.25 && o.hz > 0.25 && Math.hypot(o.x, o.z) < L) { c.save(); c.translate(o.x, o.z); c.rotate(-(o.rot || 0)); c.fillRect(-o.hx, -o.hz, o.hx * 2, o.hz * 2); c.strokeRect(-o.hx, -o.hz, o.hx * 2, o.hz * 2); c.restore(); }
    else if (o.k === 'c' && o.r >= 0.3 && Math.hypot(o.x, o.z) < L) { c.beginPath(); c.arc(o.x, o.z, o.r, 0, 7); c.fill(); }
  }
  MAP = { w: W, cv, k, L }; return MAP;
}

// 5.2: mapa grande de la arena (norte arriba): plano, compuertas, premios, enemigos, objetivos y el jugador con su mirada
export function drawBigMap(c, N, G, t) {
  const M = arenaMap(G); c.clearRect(0, 0, N, N); if (!M) return;
  const cx = N / 2, cy = N / 2, rad = N / 2 - 6, s = rad / M.L, P = (x, z) => [cx + x * s, cy + z * s];
  c.save(); c.beginPath(); c.arc(cx, cy, rad, 0, 7); c.clip();
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(14,40,78,.94)'); g.addColorStop(1, 'rgba(4,10,24,.96)'); c.fillStyle = g; c.fillRect(0, 0, N, N);
  c.drawImage(M.cv, cx - rad, cy - rad, rad * 2, rad * 2);
  c.strokeStyle = 'rgba(120,200,255,.12)'; c.lineWidth = 1; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(cx + k * rad / 4, 0); c.lineTo(cx + k * rad / 4, N); c.moveTo(0, cy + k * rad / 4); c.lineTo(N, cy + k * rad / 4); c.stroke(); }
  c.strokeStyle = 'rgba(80,190,255,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, (CFG.ARENA_R || 44) * s, 0, 7); c.stroke();
  if (G.world && G.world.gates) for (const gt of G.world.gates) { const [px, py] = P(gt.outX, gt.outZ); c.globalAlpha = 0.6 + 0.4 * Math.min(1, gt.flash || 0); c.fillStyle = '#ff9a3a'; c.beginPath(); c.moveTo(px, py - 7); c.lineTo(px + 7, py); c.lineTo(px, py + 7); c.lineTo(px - 7, py); c.closePath(); c.fill(); c.globalAlpha = 1; }
  if (G.pickups) for (const it of G.pickups.items) { if (it.kind === 'scrap') continue; const [px, py] = P(it.x, it.z); c.fillStyle = it.kind === 'health' ? '#5dffa0' : it.kind === 'shield' ? '#7aa2ff' : '#ffe36a'; c.beginPath(); c.arc(px, py, 4, 0, 7); c.fill(); }
  const goal = (x, z, col) => { const [px, py] = P(x, z), pk = 0.5 + 0.5 * Math.sin(t * 5); c.strokeStyle = col; c.lineWidth = 2.5; c.globalAlpha = 0.45 + 0.55 * pk; c.beginPath(); c.arc(px, py, 10 + pk * 5, 0, 7); c.stroke(); c.globalAlpha = 1; c.fillStyle = col; c.beginPath(); c.moveTo(px, py - 8); c.lineTo(px + 8, py); c.lineTo(px, py + 8); c.lineTo(px - 8, py); c.closePath(); c.fill(); };
  const O = G.play2 && G.play2.obj; if (O) { if (O.p && O.k !== 'bombs') goal(O.p.x, O.p.z, '#ffd34d'); if (O.b) for (const bb of O.b) if (!bb.done) goal(bb.p.x, bb.p.z, '#ff5a3a'); }
  const ch = G.story && G.story.active && G.story.chip; if (ch && ch.p) goal(ch.p.x, ch.p.z, G.story.ch ? G.story.ch.accent : '#7fe9ff');
  for (const e of G.enemies.list) { if (e.dead || (e.phased && !e.marked) || e.cloaked) continue; const [px, py] = P(e.group.position.x, e.group.position.z), r = e.type === 'boss' ? 9 : e.mini ? 7 : 4.5; c.fillStyle = e.mini ? '#ffd23a' : RC[e.type] || '#f55'; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); if (e.elite && ELITES[e.elite]) { c.strokeStyle = eliteCss(e.elite); c.lineWidth = 2.2; c.beginPath(); c.arc(px, py, r + 3.2, 0, 7); c.stroke(); } if (e.type === 'boss' || e.mini) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); } if (e.golden) { c.strokeStyle = '#ffd23a'; c.lineWidth = 2.6; c.beginPath(); c.arc(px, py, r + 4 + 3 * Math.sin(t * 6), 0, 7); c.stroke(); } }
  const hd = G.head; G.camera.getWorldDirection(G._v1); const a = Math.atan2(G._v1.x, -G._v1.z), [hx, hy] = P(hd.x, hd.z);
  c.save(); c.translate(hx, hy); c.rotate(a); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 8); c.lineTo(0, 4); c.lineTo(-8, 8); c.closePath(); c.fill(); c.restore();
  c.restore(); c.strokeStyle = 'rgba(120,210,255,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, rad, 0, 7); c.stroke();
}

export const barFrac = (v, max) => clamp(v / max, 0, 1);
