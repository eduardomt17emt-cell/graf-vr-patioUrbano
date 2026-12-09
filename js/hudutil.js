// hudutil.js — funciones de dibujo 2D compartidas por el HUD de PC y los paneles de VR (radar, rectángulos, texto).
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
const RC = { medusa: '#8dff3a', mine: '#ff9a3a', brute: '#ff7a1a', turret: '#ff4fa0', boss: '#b58cff', leaper: '#d46bff', guardian: '#4fb6ff', sniper: '#ff3a3a', medic: '#6dffb0', artillery: '#ffc13a', swarm: '#ff5a7a', phantom: '#8cf4ff', thief: '#ffe14a' };
export function drawRadar(c, cx, cy, rad, G, t) {
  const RANGE = 56, s = rad / RANGE;
  c.save(); c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.clip();
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(20,60,110,.55)'); g.addColorStop(1, 'rgba(6,16,36,.75)'); c.fillStyle = g; c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  c.strokeStyle = 'rgba(120,200,255,.28)'; c.lineWidth = 1; for (const k of [0.33, 0.66]) { c.beginPath(); c.arc(cx, cy, rad * k, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(cx - rad, cy); c.lineTo(cx + rad, cy); c.moveTo(cx, cy - rad); c.lineTo(cx, cy + rad); c.stroke();
  // dirección de la mirada
  const hd = G.head; G.camera.getWorldDirection(G._v1); let fx = G._v1.x, fz = G._v1.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; const rx = -fz, rz = fx;
  const P = (x, z) => { const dx = x - hd.x, dz = z - hd.z; return [cx + (dx * rx + dz * rz) * s, cy - (dx * fx + dz * fz) * s]; };
  // límite de la arena (círculo de radio ARENA_R centrado en el origen)
  c.strokeStyle = 'rgba(80,190,255,.65)'; c.lineWidth = 2; c.beginPath();
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, [px, py] = P(Math.cos(a) * CFG.ARENA_R, Math.sin(a) * CFG.ARENA_R); i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
  // premios
  if (G.pickups) for (const it of G.pickups.items) { if (it.kind === 'scrap') continue; const [px, py] = P(it.x, it.z); c.fillStyle = it.kind === 'health' ? '#5dffa0' : it.kind === 'shield' ? '#7aa2ff' : it.kind === 'coolant' ? '#7fe9ff' : '#cf8dff'; c.fillRect(px - 2, py - 2, 4, 4); }
  // enemigos
  for (const e of G.enemies.list) {
    if (e.dead || (e.phased && !e.marked)) continue; const [px, py] = P(e.group.position.x, e.group.position.z), r = e.type === 'boss' ? 6 : e.mini ? 5.2 : (e.type === 'brute' || e.type === 'guardian' || e.type === 'artillery') ? 4.5 : 3.2;   // el FANTASMA en fase no sale en el radar
    c.fillStyle = e.mini ? '#ffd23a' : RC[e.type] || '#f55'; c.beginPath(); if (e.type === 'turret' || e.type === 'artillery') c.rect(px - r, py - r, r * 2, r * 2); else if (e.type === 'sniper' || e.type === 'leaper') { c.moveTo(px, py - r - 1); c.lineTo(px + r + 1, py + r); c.lineTo(px - r - 1, py + r); c.closePath(); } else if (e.type === 'medic') { c.rect(px - 1.6, py - r, 3.2, r * 2); c.rect(px - r, py - 1.6, r * 2, 3.2); } else c.arc(px, py, r, 0, 7); c.fill();
    if (e.marked) { const k = (t * 1.8) % 1; c.strokeStyle = 'rgba(255,225,90,' + (1 - k).toFixed(2) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(px, py, r + 3 + k * 9, 0, 7); c.stroke(); }
  }
  // jugador (triángulo)
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(cx, cy - 7); c.lineTo(cx + 5, cy + 5); c.lineTo(cx - 5, cy + 5); c.closePath(); c.fill();
  // barrido
  const a = (t * 1.6) % (Math.PI * 2); c.strokeStyle = 'rgba(120,230,255,.22)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); c.stroke();
  c.restore(); c.strokeStyle = 'rgba(120,210,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
}

export const barFrac = (v, max) => clamp(v / max, 0, 1);
