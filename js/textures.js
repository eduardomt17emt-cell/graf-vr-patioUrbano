// textures.js — texturas procedurales (se dibujan en <canvas> al cargar: cero descargas extra)
import * as THREE from 'three';
import { seeded, TAU } from './util.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

function tex(canvas, { srgb = true, repeat = null, wrap = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Ruido de valor bilineal (para vetas, manchas, concreto)
function makeNoise(seed) {
  const r = seeded(seed), N = 256, g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[((y & (N - 1)) * N) + (x & (N - 1))];
  const sm = (t) => t * t * (3 - 2 * t);
  const v = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), tx = sm(x - xi), ty = sm(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
  return (x, y, oct = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += v(x * f, y * f) * a; f *= 2; a *= 0.5; } return s; };
}

/* ───────────────────────── PISO: pintura de la cancha + manchas + grietas (decal) ───────────────────────── */
// El plano del decal mide `size` metros; +Z del mundo = abajo del canvas.
export function makeFloorDecal(size = 46, px = 2048, AR = 21, extra = {}) {
  const { gates = [], cars = [], containers = [] } = extra;
  const [c, x] = mk(px, px), S = px / size, r = seeded(77), K = (AR / 21) ** 2;
  const X = (m) => px / 2 + m * S, Z = (m) => px / 2 + m * S;
  x.lineCap = 'round'; x.lineJoin = 'round';
  const rotated = (cx, cz, ry, fn) => { x.save(); x.translate(X(cx), Z(cz)); x.rotate(-ry); fn(); x.restore(); };   // ry = giro en Y del mundo

  // — manchas de aceite / parches / llantas (bajo la pintura)
  for (let i = 0; i < Math.round(90 * K); i++) {
    const cx = r.range(-AR, AR), cz = r.range(-AR, AR), rad = r.range(0.25, 1.6);
    const g = x.createRadialGradient(X(cx), Z(cz), 0, X(cx), Z(cz), rad * S);
    const a = r.range(0.10, 0.34);
    g.addColorStop(0, `rgba(6,8,12,${a})`); g.addColorStop(0.6, `rgba(6,8,12,${a * 0.55})`); g.addColorStop(1, 'rgba(6,8,12,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(X(cx), Z(cz), rad * S, rad * S * r.range(0.5, 1), r.range(0, 3), 0, TAU); x.fill();
  }
  for (let i = 0; i < Math.round(7 * K); i++) {         // parches de asfalto nuevo
    const cx = r.range(-AR + 4, AR - 4), cz = r.range(-AR + 4, AR - 4), w = r.range(1.2, 3.4), h = r.range(0.9, 2.6);
    x.fillStyle = `rgba(10,12,16,${r.range(0.18, 0.3)})`;
    x.save(); x.translate(X(cx), Z(cz)); x.rotate(r.range(-0.2, 0.2)); x.fillRect(-w * S / 2, -h * S / 2, w * S, h * S); x.restore();
  }
  x.strokeStyle = 'rgba(5,6,9,0.22)'; x.lineWidth = 0.34 * S;         // huellas de llantas
  for (let i = 0; i < Math.round(7 * K); i++) {
    x.beginPath(); const sx = r.range(-AR + 3, AR - 3), sz = r.range(-AR + 3, AR - 3), ang = r.range(0, TAU), cur = r.range(-0.03, 0.03);
    let px2 = sx, pz = sz, a = ang; x.moveTo(X(px2), Z(pz));
    for (let k = 0; k < 40; k++) { a += cur; px2 += Math.cos(a) * 0.7; pz += Math.sin(a) * 0.7; x.lineTo(X(px2), Z(pz)); }
    x.stroke();
  }

  // — anillo de plaza (línea blanca discontinua) y marcas radiales
  x.strokeStyle = 'rgba(235,240,255,0.34)'; x.lineWidth = 0.12 * S; x.setLineDash([1.6 * S, 1.1 * S]);
  x.beginPath(); x.arc(X(0), Z(0), AR * 0.72, 0, TAU); x.stroke(); x.setLineDash([]);

  // — cancha de básquet
  const HW = 7.5, HL = 13, hz = 11.8;                                       // medio ancho / medio largo / aro
  x.fillStyle = 'rgba(18,86,128,0.52)'; x.fillRect(X(-HW), Z(-HL), 2 * HW * S, 2 * HL * S);   // fondo azul
  x.fillStyle = 'rgba(214,92,32,0.55)';                                      // zonas pintadas (naranja)
  for (const s of [-1, 1]) x.fillRect(X(-2.45), s < 0 ? Z(-HL) : Z(HL - 5.8), 4.9 * S, 5.8 * S);
  x.strokeStyle = 'rgba(235,240,255,0.88)'; x.lineWidth = 0.1 * S;
  x.strokeRect(X(-HW), Z(-HL), 2 * HW * S, 2 * HL * S);                       // perímetro
  x.beginPath(); x.moveTo(X(-HW), Z(0)); x.lineTo(X(HW), Z(0)); x.stroke();      // media cancha
  x.beginPath(); x.arc(X(0), Z(0), 1.8 * S, 0, TAU); x.stroke();                  // círculo central
  for (const s of [-1, 1]) {
    x.strokeRect(X(-2.45), s < 0 ? Z(-HL) : Z(HL - 5.8), 4.9 * S, 5.8 * S);      // área
    const zk = s * (HL - 5.8);
    x.beginPath(); x.arc(X(0), Z(zk), 1.8 * S, 0, TAU); x.stroke();               // tiro libre
    const th = Math.asin(6.6 / 6.75), zb = s * hz;                                 // línea de 3 puntos
    const zs = zb - s * 6.75 * Math.cos(th);
    x.beginPath(); x.moveTo(X(-6.6), Z(s * HL)); x.lineTo(X(-6.6), Z(zs)); x.stroke();
    x.beginPath(); x.moveTo(X(6.6), Z(s * HL)); x.lineTo(X(6.6), Z(zs)); x.stroke();
    x.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = -th + (2 * th * i) / 40, ax = 6.75 * Math.sin(t), az = zb - s * 6.75 * Math.cos(t);
      i ? x.lineTo(X(ax), Z(az)) : x.moveTo(X(ax), Z(az));
    }
    x.stroke();
    x.beginPath(); x.arc(X(0), Z(zb), 1.25 * S, 0, TAU); x.stroke();               // zona restringida
  }

  // — letrero pintado en la cancha (lo ve el jugador al inicio)
  x.save(); x.translate(X(0), Z(4.2)); x.fillStyle = 'rgba(240,244,255,0.62)'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `900 ${1.15 * S}px "Arial Black", Impact, "Segoe UI", sans-serif`; x.fillText('PATIO URBANO', 0, 0);
  x.font = `700 ${0.34 * S}px "Segoe UI", Arial, sans-serif`; x.fillStyle = 'rgba(255,200,120,0.7)';
  x.fillText('I S C   ·   G R A F I C A C I Ó N   ·   I T P', 0, 0.95 * S); x.restore();

  // — franjas de peligro (amarillo/negro) alrededor del pedestal central
  x.save(); x.beginPath(); x.arc(X(0), Z(0), 2.45 * S, 0, TAU); x.arc(X(0), Z(0), 1.85 * S, 0, TAU, true); x.clip();
  for (let i = -40; i < 80; i++) { x.fillStyle = i % 2 ? 'rgba(232,184,30,0.78)' : 'rgba(14,14,16,0.78)'; x.save(); x.translate(X(-6) + i * 0.38 * S, Z(-6)); x.rotate(-0.7); x.fillRect(0, 0, 0.38 * S, 14 * S); x.restore(); }
  x.restore();

  // — flechas y marcas de calle fuera de la cancha
  x.fillStyle = 'rgba(235,235,240,0.55)';
  for (const [ax, az, rot] of [[-11.5, 3, 0], [11.5, -3, Math.PI], [-11.5, -9, 0], [11.5, 9, Math.PI]]) {
    x.save(); x.translate(X(ax), Z(az)); x.rotate(rot);
    x.beginPath(); x.moveTo(0, -1.2 * S); x.lineTo(0.55 * S, -0.3 * S); x.lineTo(0.2 * S, -0.3 * S); x.lineTo(0.2 * S, 1.1 * S); x.lineTo(-0.2 * S, 1.1 * S); x.lineTo(-0.2 * S, -0.3 * S); x.lineTo(-0.55 * S, -0.3 * S); x.closePath(); x.fill(); x.restore();
  }

  // — paso peatonal frente al punto de inicio
  x.fillStyle = 'rgba(240,242,250,0.55)';
  for (let i = -5; i <= 5; i++) x.fillRect(X(i * 0.95 - 0.35), Z(16.4), 0.7 * S, 3.2 * S);

  // — carriles de las puertas: chevrones hacia el centro + franjas de peligro en el umbral
  for (const g of gates) {
    const A = g.a * Math.PI / 180, ux = Math.sin(A), uz = -Math.cos(A);              // dirección radial hacia afuera
    for (let k = 0; k < 4; k++) {
      const rr = AR - 3.2 - k * 2.6; x.save(); x.translate(X(ux * rr), Z(uz * rr)); x.rotate(A + Math.PI);
      x.strokeStyle = `rgba(255,205,60,${0.62 - k * 0.12})`; x.lineWidth = 0.34 * S; x.beginPath(); x.moveTo(-1.3 * S, 0.7 * S); x.lineTo(0, -0.5 * S); x.lineTo(1.3 * S, 0.7 * S); x.stroke(); x.restore();
    }
    x.save(); x.translate(X(ux * (AR - 1.1)), Z(uz * (AR - 1.1))); x.rotate(A + Math.PI); x.beginPath(); x.rect(-2.6 * S, -0.8 * S, 5.2 * S, 1.6 * S); x.clip();
    for (let i = -14; i < 14; i++) { x.fillStyle = i % 2 ? 'rgba(232,184,30,0.8)' : 'rgba(14,14,16,0.8)'; x.save(); x.translate(i * 0.45 * S, -1.2 * S); x.rotate(-0.8); x.fillRect(0, 0, 0.45 * S, 3.4 * S); x.restore(); }
    x.restore();
  }

  // — patio de contenedores: huella amarilla bajo cada uno / estacionamiento: casillas blancas
  x.strokeStyle = 'rgba(232,184,30,0.55)'; x.lineWidth = 0.1 * S;
  for (const ct of containers) if (!ct.y) rotated(ct.x, ct.z, ct.rot, () => x.strokeRect(-1.55 * S, -3.35 * S, 3.1 * S, 6.7 * S));
  x.strokeStyle = 'rgba(240,242,250,0.62)'; x.lineWidth = 0.1 * S;
  for (const cr of cars) rotated(cr.x, cr.z, cr.rot, () => { x.beginPath(); x.moveTo(-1.3 * S, -2.6 * S); x.lineTo(-1.3 * S, 2.6 * S); x.moveTo(1.3 * S, -2.6 * S); x.lineTo(1.3 * S, 2.6 * S); x.stroke(); });
  x.strokeStyle = 'rgba(232,184,30,0.7)'; x.lineWidth = 0.14 * S;                  // doble línea amarilla del borde
  for (const rr of [AR - 0.8, AR - 0.5]) { x.beginPath(); x.arc(X(0), Z(0), rr * S, 0, TAU); x.stroke(); }

  // — desgaste de la pintura (borra miles de motas) + grietas oscuras
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < Math.round(9000 * K); i++) {
    const cx = r.range(-AR - 2, AR + 2), cz = r.range(-AR - 2, AR + 2), rad = r.range(0.02, 0.1) * (r() < 0.06 ? 5 : 1);
    x.fillStyle = `rgba(0,0,0,${r.range(0.25, 0.9)})`; x.beginPath(); x.ellipse(X(cx), Z(cz), rad * S, rad * S * r.range(0.4, 1), r.range(0, 3), 0, TAU); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  x.strokeStyle = 'rgba(4,5,8,0.55)';
  for (let i = 0; i < Math.round(46 * K); i++) {
    x.lineWidth = r.range(0.012, 0.035) * S; x.beginPath();
    let cx = r.range(-AR, AR), cz = r.range(-AR, AR), a = r.range(0, TAU); x.moveTo(X(cx), Z(cz));
    const len = r.int(8, 26);
    for (let k = 0; k < len; k++) { a += r.range(-0.7, 0.7); cx += Math.cos(a) * 0.22; cz += Math.sin(a) * 0.22; x.lineTo(X(cx), Z(cz)); }
    x.stroke();
  }
  return tex(c, { wrap: false, aniso: 16 });
}

/* ───────────────────────── Charcos (máscara) ───────────────────────── */
export function makePuddleMask(size = 46, px = 1024, AR = 21, startZ = 8) {
  const [c, x] = mk(px, px), S = px / size, r = seeded(4242), K = (AR / 21) ** 2;
  x.fillStyle = '#000'; x.fillRect(0, 0, px, px);
  const blobs = [], lim = AR - 3;
  for (let i = 0; i < Math.round(26 * K); i++) {
    let cx = r.range(-lim, lim), cz = r.range(-lim, lim);
    if (Math.hypot(cx, cz) > lim) { cx *= 0.8; cz *= 0.8; }
    if (Math.abs(cx) < 2.6 && Math.abs(cz) < 2.6) { cx += 5; }
    if (Math.hypot(cx, cz - startZ) < 5.4) { cz -= 9; cx = cx * 1.4 + 2; }      // sin charcos pegados al punto de aparición del jugador
    blobs.push([cx, cz, r.range(0.5, 1.9)]);
  }
  for (const [cx, cz, rad] of blobs) {
    const parts = r.int(4, 8);
    for (let k = 0; k < parts; k++) {
      const ox = cx + r.range(-0.7, 0.7) * rad, oz = cz + r.range(-0.7, 0.7) * rad, rr = rad * r.range(0.4, 0.8);
      const g = x.createRadialGradient(X(ox), Z(oz), 0, X(ox), Z(oz), rr * S);
      g.addColorStop(0, '#fff'); g.addColorStop(0.72, '#f4f4f4'); g.addColorStop(1, '#000');
      x.fillStyle = g; x.globalCompositeOperation = 'lighten'; x.beginPath(); x.ellipse(X(ox), Z(oz), rr * S, rr * S * r.range(0.55, 1), r.range(0, 3), 0, TAU); x.fill();
    }
  }
  function X(m) { return px / 2 + m * S; } function Z(m) { return px / 2 + m * S; }
  return tex(c, { srgb: false, wrap: false, aniso: 4 });
}

/* ───────────────────────── Fachadas de edificios (color + ventanas encendidas) ───────────────────────── */
export function makeFacade() {
  const W = 512, H = 512, [c, x] = mk(W, H), [e, y] = mk(W, H), r = seeded(9001), n = makeNoise(31);
  // muro base (ladrillo/concreto azulado) con veteado
  const img = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = n(i / 28, j / 28, 4), brick = ((Math.floor(j / 8) % 2 ? i + 8 : i) % 16 < 1 || j % 8 < 1) ? 0.78 : 1;
    const k = (j * W + i) * 4, base = 54 + v * 36, tone = base * brick;
    img.data[k] = tone * 0.96; img.data[k + 1] = tone * 0.93; img.data[k + 2] = tone * 1.05; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  y.fillStyle = '#000'; y.fillRect(0, 0, W, H);
  const cols = 4, rows = 4, cw = W / cols, ch = H / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const wx = i * cw + cw * 0.2, wy = j * ch + ch * 0.18, ww = cw * 0.6, wh = ch * 0.56;
    const lit = r() < 0.46, kind = r();
    const warm = kind < 0.62 ? `hsl(${r.range(32, 48)},95%,${r.range(58, 74)}%)` : kind < 0.88 ? `hsl(${r.range(190, 210)},70%,${r.range(66, 80)}%)` : `hsl(${r.range(280, 320)},70%,${r.range(55, 68)}%)`;
    x.fillStyle = '#0a0d14'; x.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);                        // marco
    const g = x.createLinearGradient(0, wy, 0, wy + wh);
    if (lit) { g.addColorStop(0, warm); g.addColorStop(1, `hsl(${r.range(26, 44)},80%,42%)`); }
    else { g.addColorStop(0, '#1d3a63'); g.addColorStop(0.5, '#0d1b33'); g.addColorStop(1, '#070d1a'); }
    x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(8,10,16,0.9)'; x.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); x.fillRect(wx, wy + wh * 0.5 - 1.5, ww, 3);   // travesaños
    if (lit) {
      const gy = y.createLinearGradient(0, wy, 0, wy + wh); gy.addColorStop(0, warm); gy.addColorStop(1, 'rgba(255,150,60,0.7)');
      y.fillStyle = gy; y.fillRect(wx, wy, ww, wh);
      y.fillStyle = '#000'; y.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); y.fillRect(wx, wy + wh * 0.5 - 1.5, ww, 3);
      if (r() < 0.5) { y.fillStyle = 'rgba(0,0,0,0.55)'; y.fillRect(wx, wy, ww * r.range(0.2, 0.55), wh); }   // cortina
    }
    x.fillStyle = 'rgba(160,170,190,0.16)'; x.fillRect(wx - 4, wy + wh + 3, ww + 8, 5);          // repisa
  }
  return { map: tex(c, { aniso: 8 }), emissive: tex(e, { aniso: 8 }) };
}

/* ───────────────────────── Malla ciclónica (alpha) ───────────────────────── */
export function makeFence() {
  const [c, x] = mk(128, 128);
  x.clearRect(0, 0, 128, 128); x.strokeStyle = '#b9c3d1'; x.lineWidth = 2.4; x.lineCap = 'round';
  const s = 16;
  for (let k = -128; k <= 256; k += s) {
    x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 128, 128); x.stroke();
    x.beginPath(); x.moveTo(k, 128); x.lineTo(k + 128, 0); x.stroke();
  }
  return tex(c, { aniso: 8 });
}

/* ───────────────────────── Concreto (muros, bases) ───────────────────────── */
export function makeConcrete(seed = 5, tint = [0.62, 0.64, 0.7]) {
  const W = 512, [c, x] = mk(W, W), n = makeNoise(seed), img = x.createImageData(W, W), r = seeded(seed);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const v = 0.55 * n(i / 40, j / 40, 5) + 0.45 * n(i / 6, j / 6, 2), k = (j * W + i) * 4, t = 90 + v * 110;
    img.data[k] = t * tint[0]; img.data[k + 1] = t * tint[1]; img.data[k + 2] = t * tint[2]; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, i * W / 6); x.lineTo(W, i * W / 6); x.stroke(); }
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(20,24,30,${r.range(0.05, 0.2)})`; x.fillRect(r.range(0, W), r.range(0, W), r.range(1, 3), r.range(18, 90)); }   // chorreaduras
  return tex(c, { aniso: 8 });
}

/* ───────────────────────── Grafiti / mural ───────────────────────── */
export function makeMural(words, hue = 190, w = 1024, h = 512) {
  const [c, x] = mk(w, h), r = seeded(words.length * 131 + hue);
  x.fillStyle = '#10141c'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const hh = (hue + r.range(-60, 60) + 360) % 360;
    x.fillStyle = `hsla(${hh},85%,${r.range(35, 60)}%,${r.range(0.10, 0.34)})`;
    x.beginPath(); x.ellipse(r.range(0, w), r.range(0, h), r.range(20, 140), r.range(10, 80), r.range(0, 3), 0, TAU); x.fill();
  }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const fs = Math.min(h * 0.46, w / (words[0].length * 0.62));
  x.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
  x.lineJoin = 'round'; x.lineWidth = fs * 0.12; x.strokeStyle = '#05070b';
  x.strokeText(words[0], w / 2, h * 0.42); x.shadowColor = `hsl(${hue},100%,60%)`; x.shadowBlur = 36;
  const g = x.createLinearGradient(0, h * 0.2, 0, h * 0.65); g.addColorStop(0, `hsl(${hue},100%,78%)`); g.addColorStop(1, `hsl(${(hue + 50) % 360},100%,58%)`);
  x.fillStyle = g; x.fillText(words[0], w / 2, h * 0.42); x.shadowBlur = 0;
  if (words[1]) { x.font = `700 ${h * 0.11}px "Segoe UI", Arial, sans-serif`; x.fillStyle = 'rgba(235,240,255,0.88)'; x.fillText(words[1], w / 2, h * 0.84); }
  for (let i = 0; i < 38; i++) { x.fillStyle = `hsla(${hue},90%,70%,0.5)`; const px = r.range(0, w); x.fillRect(px, h * 0.52, 3, r.range(10, 70)); }   // chorreo de pintura
  return tex(c, { wrap: false, aniso: 8 });
}

/* ───────────────────────── Props: caja, barril, pelota, cono ───────────────────────── */
export function makeCrate() {
  const W = 256, [c, x] = mk(W, W), r = seeded(21), n = makeNoise(21), img = x.createImageData(W, W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const plank = Math.floor(j / 51.2), grain = n(i / 90, j / 4, 3), k = (j * W + i) * 4, edge = (j % 51 < 2) ? 0.55 : 1;
    const t = (96 + grain * 80 + plank * 6) * edge;
    img.data[k] = t * 1.0; img.data[k + 1] = t * 0.68; img.data[k + 2] = t * 0.42; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.fillStyle = '#2c3138'; x.fillRect(0, 0, W, 14); x.fillRect(0, W - 14, W, 14); x.fillRect(0, 0, 14, W); x.fillRect(W - 14, 0, 14, W);   // marco metálico
  x.strokeStyle = '#2c3138'; x.lineWidth = 12; x.beginPath(); x.moveTo(8, 8); x.lineTo(W - 8, W - 8); x.moveTo(W - 8, 8); x.lineTo(8, W - 8); x.stroke();
  x.fillStyle = '#9aa3b2'; for (const [px, py] of [[7, 7], [W - 7, 7], [7, W - 7], [W - 7, W - 7]]) { x.beginPath(); x.arc(px, py, 4, 0, TAU); x.fill(); }
  x.fillStyle = 'rgba(232,184,30,0.9)'; x.font = '900 34px "Arial Black", sans-serif'; x.textAlign = 'center'; x.fillText('ITP', W / 2, 52);
  return tex(c, { aniso: 8 });
}

export function makeBarrel() {
  const W = 256, H = 256, [c, x] = mk(W, H), r = seeded(33);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#c4261f'); g.addColorStop(1, '#8e1712');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(0,0,0,0.35)'; for (const yy of [0.12, 0.30, 0.70, 0.88]) x.fillRect(0, H * yy - 3, W, 6);     // aros
  x.fillStyle = 'rgba(255,255,255,0.14)'; for (const yy of [0.12, 0.30, 0.70, 0.88]) x.fillRect(0, H * yy - 3, W, 2);
  // banda de peligro
  x.save(); x.beginPath(); x.rect(0, H * 0.38, W, H * 0.24); x.clip();
  for (let i = -8; i < 24; i++) { x.fillStyle = i % 2 ? '#e8b81e' : '#15161a'; x.save(); x.translate(i * 22, H * 0.32); x.rotate(0.6); x.fillRect(0, 0, 22, 120); x.restore(); }
  x.restore();
  for (const px of [W * 0.25, W * 0.75]) {                        // símbolo de inflamable
    x.fillStyle = '#f3f0e6'; x.beginPath(); x.moveTo(px, H * 0.64); x.lineTo(px - 24, H * 0.64 + 40); x.lineTo(px + 24, H * 0.64 + 40); x.closePath(); x.fill();
    x.fillStyle = '#b3201b'; x.beginPath(); x.moveTo(px, H * 0.64 + 12); x.quadraticCurveTo(px + 11, H * 0.64 + 24, px + 3, H * 0.64 + 36); x.quadraticCurveTo(px - 12, H * 0.64 + 30, px, H * 0.64 + 12); x.fill();
  }
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '70,30,10' : '20,10,8'},${r.range(0.1, 0.35)})`; x.fillRect(r.range(0, W), r.range(0, H), r.range(1, 4), r.range(6, 50)); }   // óxido
  return tex(c, { aniso: 8 });
}

export function makeBall() {
  const W = 512, H = 256, [c, x] = mk(W, H), r = seeded(55);
  x.fillStyle = '#d2691e'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,160,80' : '70,30,5'},${r.range(0.05, 0.16)})`; x.fillRect(r.range(0, W), r.range(0, H), 2, 2); }   // piel
  x.strokeStyle = '#1a0d05'; x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();                             // ecuador
  for (const u of [0, 0.5]) { x.beginPath(); x.moveTo(W * u, 0); x.lineTo(W * u, H); x.stroke(); }
  for (const u of [0.25, 0.75]) {                                                                // costuras curvas
    x.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40, px = W * u + Math.sin(t * Math.PI) * W * 0.035 * (u < 0.5 ? 1 : -1); i ? x.lineTo(px, H * t) : x.moveTo(px, H * t); }
    x.stroke();
  }
  return tex(c, { aniso: 8 });
}

export function makeStripe(c1 = '#ff6a1a', c2 = '#f4f4f4') {
  const [c, x] = mk(64, 128); x.fillStyle = c1; x.fillRect(0, 0, 64, 128);
  x.fillStyle = c2; x.fillRect(0, 44, 64, 18); x.fillRect(0, 74, 64, 12);
  return tex(c, { aniso: 4 });
}

/* ───────────────────────── Efectos: brillo, haz de luz, luna ───────────────────────── */
export function makeGlow(size = 128, inner = 0.0) {
  const [c, x] = mk(size, size), g = x.createRadialGradient(size / 2, size / 2, size * inner, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return tex(c, { wrap: false, mip: true });
}

export function makeBeam() {   // degradado vertical para conos de luz (arriba intenso, abajo se desvanece)
  const [c, x] = mk(8, 128), g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 8, 128);
  return tex(c, { wrap: false, mip: false });
}

export function makeRing() {   // anillo luminoso (portales / explosiones / reticulas)
  const [c, x] = mk(256, 256), g = x.createRadialGradient(128, 128, 70, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.9)'); g.addColorStop(0.7, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return tex(c, { wrap: false });
}

export function makeMoon(px = 512) {
  const [c, x] = mk(px, px), r = seeded(808), n = makeNoise(808), img = x.createImageData(px, px);
  const half = px / 2;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const dx = (i - half) / half, dy = (j - half) / half, d = Math.hypot(dx, dy), k = (j * px + i) * 4;
    if (d > 1) { img.data[k + 3] = 0; continue; }
    const maria = n(i / 150 + 5, j / 150 + 2, 3), mare = Math.max(0, maria - 0.5) * 2.2;       // mares oscuros suaves
    const base = 232 + (n(i / 22, j / 22, 4) - 0.5) * 26 - mare * 70;
    const limb = 0.80 + 0.20 * Math.sqrt(1 - d * d);
    const t = Math.max(90, base * limb);
    img.data[k] = t * 0.96; img.data[k + 1] = t * 0.98; img.data[k + 2] = t * 1.02; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < 46; i++) {                         // cráteres suaves
    const a = r.range(0, TAU), d = Math.sqrt(r()) * 0.88, cx = half + Math.cos(a) * d * half, cy = half + Math.sin(a) * d * half, rad = r.range(3, 20) * (r() < 0.08 ? 1.8 : 1);
    const g = x.createRadialGradient(cx - rad * 0.2, cy - rad * 0.2, rad * 0.1, cx, cy, rad);
    g.addColorStop(0, 'rgba(70,74,84,0.20)'); g.addColorStop(0.82, 'rgba(60,64,74,0.10)'); g.addColorStop(0.93, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill();
  }
  return tex(c, { wrap: false, aniso: 4 });
}

/* ───────────────────────── Paleta compartida de enemigos / armas (color + emisivo) ───────────────────────── */
export const PALETTE = {
  metalDark: ['#252a33'], metalMid: ['#3d4552'], metalLight: ['#7c8696'], orange: ['#d2561b'], red: ['#a8222a'],
  yellow: ['#e6b81f'], eyeRed: ['#ff2a2a', '#ff2a2a'], eyeCyan: ['#30e6ff', '#30e6ff'], eyeAmber: ['#ffb423', '#ffb423'],
  white: ['#dfe3ea'], black: ['#0c0d12'], teal: ['#1f808a'], purple: ['#5b2ea6', '#7a3dff'], green: ['#2f9a44'],
  rubber: ['#17181c'], glass: ['#16345f', '#0d2a55'], wood: ['#4a3426'], leaf1: ['#1b4a3b'], leaf2: ['#2b6e4c'], leaf3: ['#3a8a52'], concrete: ['#8a9099'], lamp: ['#ffe6b8', '#ffb25a'], neon: ['#7fe9ff', '#38d4ff'], hot: ['#ff7a1a', '#ff6a10'], lime: ['#9dff3a', '#6dd01a'], pink: ['#ff3fb4', '#ff2aa0'], blue: ['#2e6cff', '#2a5cff'],
  // jefes y enemigos nuevos (4.2)
  gold: ['#b8862a'], flame: ['#ffc04a', '#ff9d1c'], magenta: ['#c21ccb', '#ff2bf2'], ice: ['#c8f7ff', '#8ef0ff'], crimson: ['#5a1220'], abyss: ['#1d1630'], bone: ['#cfc6b0'], toxic: ['#46ff86', '#2cff70'], chrome: ['#9aa6b8'],
  // 5.3: enemigos nuevos (topo, tejedora, pulsar) y detalles de armas
  dirt: ['#5c4630'], rust: ['#8a4320'], violet: ['#6a32e0', '#a066ff'], web: ['#dfe9f2', '#3e4c5c'], steel: ['#56616f'], amber: ['#ff9a1a', '#ffb43a'],
  // 5.3: personajes de la historia (piel, cabello, mezclilla, caqui)
  skin: ['#c98d63'], skinDark: ['#8b5a3c'], hair: ['#1d1512'], gray: ['#9a9a9a'], denim: ['#2c4877'], khaki: ['#7b6a48'],
};
const PAL_NAMES = Object.keys(PALETTE);
export function makePalette() {
  const cell = 8, N = 8, [c, x] = mk(cell * N, cell * N), [e, y] = mk(cell * N, cell * N);
  x.fillStyle = '#888'; x.fillRect(0, 0, c.width, c.height); y.fillStyle = '#000'; y.fillRect(0, 0, e.width, e.height);
  PAL_NAMES.forEach((nm, i) => {
    const cx = (i % N) * cell, cy = Math.floor(i / N) * cell, [col, em] = PALETTE[nm];
    x.fillStyle = col; x.fillRect(cx, cy, cell, cell);
    if (em) { y.fillStyle = em; y.fillRect(cx, cy, cell, cell); }
  });
  const mkT = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  return { map: mkT(c, true), emissive: mkT(e, true) };
}
// UV (centro de la celda) de un color de la paleta
export function palUV(name) {
  const i = PAL_NAMES.indexOf(name); if (i < 0) throw new Error('paleta: ' + name);
  return [((i % 8) + 0.5) / 8, 1 - (Math.floor(i / 8) + 0.5) / 8];
}
// Pinta toda una geometría con un color de la paleta (fija sus UV a la celda)
export function paint(geo, name) {
  const [u, v] = palUV(name), n = geo.attributes.position.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = v; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/* ───────────────────────── Contenedor (escala de grises acanalada; el color va en el material) ───────────────────────── */
const _memo = {};
// las texturas que se piden más de una vez se generan una sola vez: las siguientes son copias que comparten la imagen
function once(key, make) { const t = _memo[key]; if (!t) return (_memo[key] = make()); const c = t.clone(); c.needsUpdate = true; return c; }
export function makeContainer() { return once('container', makeContainer0); }
function makeContainer0() {
  const W = 512, [c, x] = mk(W, W), r = seeded(61), n = makeNoise(61), img = x.createImageData(W, W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const rib = Math.sin((i / W) * Math.PI * 2 * 24) * 0.5 + 0.5, k = (j * W + i) * 4;
    const t = 150 + rib * 70 + (n(i / 60, j / 60, 4) - 0.5) * 60 + (n(i / 5, j / 3, 2) - 0.5) * 20;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.max(40, Math.min(255, t)); img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.fillStyle = 'rgba(25,25,30,0.9)'; x.fillRect(0, 0, W, 16); x.fillRect(0, W - 16, W, 16);               // largueros
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(${r() < 0.6 ? '90,45,20' : '10,10,14'},${r.range(0.08, 0.3)})`; x.fillRect(r.range(0, W), r.range(16, W), r.range(1, 5), r.range(10, 120)); }   // óxido
  return tex(c, { aniso: 8 });
}

/* ───────────────────────── Pasto verde oscuro ───────────────────────── */
export function makeGrass() {
  const W = 512, [c, x] = mk(W, W), r = seeded(88);
  x.fillStyle = '#16301d'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 9000; i++) {
    const hh = r.range(95, 135), l = r.range(14, 34); x.strokeStyle = `hsla(${hh},55%,${l}%,${r.range(0.4, 0.9)})`; x.lineWidth = r.range(1, 2.6);
    const px = r.range(0, W), py = r.range(0, W); x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(-5, 5), py - r.range(5, 16)); x.stroke();
  }
  for (let i = 0; i < 250; i++) { x.fillStyle = `hsla(${r.range(40, 60)},60%,${r.range(30, 50)}%,0.35)`; x.fillRect(r.range(0, W), r.range(0, W), 3, 3); }   // pasto seco
  return tex(c, { aniso: 8 });
}

/* ───────────────────────── Objetos interactivos: caja de munición, botiquín y batería de escudo ───────────────────────── */
export function makeAmmoBox() {
  const W = 256, [c, x] = mk(W, W);
  x.fillStyle = '#3d4a2a'; x.fillRect(0, 0, W, W); x.fillStyle = '#4b5a33'; x.fillRect(10, 10, W - 20, W - 20);
  x.fillStyle = '#e6b81f'; for (let i = -W; i < W * 2; i += 40) { x.save(); x.beginPath(); x.rect(0, 0, W, 34); x.clip(); x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 20, 0); x.lineTo(i - 14, 34); x.lineTo(i - 34, 34); x.fill(); x.restore(); }
  x.fillStyle = '#1b1f14'; x.fillRect(0, 34, W, 4);
  x.fillStyle = '#ffd84a'; for (let k = 0; k < 3; k++) { const bx = 70 + k * 44; x.fillRect(bx, 86, 22, 62); x.beginPath(); x.moveTo(bx, 86); x.lineTo(bx + 11, 62); x.lineTo(bx + 22, 86); x.fill(); x.fillStyle = '#b8902a'; x.fillRect(bx, 140, 22, 8); x.fillStyle = '#ffd84a'; }
  x.font = '900 34px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#f4f0d8'; x.fillText('MUNICIÓN', W / 2, 200);
  return tex(c, { wrap: false, aniso: 4 });
}
export function makeMedkit() {
  const W = 256, [c, x] = mk(W, W);
  x.fillStyle = '#eef1f4'; x.fillRect(0, 0, W, W); x.fillStyle = '#d6dbe2'; x.fillRect(0, 0, W, 16); x.fillRect(0, W - 16, W, 16);
  x.fillStyle = '#e0262f'; x.fillRect(W / 2 - 22, 52, 44, 120); x.fillRect(W / 2 - 60, 90, 120, 44);
  x.font = '900 30px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#b01a22'; x.fillText('BOTIQUÍN', W / 2, 214);
  return tex(c, { wrap: false, aniso: 4 });
}
export function makeBattery() {
  const W = 256, [c, x] = mk(W, W);
  const g = x.createLinearGradient(0, 0, 0, W); g.addColorStop(0, '#1c3f8a'); g.addColorStop(1, '#0e1f4a'); x.fillStyle = g; x.fillRect(0, 0, W, W);
  x.fillStyle = '#38d4ff'; for (let k = 0; k < 4; k++) x.fillRect(20 + k * 56, 180, 40, 40);
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(140, 30); x.lineTo(92, 112); x.lineTo(126, 112); x.lineTo(110, 168); x.lineTo(166, 84); x.lineTo(132, 84); x.closePath(); x.fill();
  return tex(c, { wrap: true, aniso: 4 });
}

/* ───────────────────────── Pintura de piso: piezas comunes de las arenas nuevas ───────────────────────── */
function floorKit(x, S, px, r, AR, K) {
  const X = (m) => px / 2 + m * S, Z = (m) => px / 2 + m * S;
  return {
    X, Z,
    stains(n, dark = [6, 8, 12]) {                                       // manchas de aceite / humedad
      for (let i = 0; i < Math.round(n * K); i++) {
        const cx = r.range(-AR, AR), cz = r.range(-AR, AR), rad = r.range(0.25, 1.6), a = r.range(0.1, 0.32), g = x.createRadialGradient(X(cx), Z(cz), 0, X(cx), Z(cz), rad * S);
        g.addColorStop(0, `rgba(${dark},${a})`); g.addColorStop(0.6, `rgba(${dark},${a * 0.55})`); g.addColorStop(1, `rgba(${dark},0)`);
        x.fillStyle = g; x.beginPath(); x.ellipse(X(cx), Z(cz), rad * S, rad * S * r.range(0.5, 1), r.range(0, 3), 0, TAU); x.fill();
      }
    },
    gateLanes(gates) {                                                   // chevrones hacia el centro + franjas de peligro en el umbral
      for (const g of gates) {
        const A = g.a * Math.PI / 180, ux = Math.sin(A), uz = -Math.cos(A);
        for (let k = 0; k < 4; k++) {
          const rr = AR - 3.2 - k * 2.6; x.save(); x.translate(X(ux * rr), Z(uz * rr)); x.rotate(A + Math.PI);
          x.strokeStyle = `rgba(255,205,60,${0.62 - k * 0.12})`; x.lineWidth = 0.34 * S; x.beginPath(); x.moveTo(-1.3 * S, 0.7 * S); x.lineTo(0, -0.5 * S); x.lineTo(1.3 * S, 0.7 * S); x.stroke(); x.restore();
        }
        x.save(); x.translate(X(ux * (AR - 1.1)), Z(uz * (AR - 1.1))); x.rotate(A + Math.PI); x.beginPath(); x.rect(-2.6 * S, -0.8 * S, 5.2 * S, 1.6 * S); x.clip();
        for (let i = -14; i < 14; i++) { x.fillStyle = i % 2 ? 'rgba(232,184,30,0.8)' : 'rgba(14,14,16,0.8)'; x.save(); x.translate(i * 0.45 * S, -1.2 * S); x.rotate(-0.8); x.fillRect(0, 0, 0.45 * S, 3.4 * S); x.restore(); }
        x.restore();
      }
    },
    edge(col = 'rgba(232,184,30,0.7)') { x.strokeStyle = col; x.lineWidth = 0.14 * S; for (const rr of [AR - 0.8, AR - 0.5]) { x.beginPath(); x.arc(X(0), Z(0), rr * S, 0, TAU); x.stroke(); } },
    text(t, cx, cz, size, col, rot = 0, weight = 900) { x.save(); x.translate(X(cx), Z(cz)); x.rotate(rot); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${weight} ${size * S}px "Arial Black", Impact, "Segoe UI", sans-serif`; x.fillText(t, 0, 0); x.restore(); },
    arrow(cx, cz, rot, col = 'rgba(235,235,240,0.55)', k = 1) {
      x.save(); x.translate(X(cx), Z(cz)); x.rotate(rot); x.fillStyle = col; x.beginPath();
      x.moveTo(0, -1.2 * S * k); x.lineTo(0.55 * S * k, -0.3 * S * k); x.lineTo(0.2 * S * k, -0.3 * S * k); x.lineTo(0.2 * S * k, 1.1 * S * k); x.lineTo(-0.2 * S * k, 1.1 * S * k); x.lineTo(-0.2 * S * k, -0.3 * S * k); x.lineTo(-0.55 * S * k, -0.3 * S * k); x.closePath(); x.fill(); x.restore();
    },
    hazard(cx, cz, w, h, rot = 0, a = 0.78) { x.save(); x.translate(X(cx), Z(cz)); x.rotate(rot); x.beginPath(); x.rect(-w / 2 * S, -h / 2 * S, w * S, h * S); x.clip(); for (let i = -60; i < 60; i++) { x.fillStyle = i % 2 ? `rgba(232,184,30,${a})` : `rgba(14,14,16,${a})`; x.save(); x.translate(i * 0.45 * S, -h * S); x.rotate(-0.8); x.fillRect(0, 0, 0.45 * S, (h + w) * 2 * S); x.restore(); } x.restore(); },
    wear(n = 9000) {                                                     // desgaste: borra motas de la pintura + grietas
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < Math.round(n * K); i++) { const cx = r.range(-AR - 2, AR + 2), cz = r.range(-AR - 2, AR + 2), rad = r.range(0.02, 0.1) * (r() < 0.06 ? 5 : 1); x.fillStyle = `rgba(0,0,0,${r.range(0.25, 0.9)})`; x.beginPath(); x.ellipse(X(cx), Z(cz), rad * S, rad * S * r.range(0.4, 1), r.range(0, 3), 0, TAU); x.fill(); }
      x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(4,5,8,0.5)';
      for (let i = 0; i < Math.round(40 * K); i++) { x.lineWidth = r.range(0.012, 0.035) * S; x.beginPath(); let cx = r.range(-AR, AR), cz = r.range(-AR, AR), a = r.range(0, TAU); x.moveTo(X(cx), Z(cz)); const len = r.int(8, 26); for (let k = 0; k < len; k++) { a += r.range(-0.7, 0.7); cx += Math.cos(a) * 0.22; cz += Math.sin(a) * 0.22; x.lineTo(X(cx), Z(cz)); } x.stroke(); }
    },
  };
}

/* ───────────────────────── Azotea: membrana del techo por paneles, helipuerto, pasillos de seguridad ───────────────────────── */
export function makeRoofDecal(size, px, AR, { gates = [], helipad = [0, -4], walks = [], drains = [] } = {}) {
  const [c, x] = mk(px, px), S = px / size, r = seeded(91), K = (AR / 21) ** 2, F = floorKit(x, S, px, r, AR, K), { X, Z } = F;
  x.lineCap = 'round'; x.lineJoin = 'round';
  // paneles de membrana (tonos ligeramente distintos) con juntas
  const P = 6.2; for (let i = -Math.ceil(AR / P) - 1; i <= Math.ceil(AR / P); i++) for (let j = -Math.ceil(AR / P) - 1; j <= Math.ceil(AR / P); j++) {
    const v = r.range(-1, 1); x.fillStyle = v > 0 ? `rgba(220,226,236,${0.05 + v * 0.07})` : `rgba(8,10,14,${0.06 - v * 0.08})`; x.fillRect(X(i * P), Z(j * P), P * S, P * S);
  }
  x.strokeStyle = 'rgba(10,12,16,0.42)'; x.lineWidth = 0.06 * S;
  for (let i = -Math.ceil(AR / P) - 1; i <= Math.ceil(AR / P) + 1; i++) { x.beginPath(); x.moveTo(X(i * P), Z(-AR - 3)); x.lineTo(X(i * P), Z(AR + 3)); x.moveTo(X(-AR - 3), Z(i * P)); x.lineTo(X(AR + 3), Z(i * P)); x.stroke(); }
  F.stains(70, [14, 16, 20]);
  // parches de impermeabilizante (negro brillante)
  for (let i = 0; i < Math.round(9 * K); i++) { const cx = r.range(-AR + 4, AR - 4), cz = r.range(-AR + 4, AR - 4); x.fillStyle = `rgba(6,7,10,${r.range(0.3, 0.5)})`; x.save(); x.translate(X(cx), Z(cz)); x.rotate(r.range(-0.3, 0.3)); x.fillRect(-r.range(0.6, 1.8) * S, -r.range(0.5, 1.4) * S, r.range(1.2, 3.4) * S, r.range(1, 2.6) * S); x.restore(); }
  // coladeras
  for (const [cx, cz] of drains) { x.fillStyle = 'rgba(4,5,8,0.85)'; x.fillRect(X(cx - 0.35), Z(cz - 0.35), 0.7 * S, 0.7 * S); x.strokeStyle = 'rgba(120,126,136,0.7)'; x.lineWidth = 0.04 * S; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(X(cx + k * 0.12), Z(cz - 0.3)); x.lineTo(X(cx + k * 0.12), Z(cz + 0.3)); x.stroke(); } }
  // pasillos de seguridad (líneas amarillas discontinuas a ambos lados)
  x.strokeStyle = 'rgba(240,196,40,0.6)'; x.lineWidth = 0.12 * S; x.setLineDash([1.2 * S, 0.8 * S]);
  for (const [ax, az, bx, bz] of walks) { const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * 0.75, nz = (bx - ax) / l * 0.75; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(X(ax + nx * k), Z(az + nz * k)); x.lineTo(X(bx + nx * k), Z(bz + nz * k)); x.stroke(); } }
  x.setLineDash([]);
  // helipuerto: círculo oscuro, anillo amarillo, círculo blanco, "H" y marcas de toque
  const [hx, hz] = helipad;
  x.fillStyle = 'rgba(30,48,44,0.72)'; x.beginPath(); x.arc(X(hx), Z(hz), 7.4 * S, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(244,200,40,0.9)'; x.lineWidth = 0.35 * S; x.beginPath(); x.arc(X(hx), Z(hz), 7.1 * S, 0, TAU); x.stroke();
  x.strokeStyle = 'rgba(240,244,250,0.88)'; x.lineWidth = 0.3 * S; x.beginPath(); x.arc(X(hx), Z(hz), 4.6 * S, 0, TAU); x.stroke();
  x.fillStyle = 'rgba(240,244,250,0.9)'; const hw = 1.25, hh = 2.1, bar = 0.42;
  x.fillRect(X(hx - hw), Z(hz - hh), bar * S, 2 * hh * S); x.fillRect(X(hx + hw - bar), Z(hz - hh), bar * S, 2 * hh * S); x.fillRect(X(hx - hw), Z(hz - bar / 2), 2 * hw * S, bar * S);
  F.text('6.0', hx + 5.6, hz - 5.6, 0.9, 'rgba(240,244,250,0.75)', Math.PI / 4);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; F.hazard(hx + Math.sin(a) * 7.9, hz - Math.cos(a) * 7.9, 1.6, 0.5, -a, 0.6); }
  // letrero pintado frente al inicio
  F.text('AZOTEA · NIVEL 48', 0, 14.6, 1.05, 'rgba(240,244,255,0.55)');
  F.text('PROHIBIDO ASOMARSE AL BORDE', 0, 15.9, 0.36, 'rgba(255,200,120,0.62)', 0, 700);
  F.gateLanes(gates);
  // borde: franja de peligro continua junto al pretil
  x.lineWidth = 0.85 * S; x.strokeStyle = 'rgba(14,14,16,0.55)'; x.beginPath(); x.arc(X(0), Z(0), (AR - 0.25) * S, 0, TAU); x.stroke();     // (franjas con trazo punteado: mucho más rápido que rellenar tiras)
  x.strokeStyle = 'rgba(232,184,30,0.6)'; x.setLineDash([0.55 * S, 0.55 * S]); x.beginPath(); x.arc(X(0), Z(0), (AR - 0.25) * S, 0, TAU); x.stroke(); x.setLineDash([]);
  F.wear(7000);
  return tex(c, { wrap: false, aniso: 16 });
}

/* ───────────────────────── Estacionamiento: cajones, carriles con flechas, logotipo "P", topes y franjas ───────────────────────── */
export function makeParkingDecal(size, px, AR, { gates = [], stalls = [], lanes = [], bumps = [], logo = [0, -4] } = {}) {
  const [c, x] = mk(px, px), S = px / size, r = seeded(63), K = (AR / 21) ** 2, F = floorKit(x, S, px, r, AR, K), { X, Z } = F;
  x.lineCap = 'butt'; x.lineJoin = 'round';
  F.stains(120);
  x.strokeStyle = 'rgba(5,6,9,0.24)'; x.lineWidth = 0.32 * S;                       // huellas de llantas
  for (let i = 0; i < Math.round(9 * K); i++) { x.beginPath(); let px2 = r.range(-AR + 3, AR - 3), pz = r.range(-AR + 3, AR - 3), a = r.range(0, TAU); const cur = r.range(-0.04, 0.04); x.moveTo(X(px2), Z(pz)); for (let k = 0; k < 40; k++) { a += cur; px2 += Math.cos(a) * 0.7; pz += Math.sin(a) * 0.7; x.lineTo(X(px2), Z(pz)); } x.stroke(); }
  // cajones: líneas blancas con número; los de discapacidad en azul
  x.strokeStyle = 'rgba(240,242,250,0.7)'; x.lineWidth = 0.12 * S;
  stalls.forEach((s, i) => {
    x.save(); x.translate(X(s.x), Z(s.z)); x.rotate(-s.rot);
    if (s.blue) { x.fillStyle = 'rgba(30,90,190,0.55)'; x.fillRect(-1.3 * S, -2.6 * S, 2.6 * S, 5.2 * S); }
    x.beginPath(); x.moveTo(-1.3 * S, -2.6 * S); x.lineTo(-1.3 * S, 2.6 * S); x.moveTo(1.3 * S, -2.6 * S); x.lineTo(1.3 * S, 2.6 * S); x.moveTo(-1.3 * S, -2.6 * S); x.lineTo(1.3 * S, -2.6 * S); x.stroke();   // cerrado al fondo
    x.fillStyle = 'rgba(240,242,250,0.5)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${0.5 * S}px "Segoe UI", Arial, sans-serif`; x.fillText(s.blue ? '♿' : String(100 + i), 0, -1.7 * S);
    x.restore();
  });
  // carriles: línea central discontinua y flechas de sentido
  for (const [ax, az, bx, bz] of lanes) {
    x.strokeStyle = 'rgba(240,200,50,0.55)'; x.lineWidth = 0.13 * S; x.setLineDash([2.2 * S, 1.6 * S]); x.beginPath(); x.moveTo(X(ax), Z(az)); x.lineTo(X(bx), Z(bz)); x.stroke(); x.setLineDash([]);
    const L = Math.hypot(bx - ax, bz - az), dirA = Math.atan2(bx - ax, -(bz - az)), nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let t = 0.15; t < 0.9; t += 0.25) for (const k of [-1, 1]) F.arrow(ax + (bx - ax) * t + nx * 1.6 * k, az + (bz - az) * t + nz * 1.6 * k, k > 0 ? dirA : dirA + Math.PI);
  }
  for (const [cx, cz, rot] of bumps) F.hazard(cx, cz, 5.6, 0.55, rot, 0.7);                // topes
  // logotipo central
  const [lx, lz] = logo; x.fillStyle = 'rgba(30,90,190,0.62)'; x.beginPath(); x.arc(X(lx), Z(lz), 3.4 * S, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(240,244,250,0.75)'; x.lineWidth = 0.18 * S; x.beginPath(); x.arc(X(lx), Z(lz), 3.1 * S, 0, TAU); x.stroke();
  F.text('P', lx, lz + 0.1, 4.2, 'rgba(240,244,250,0.88)');
  F.text('NIVEL 5 · AZOTEA', 0, 15.2, 0.95, 'rgba(240,244,255,0.55)');
  F.text('VELOCIDAD MÁXIMA 10 km/h', 0, 16.4, 0.36, 'rgba(255,200,120,0.62)', 0, 700);
  F.gateLanes(gates); F.edge();
  F.wear(9000);
  return tex(c, { wrap: false, aniso: 16 });
}

/* ───────────────────────── Tianguis: adoquín de plaza, huellas de los puestos con su número, rosetón bajo el kiosco y confeti ───────────────────────── */
export function makeMarketDecal(size, px, AR, { gates = [], stalls = [], kiosk = [0, -6], carts = [] } = {}) {
  const [c, x] = mk(px, px), S = px / size, r = seeded(77), K = (AR / 21) ** 2, F = floorKit(x, S, px, r, AR, K), { X, Z } = F;
  x.lineCap = 'round'; x.lineJoin = 'round';
  // adoquín: juntas en cuadrícula girada 45° (se nota de cerca) y algunas piezas más oscuras
  x.strokeStyle = 'rgba(8,8,10,0.28)'; x.lineWidth = 0.035 * S; const P = 0.9;
  x.save(); x.translate(X(0), Z(0)); x.rotate(Math.PI / 4);
  for (let i = -Math.ceil(AR * 1.5 / P); i <= Math.ceil(AR * 1.5 / P); i++) { x.beginPath(); x.moveTo(i * P * S, -AR * 1.5 * S); x.lineTo(i * P * S, AR * 1.5 * S); x.moveTo(-AR * 1.5 * S, i * P * S); x.lineTo(AR * 1.5 * S, i * P * S); x.stroke(); }
  for (let i = 0; i < Math.round(1400 * K); i++) { const a = r.int(-60, 60), b = r.int(-60, 60); x.fillStyle = r() < 0.5 ? `rgba(10,8,8,${r.range(0.05, 0.16)})` : `rgba(230,214,190,${r.range(0.03, 0.08)})`; x.fillRect(a * P * S, b * P * S, P * S, P * S); }
  x.restore();
  F.stains(90, [20, 12, 8]);
  // huellas de los puestos: rectángulo de gis con número
  stalls.forEach((st, i) => {
    x.save(); x.translate(X(st.x), Z(st.z)); x.rotate(-st.rot);
    x.strokeStyle = 'rgba(245,240,225,0.42)'; x.lineWidth = 0.08 * S; x.setLineDash([0.5 * S, 0.3 * S]); x.strokeRect(-1.7 * S, -1.25 * S, 3.4 * S, 2.5 * S); x.setLineDash([]);
    x.fillStyle = 'rgba(245,240,225,0.5)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${0.42 * S}px "Segoe UI", Arial, sans-serif`; x.fillText(String(i + 1), 1.35 * S, 1.0 * S);
    x.restore();
  });
  // rosetón de piedra bajo el kiosco
  const [kx, kz] = kiosk;
  x.fillStyle = 'rgba(120,60,40,0.4)'; x.beginPath(); x.arc(X(kx), Z(kz), 6.2 * S, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(240,225,200,0.6)'; x.lineWidth = 0.2 * S; for (const rr of [6.0, 4.8]) { x.beginPath(); x.arc(X(kx), Z(kz), rr * S, 0, TAU); x.stroke(); }
  x.fillStyle = 'rgba(240,225,200,0.35)';
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, a2 = a + TAU / 32; x.beginPath(); x.moveTo(X(kx + Math.cos(a) * 4.8), Z(kz + Math.sin(a) * 4.8)); x.lineTo(X(kx + Math.cos(a2) * 6.0), Z(kz + Math.sin(a2) * 6.0)); x.lineTo(X(kx + Math.cos(a + TAU / 16) * 4.8), Z(kz + Math.sin(a + TAU / 16) * 4.8)); x.fill(); }
  // manchas de comida y aceite junto a los carritos
  for (const [cx, cz] of carts) for (let k = 0; k < 5; k++) { const rad = r.range(0.3, 0.9), ox = cx + r.range(-1.6, 1.6), oz = cz + r.range(-1.6, 1.6), g = x.createRadialGradient(X(ox), Z(oz), 0, X(ox), Z(oz), rad * S); g.addColorStop(0, 'rgba(30,18,6,0.35)'); g.addColorStop(1, 'rgba(30,18,6,0)'); x.fillStyle = g; x.beginPath(); x.arc(X(ox), Z(oz), rad * S, 0, TAU); x.fill(); }
  // confeti y papel picado tirado
  const CONF = ['255,60,140', '60,200,255', '255,210,40', '120,230,90', '255,120,40', '180,90,255'];
  for (let i = 0; i < Math.round(2600 * K); i++) { const cx = r.range(-AR, AR), cz = r.range(-AR, AR); if (Math.hypot(cx, cz) > AR - 0.6) continue; x.fillStyle = `rgba(${r.pick(CONF)},${r.range(0.35, 0.75)})`; x.save(); x.translate(X(cx), Z(cz)); x.rotate(r.range(0, 3)); x.fillRect(0, 0, r.range(0.05, 0.16) * S, r.range(0.05, 0.12) * S); x.restore(); }
  F.text('TIANGUIS NOCTURNO', 0, 13.6, 1.05, 'rgba(255,236,210,0.6)');
  F.text('MARTES Y SÁBADOS · DE 7 A 12', 0, 14.9, 0.38, 'rgba(255,190,120,0.65)', 0, 700);
  F.gateLanes(gates); F.edge('rgba(255,120,190,0.6)');
  F.wear(8000);
  return tex(c, { wrap: false, aniso: 16 });
}

/* ───────────────────────── Patio ferroviario: balasto bajo las vías, tornamesa, rayas de seguridad, cruces peatonales y chatarra ───────────────────────── */
export function makeYardDecal(size, px, AR, { gates = [], tracks = [], turn = [0, -4], cars = [] } = {}) {
  const [c, x] = mk(px, px), S = px / size, r = seeded(91), K = (AR / 21) ** 2, F = floorKit(x, S, px, r, AR, K), { X, Z } = F;
  x.lineCap = 'round'; x.lineJoin = 'round';
  F.stains(110, [14, 10, 6]);
  // balasto: franja de grava oscura con piedritas bajo cada vía, y orillas con hierba seca
  for (const [z, L] of tracks) {
    const g = x.createLinearGradient(0, Z(z - 1.9), 0, Z(z + 1.9)); g.addColorStop(0, 'rgba(40,34,28,0)'); g.addColorStop(0.18, 'rgba(40,34,28,0.62)'); g.addColorStop(0.82, 'rgba(40,34,28,0.62)'); g.addColorStop(1, 'rgba(40,34,28,0)');
    x.fillStyle = g; x.fillRect(X(-L), Z(z - 1.9), 2 * L * S, 3.8 * S);
    for (let i = 0; i < Math.round(L * 60); i++) { const gx = r.range(-L, L), gz = z + r.range(-1.6, 1.6); x.fillStyle = r() < 0.5 ? `rgba(150,140,128,${r.range(0.25, 0.55)})` : `rgba(12,10,8,${r.range(0.25, 0.5)})`; x.fillRect(X(gx), Z(gz), r.range(0.04, 0.12) * S, r.range(0.04, 0.1) * S); }
    x.strokeStyle = 'rgba(110,120,60,0.28)'; x.lineWidth = 0.05 * S;
    for (let i = 0; i < Math.round(L * 8); i++) { const gx = r.range(-L, L), gz = z + (r() < 0.5 ? -1 : 1) * r.range(1.6, 2.2); x.beginPath(); x.moveTo(X(gx), Z(gz)); x.lineTo(X(gx + r.range(-0.15, 0.15)), Z(gz - r.range(0.15, 0.35))); x.stroke(); }
    // franja amarilla de seguridad a los lados de la vía
    x.strokeStyle = 'rgba(232,184,30,0.5)'; x.lineWidth = 0.12 * S; x.setLineDash([1.2 * S, 0.8 * S]);
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(X(-L + 1), Z(z + s * 2.4)); x.lineTo(X(L - 1), Z(z + s * 2.4)); x.stroke(); }
    x.setLineDash([]);
    // cruces peatonales (cebra) cada 18 m
    for (let cx = -L + 9; cx < L - 6; cx += 18) for (let k = -4; k <= 4; k++) { x.fillStyle = 'rgba(235,235,240,0.32)'; x.fillRect(X(cx + k * 0.5), Z(z - 2.2), 0.28 * S, 0.5 * S); x.fillRect(X(cx + k * 0.5), Z(z + 1.7), 0.28 * S, 0.5 * S); }
  }
  // tornamesa: foso circular con riel de giro y marcas de grados
  const [tx, tz] = turn;
  x.fillStyle = 'rgba(16,14,12,0.55)'; x.beginPath(); x.arc(X(tx), Z(tz), 5.9 * S, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(232,184,30,0.7)'; x.lineWidth = 0.2 * S; x.beginPath(); x.arc(X(tx), Z(tz), 6.1 * S, 0, TAU); x.stroke();
  x.strokeStyle = 'rgba(235,235,240,0.5)'; x.lineWidth = 0.06 * S;
  for (let k = 0; k < 36; k++) { const a = k / 36 * TAU, r1 = k % 3 ? 6.3 : 6.6; x.beginPath(); x.moveTo(X(tx + Math.cos(a) * 6.15), Z(tz + Math.sin(a) * 6.15)); x.lineTo(X(tx + Math.cos(a) * r1), Z(tz + Math.sin(a) * r1)); x.stroke(); }
  // óxido y aceite bajo los vagones parados
  for (const [cx, cz] of cars) for (let k = 0; k < 6; k++) { const rad = r.range(0.4, 1.3), ox = cx + r.range(-4, 4), oz = cz + r.range(-1.2, 1.2), g = x.createRadialGradient(X(ox), Z(oz), 0, X(ox), Z(oz), rad * S); g.addColorStop(0, 'rgba(70,30,10,0.38)'); g.addColorStop(1, 'rgba(70,30,10,0)'); x.fillStyle = g; x.beginPath(); x.arc(X(ox), Z(oz), rad * S, 0, TAU); x.fill(); }
  // tornillos, placas y pedazos de chatarra tirados
  for (let i = 0; i < Math.round(900 * K); i++) { const cx = r.range(-AR, AR), cz = r.range(-AR, AR); if (Math.hypot(cx, cz) > AR - 0.6) continue; x.fillStyle = `rgba(${r() < 0.5 ? '120,70,40' : '30,32,36'},${r.range(0.3, 0.6)})`; x.save(); x.translate(X(cx), Z(cz)); x.rotate(r.range(0, 3)); x.fillRect(0, 0, r.range(0.05, 0.22) * S, r.range(0.04, 0.1) * S); x.restore(); }
  F.text('PATIO DE MANIOBRAS 7', 0, 9.2, 1.0, 'rgba(255,224,170,0.55)');
  F.text('NO CRUZAR CON TREN EN MOVIMIENTO', 0, 10.4, 0.36, 'rgba(255,190,110,0.65)', 0, 700);
  F.gateLanes(gates); F.edge();
  F.wear(9000);
  return tex(c, { wrap: false, aniso: 16 });
}

/* ───────────────────────── Subestación eléctrica: grava, malla de tierra de cobre, losas, rayas de peligro ───────────────────────── */
export function makeSubstationDecal(size, px, AR, { gates = [], pads = [], mast = [0, -6], gantries = [] } = {}) {
  const [c, x] = mk(px, px), S = px / size, r = seeded(73), K = (AR / 21) ** 2, F = floorKit(x, S, px, r, AR, K), { X, Z } = F;
  x.lineCap = 'round'; x.lineJoin = 'round';
  // grava: millones no, miles de piedritas claras y oscuras
  for (let i = 0; i < Math.round(26000 * K); i++) { const gx = r.range(-AR, AR), gz = r.range(-AR, AR); if (Math.hypot(gx, gz) > AR - 0.5) continue; x.fillStyle = r() < 0.55 ? `rgba(175,170,160,${r.range(0.18, 0.45)})` : `rgba(10,10,12,${r.range(0.2, 0.45)})`; x.fillRect(X(gx), Z(gz), r.range(0.04, 0.11) * S, r.range(0.04, 0.1) * S); }
  F.stains(70, [8, 10, 14]);
  // malla de tierra: cuadrícula de cable de cobre que asoma entre la grava
  x.strokeStyle = 'rgba(196,110,52,0.45)'; x.lineWidth = 0.07 * S;
  for (let k = -AR; k <= AR; k += 6) { const L = Math.sqrt(Math.max(0, (AR - 1) ** 2 - k * k)); x.beginPath(); x.moveTo(X(k), Z(-L)); x.lineTo(X(k), Z(L)); x.stroke(); x.beginPath(); x.moveTo(X(-L), Z(k)); x.lineTo(X(L), Z(k)); x.stroke(); }
  x.fillStyle = 'rgba(220,140,70,0.6)'; for (let i = -AR; i <= AR; i += 6) for (let j = -AR; j <= AR; j += 6) if (Math.hypot(i, j) < AR - 1) { x.beginPath(); x.arc(X(i), Z(j), 0.12 * S, 0, TAU); x.fill(); }
  // losas bajo los transformadores con rayas de peligro alrededor
  for (const [px0, pz0, rot] of pads) { x.save(); x.translate(X(px0), Z(pz0)); x.rotate(-rot); x.fillStyle = 'rgba(90,94,100,0.55)'; x.fillRect(-4.6 * S, -3.2 * S, 9.2 * S, 6.4 * S); x.restore(); F.hazard(px0, pz0, 10.4, 0.5, -rot); }
  for (const [gx, gz, rot] of gantries) { x.save(); x.translate(X(gx), Z(gz)); x.rotate(-rot); x.strokeStyle = 'rgba(232,184,30,0.55)'; x.lineWidth = 0.14 * S; x.setLineDash([0.8 * S, 0.6 * S]); x.strokeRect(-8.6 * S, -2.6 * S, 17.2 * S, 5.2 * S); x.setLineDash([]); x.restore(); }
  // base del mástil: círculo de concreto con el logo del rayo
  const [mx, mz] = mast;
  x.fillStyle = 'rgba(100,104,110,0.6)'; x.beginPath(); x.arc(X(mx), Z(mz), 3.4 * S, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(232,184,30,0.8)'; x.lineWidth = 0.22 * S; x.beginPath(); x.arc(X(mx), Z(mz), 3.6 * S, 0, TAU); x.stroke();
  x.fillStyle = 'rgba(255,214,60,0.75)'; x.save(); x.translate(X(mx + 0), Z(mz + 2.6)); x.beginPath(); x.moveTo(0.2 * S, -0.7 * S); x.lineTo(-0.35 * S, 0.1 * S); x.lineTo(0.05 * S, 0.1 * S); x.lineTo(-0.2 * S, 0.75 * S); x.lineTo(0.38 * S, -0.12 * S); x.lineTo(-0.02 * S, -0.12 * S); x.closePath(); x.fill(); x.restore();
  F.text('SUBESTACIÓN NORTE · 230 kV', 0, 11.2, 0.9, 'rgba(255,230,150,0.55)');
  F.text('PELIGRO · ALTA TENSIÓN · NO SE ACERQUE A LOS EQUIPOS', 0, 12.3, 0.34, 'rgba(255,190,90,0.65)', 0, 700);
  F.gateLanes(gates); F.edge();
  F.wear(7000);
  return tex(c, { wrap: false, aniso: 16 });
}

/* ───────────────────────── Ciudad de noche vista desde arriba (calles con luces) ───────────────────────── */
export function makeCityGround(px = 1024) {
  const [c, x] = mk(px, px), r = seeded(808), B = px / 8;
  x.fillStyle = '#05070c'; x.fillRect(0, 0, px, px);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {                     // manzanas con techos y ventanas
    const bx = i * B + B * 0.14, by = j * B + B * 0.14, bw = B * 0.72;
    x.fillStyle = `rgb(${r.int(14, 26)},${r.int(16, 28)},${r.int(22, 36)})`; x.fillRect(bx, by, bw, bw);
    for (let k = 0; k < 14; k++) { x.fillStyle = r() < 0.5 ? 'rgba(255,196,120,0.55)' : 'rgba(150,200,255,0.4)'; x.fillRect(bx + r() * bw, by + r() * bw, 2, 2); }
  }
  for (let i = 0; i <= 8; i++) {                                                 // calles: luces naranjas y faros
    const p = i * B;
    for (let t = 0; t < px; t += 9) { x.fillStyle = 'rgba(255,170,80,0.85)'; x.fillRect(p - 1, t, 2, 2); x.fillRect(t, p - 1, 2, 2); }
    for (let k = 0; k < 10; k++) { const t = r() * px; x.fillStyle = r() < 0.5 ? 'rgba(255,250,230,0.9)' : 'rgba(255,60,50,0.9)'; x.fillRect(p + (r() < 0.5 ? -4 : 3), t, 2, 4); }
  }
  return tex(c, { wrap: true, aniso: 4 });
}

/* ───────────────────────── Fachada de estacionamiento (franjas de concreto con aberturas y tubos encendidos) ───────────────────────── */
export function makeGarageFacade() {
  const [c, x] = mk(512, 512), [e, y] = mk(512, 512), r = seeded(17);
  x.fillStyle = '#7d828c'; x.fillRect(0, 0, 512, 512); y.fillStyle = '#000'; y.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 4; k++) {
    const top = k * 128 + 30, h = 74;
    x.fillStyle = '#0c0f15'; x.fillRect(0, top, 512, h);                         // abertura de cada nivel
    for (let i = 0; i < 6; i++) { const cx = i * 86 + 20; x.fillStyle = '#6e737c'; x.fillRect(cx + 60, top, 14, h); }   // columnas
    for (let i = 0; i < 5; i++) { if (r() < 0.75) { y.fillStyle = '#cfefff'; y.fillRect(i * 100 + r.int(10, 40), top + 6, 40, 3); } }   // tubos encendidos
    for (let i = 0; i < 4; i++) { if (r() < 0.5) { x.fillStyle = ['#8c2b24', '#1f7d86', '#c9992a', '#dfe3ea'][r.int(0, 3)]; x.fillRect(i * 120 + r.int(0, 60), top + h - 22, 46, 18); } }   // autos
  }
  for (let i = 0; i < 2400; i++) { x.fillStyle = `rgba(0,0,0,${r.range(0.02, 0.1)})`; x.fillRect(r() * 512, r() * 512, 2, 2); }
  return { map: tex(c, { wrap: true }), emissive: tex(e, { wrap: true }) };
}
