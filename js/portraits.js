// portraits.js — 5.2 · retratos del modo historia dibujados en canvas (sin imágenes externas).
// Cada personaje se dibuja en un espacio de 100 × 100 que se escala al tamaño pedido: fondo con luces de la ciudad,
// cara con sombreado y luz de contorno del color del personaje, ojos que parpadean, boca que se mueve mientras habla
// y un marco holográfico. Los mismos retratos sirven para la pantalla (HTML) y para el panel del visor (VR).
const TAU = Math.PI * 2;

const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const hex = (h, a = 1) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
// número pseudoaleatorio fijo (para que las luces del fondo no "bailen" entre cuadros)
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function backdrop(c, col, t, warm) {
  const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, warm ? '#1b1220' : '#0b1430'); g.addColorStop(1, '#03060f'); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
  // luces desenfocadas de la ciudad
  for (let i = 0; i < 14; i++) {
    const x = hash(i) * 100, y = 10 + hash(i + 40) * 55, r = 3 + hash(i + 80) * 7, a = 0.06 + 0.1 * hash(i + 9) * (0.7 + 0.3 * Math.sin(t * 0.8 + i));
    const cc = i % 3 === 0 ? col : i % 3 === 1 ? '#ffb45a' : '#7fd0ff'; const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, hex(cc, a * 2.2)); rg.addColorStop(1, hex(cc, 0));
    c.fillStyle = rg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  const hl = c.createRadialGradient(50, 40, 2, 50, 45, 60); hl.addColorStop(0, hex(col, 0.22)); hl.addColorStop(1, hex(col, 0)); c.fillStyle = hl; c.fillRect(0, 0, 100, 100);
}
// luz de contorno del color del personaje (lado derecho) y sombra general (lado izquierdo-abajo)
function rim(c, col, cx = 50) {
  c.save(); c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(cx + 26, 0, cx - 8, 0); g.addColorStop(0, hex(col, 0.55)); g.addColorStop(0.35, hex(col, 0.0)); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
  const s = c.createLinearGradient(0, 30, 0, 100); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = s; c.fillRect(0, 0, 100, 100);
  c.restore();
}
function skinGrad(c, base, dark) { const g = c.createRadialGradient(44, 40, 3, 50, 48, 26); g.addColorStop(0, base); g.addColorStop(1, dark); return g; }
function face(c, { skin, dark, y = 48, w = 16.5, h = 20 }) {
  c.fillStyle = dark; c.beginPath(); c.ellipse(50 - w + 0.6, y + 2, 3, 4.6, 0, 0, TAU); c.ellipse(50 + w - 0.6, y + 2, 3, 4.6, 0, 0, TAU); c.fill();      // orejas
  c.fillStyle = skinGrad(c, skin, dark); c.beginPath(); c.moveTo(50 - w, y - 6); c.bezierCurveTo(50 - w, y - h - 2, 50 + w, y - h - 2, 50 + w, y - 6);
  c.bezierCurveTo(50 + w, y + 9, 50 + 7, y + h - 1, 50, y + h); c.bezierCurveTo(50 - 7, y + h - 1, 50 - w, y + 9, 50 - w, y - 6); c.fill();
  c.fillStyle = 'rgba(120,40,30,.10)'; c.beginPath(); c.ellipse(50 - 9, y + 6, 4.4, 2.6, 0, 0, TAU); c.ellipse(50 + 9, y + 6, 4.4, 2.6, 0, 0, TAU); c.fill();   // mejillas
  c.strokeStyle = 'rgba(60,25,15,.35)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(50 - 0.5, y - 2); c.quadraticCurveTo(50 + 2.6, y + 5, 50 - 1.5, y + 6.4); c.stroke();   // nariz
}
function eyes(c, { y = 46, iris = '#3a2416', t = 0, look = 0, lid = 0, brow = '#2a1a12', browY = -6, browTilt = 0 }) {
  const blink = Math.sin(t * 1.3) > 0.992 || Math.sin(t * 0.7 + 1) > 0.996;
  for (const sx of [-1, 1]) {
    const x = 50 + sx * 7.4;
    c.fillStyle = brow; c.save(); c.translate(x, y + browY); c.rotate(sx * browTilt); c.beginPath(); c.ellipse(0, 0, 5.2, 1.25, 0, 0, TAU); c.fill(); c.restore();
    if (blink) { c.strokeStyle = 'rgba(40,20,12,.8)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 3.6, y); c.quadraticCurveTo(x, y + 1.4, x + 3.6, y); c.stroke(); continue; }
    c.fillStyle = '#f4efe9'; c.beginPath(); c.ellipse(x, y, 3.9, 2.5 - lid, 0, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.ellipse(x, y, 3.9, 2.5 - lid, 0, 0, TAU); c.clip();
    c.fillStyle = iris; c.beginPath(); c.arc(x + look, y + 0.2, 2.15, 0, TAU); c.fill(); c.fillStyle = '#080506'; c.beginPath(); c.arc(x + look, y + 0.2, 1.05, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x + look + 0.8, y - 0.7, 0.6, 0, TAU); c.fill();
    c.fillStyle = 'rgba(60,30,20,.25)'; c.fillRect(x - 4, y - 2.6, 8, 1.1 + lid); c.restore();                      // sombra del párpado
    c.strokeStyle = 'rgba(30,15,10,.85)'; c.lineWidth = 0.9; c.beginPath(); c.ellipse(x, y, 3.9, 2.5 - lid, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  }
}
function mouth(c, { y = 59, talk = 0, t = 0, lip = '#9a4a3e', w = 4.4, smile = 0.6 }) {
  const o = talk > 0 ? Math.max(0, Math.sin(t * 17) * 0.5 + Math.sin(t * 11.3) * 0.5) * 2.4 * talk : 0;
  if (o > 0.35) { c.fillStyle = '#3a1410'; c.beginPath(); c.ellipse(50, y + 0.4, w * 0.8, o, 0, 0, TAU); c.fill(); c.fillStyle = '#e9e4df'; c.fillRect(50 - w * 0.55, y - o + 0.3, w * 1.1, Math.min(1.1, o * 0.6)); }
  c.strokeStyle = lip; c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath(); c.moveTo(50 - w, y - smile * 0.4); c.quadraticCurveTo(50, y + smile * 1.6 + o * 0.6, 50 + w, y - smile * 0.4); c.stroke();
}
function frame(c, col, label, t) {
  // marco holográfico: borde, esquinas, línea de escaneo que baja y la etiqueta del canal
  c.save();
  c.globalAlpha = 0.08; c.fillStyle = '#fff'; for (let y = (t * 18) % 3; y < 100; y += 3) c.fillRect(0, y, 100, 0.6); c.globalAlpha = 1;
  const sy = (t * 22) % 130 - 15, sg = c.createLinearGradient(0, sy - 8, 0, sy + 8); sg.addColorStop(0, hex(col, 0)); sg.addColorStop(0.5, hex(col, 0.16)); sg.addColorStop(1, hex(col, 0)); c.fillStyle = sg; c.fillRect(0, sy - 8, 100, 16);
  const v = c.createRadialGradient(50, 50, 30, 50, 50, 72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = v; c.fillRect(0, 0, 100, 100);
  c.strokeStyle = hex(col, 0.55); c.lineWidth = 1; rr(c, 1.5, 1.5, 97, 97, 9); c.stroke();
  c.strokeStyle = col; c.lineWidth = 2.2; c.lineCap = 'square';
  for (const [x, y, dx, dy] of [[3, 3, 1, 1], [97, 3, -1, 1], [3, 97, 1, -1], [97, 97, -1, -1]]) { c.beginPath(); c.moveTo(x, y + dy * 11); c.lineTo(x, y); c.lineTo(x + dx * 11, y); c.stroke(); }
  if (label) { c.font = '800 5.2px system-ui, sans-serif'; const w = c.measureText(label).width; c.fillStyle = 'rgba(3,6,14,.8)'; rr(c, 6, 86, w + 13, 8, 2); c.fill(); c.fillStyle = col; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(label, 9, 90.3); c.fillStyle = Math.sin(t * 5) > 0 ? '#ff3b4f' : 'rgba(255,59,79,.3)'; c.beginPath(); c.arc(w + 13.5, 90, 1.4, 0, TAU); c.fill(); }   // etiqueta del canal (el ancho se ajusta al texto)
  c.restore();
}

/* ───── personajes ───── */
function rita(c, t, talk, col) {
  backdrop(c, col, t);
  c.fillStyle = '#1d2a44'; c.beginPath(); c.moveTo(12, 100); c.bezierCurveTo(16, 78, 32, 72, 50, 72); c.bezierCurveTo(68, 72, 84, 78, 88, 100); c.fill();          // chamarra
  c.fillStyle = col; c.beginPath(); c.moveTo(38, 74); c.lineTo(50, 86); c.lineTo(62, 74); c.lineTo(58, 73); c.lineTo(50, 81); c.lineTo(42, 73); c.fill();             // cuello naranja
  c.fillStyle = '#a86e50'; c.fillRect(45, 64, 10, 10);                                                                                                         // cuello
  c.fillStyle = '#21140f'; c.beginPath(); c.ellipse(50, 41, 21, 21, 0, Math.PI * 0.95, Math.PI * 2.05); c.fill(); c.beginPath(); c.arc(66, 26, 8, 0, TAU); c.fill();   // cabello y chongo
  face(c, { skin: '#d9a07a', dark: '#9c6445', y: 47 });
  c.fillStyle = '#2a1a12'; c.beginPath(); c.moveTo(31, 42); c.bezierCurveTo(36, 26, 58, 22, 69, 40); c.bezierCurveTo(60, 31, 44, 30, 31, 42); c.fill();             // fleco
  c.strokeStyle = 'rgba(255,220,190,.25)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(40, 31); c.quadraticCurveTo(52, 27, 62, 33); c.stroke();                       // brillo del cabello
  eyes(c, { t, look: 0.6 * Math.sin(t * 0.6), iris: '#4a2a18' }); mouth(c, { talk, t, lip: '#a4483c' });
  // diadema con audífono y micrófono
  c.strokeStyle = '#2b2f3a'; c.lineWidth = 3; c.beginPath(); c.arc(50, 46, 22.5, Math.PI * 1.04, Math.PI * 1.96); c.stroke();
  c.fillStyle = '#30343f'; rr(c, 25, 41, 7, 13, 3); c.fill(); c.fillStyle = col; rr(c, 26, 44, 2, 7, 1); c.fill();
  c.strokeStyle = '#30343f'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(29, 52); c.quadraticCurveTo(31, 63, 42, 62); c.stroke(); c.fillStyle = '#1a1d24'; c.beginPath(); c.ellipse(43, 62, 2.4, 1.7, 0, 0, TAU); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(69, 54, 1.2, 0, TAU); c.fill();                                                                                       // arete
  rim(c, col); frame(c, col, 'CENTRAL · C7', t);
}
function chispa(c, t, talk, col) {
  backdrop(c, col, t);
  const by = 50 + Math.sin(t * 2.6) * 2.2, tilt = Math.sin(t * 1.3) * 0.08;
  c.save(); c.translate(50, by); c.rotate(tilt);
  for (const sx of [-1, 1]) {                                                                                                                                   // brazos y hélices
    c.strokeStyle = '#7d8aa3'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(sx * 15, -12); c.lineTo(sx * 30, -22); c.stroke();
    c.save(); c.translate(sx * 30, -23); c.scale(1, 0.28); c.fillStyle = 'rgba(180,230,255,.28)'; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(220,245,255,.7)'; c.lineWidth = 1.6; c.rotate(t * 30 * sx); c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.stroke(); c.restore();
  }
  const g = c.createRadialGradient(-8, -9, 3, 0, 0, 27); g.addColorStop(0, '#5b6c8c'); g.addColorStop(0.55, '#26324a'); g.addColorStop(1, '#0d1322'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 25, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(160,190,230,.35)'; c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, 25, Math.PI * 1.1, Math.PI * 1.75); c.stroke();
  c.strokeStyle = '#11192a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-25, 3); c.quadraticCurveTo(0, 9, 25, 3); c.stroke();                                    // costura
  c.fillStyle = '#05080f'; c.beginPath(); c.ellipse(0, -2, 15, 11, 0, 0, TAU); c.fill();                                                                         // visor
  const ex = Math.sin(t * 0.9) * 4, ey = Math.cos(t * 0.7) * 1.5, happy = talk > 0 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
  c.shadowColor = col; c.shadowBlur = 10; c.fillStyle = col; c.beginPath(); c.ellipse(ex, ey - 2, 6.5, 6.5 - happy * 2.2, 0, 0, TAU); c.fill(); c.shadowBlur = 0;
  c.fillStyle = '#e8fbff'; c.beginPath(); c.arc(ex, ey - 2, 2.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(ex + 2.6, ey - 4.6, 1.3, 0, TAU); c.fill();
  c.strokeStyle = hex(col, 0.9); c.lineWidth = 1.4; c.beginPath(); c.arc(0, 10, 4 + talk * 1.2, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();                       // sonrisa
  c.fillStyle = '#ffb547'; c.beginPath(); c.arc(0, -27, 1.8, 0, TAU); c.fill(); c.strokeStyle = '#7d8aa3'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -25); c.lineTo(0, -21); c.stroke();
  c.restore();
  rim(c, col); frame(c, col, 'DRON · CHISPA', t);
}
function manuel(c, t, talk, col) {
  backdrop(c, col, t, true);
  c.fillStyle = '#efece6'; c.beginPath(); c.moveTo(10, 100); c.bezierCurveTo(14, 78, 32, 71, 50, 71); c.bezierCurveTo(68, 71, 86, 78, 90, 100); c.fill();          // camisa
  c.fillStyle = '#b8342a'; c.beginPath(); c.moveTo(28, 100); c.lineTo(32, 82); c.lineTo(68, 82); c.lineTo(72, 100); c.fill();                                      // mandil
  c.fillStyle = '#9a6548'; c.fillRect(45, 63, 10, 10);
  face(c, { skin: '#c48862', dark: '#86553a', y: 47, w: 17.5, h: 20 });
  c.strokeStyle = 'rgba(80,40,25,.35)'; c.lineWidth = 0.8; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(50 + sx * 11, 44); c.lineTo(50 + sx * 13.5, 43); c.stroke(); }   // patas de gallo
  eyes(c, { t, iris: '#2b1a10', lid: 0.5, brow: '#d6d0c6', browY: -6.4, browTilt: -0.12 });
  c.fillStyle = '#dcd6cc'; c.beginPath(); c.moveTo(39, 57); c.bezierCurveTo(44, 52, 56, 52, 61, 57); c.bezierCurveTo(57, 60, 53, 58.5, 50, 59); c.bezierCurveTo(47, 58.5, 43, 60, 39, 57); c.fill();   // bigote
  mouth(c, { y: 61.5, talk, t, lip: '#7a3a2e', w: 3.6, smile: 0.9 });
  c.fillStyle = '#c42f2f'; c.beginPath(); c.ellipse(50, 30, 20, 10, 0, Math.PI, 0); c.fill(); c.fillRect(30, 29, 40, 4); c.fillStyle = '#9c2222'; rr(c, 47, 30, 26, 3.4, 1.4); c.fill();   // gorra
  c.fillStyle = '#fff'; c.font = '900 4.6px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('TIANGUIS', 50, 27);
  rim(c, col); frame(c, col, 'TACOS · TIANGUIS', t);
}
function valeria(c, t, talk, col) {
  backdrop(c, col, t);
  c.fillStyle = '#eef1f7'; c.beginPath(); c.moveTo(11, 100); c.bezierCurveTo(15, 78, 32, 72, 50, 72); c.bezierCurveTo(68, 72, 85, 78, 89, 100); c.fill();          // bata
  c.fillStyle = '#4b2e7a'; c.beginPath(); c.moveTo(40, 73); c.lineTo(50, 92); c.lineTo(60, 73); c.fill();                                                          // blusa
  c.fillStyle = '#2b3550'; rr(c, 62, 82, 12, 9, 1.5); c.fill(); c.fillStyle = col; c.fillRect(64, 84, 8, 1.6);                                                    // gafete
  c.fillStyle = '#1a1020'; c.beginPath(); c.moveTo(27, 76); c.bezierCurveTo(22, 40, 34, 22, 50, 22); c.bezierCurveTo(66, 22, 78, 40, 73, 76); c.lineTo(66, 76); c.lineTo(64, 50); c.lineTo(36, 50); c.lineTo(34, 76); c.fill();   // cabello largo
  c.fillStyle = '#b8846a'; c.fillRect(45, 64, 10, 10);
  face(c, { skin: '#e2b08f', dark: '#a87457', y: 47 });
  c.fillStyle = '#1a1020'; c.beginPath(); c.moveTo(32, 44); c.bezierCurveTo(34, 26, 60, 22, 68, 38); c.lineTo(66, 36); c.bezierCurveTo(56, 32, 46, 34, 32, 44); c.fill();   // fleco de lado
  eyes(c, { t, look: -0.5, iris: '#3a2a4a', browTilt: 0.06 });
  c.strokeStyle = '#d7d9e6'; c.lineWidth = 1.3; for (const sx of [-1, 1]) { rr(c, 50 + sx * 7.4 - 5.2, 42.5, 10.4, 7.4, 2.2); c.stroke(); } c.beginPath(); c.moveTo(47.6, 45.5); c.lineTo(52.4, 45.5); c.stroke();   // lentes
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(39, 43.5); c.lineTo(42.5, 43.5); c.lineTo(39.5, 48.5); c.fill(); c.beginPath(); c.moveTo(54, 43.5); c.lineTo(57.5, 43.5); c.lineTo(54.5, 48.5); c.fill();
  mouth(c, { talk, t, lip: '#9a3e52', w: 4, smile: 0.3 });
  rim(c, col); frame(c, col, 'ING. V. SOTO', t);
}
function omega(c, t, talk, col) {
  c.fillStyle = '#050104'; c.fillRect(0, 0, 100, 100);
  for (let i = 0; i < 9; i++) { c.strokeStyle = hex(col, 0.08 + 0.06 * (i % 3)); c.lineWidth = 0.7; c.beginPath(); const y = 8 + i * 10; c.moveTo(0, y); for (let x = 0; x <= 100; x += 10) c.lineTo(x, y + (hash(i * 13 + x) - 0.5) * 6); c.stroke(); }   // circuitos
  const pulse = 0.75 + 0.25 * Math.sin(t * 3) + talk * 0.25;
  const g = c.createRadialGradient(50, 50, 2, 50, 50, 42); g.addColorStop(0, hex(col, 0.35 * pulse)); g.addColorStop(1, hex(col, 0)); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
  c.save(); c.translate(50, 50);
  c.fillStyle = '#120408'; c.beginPath(); c.moveTo(0, -36); c.lineTo(26, -18); c.lineTo(22, 22); c.lineTo(0, 36); c.lineTo(-22, 22); c.lineTo(-26, -18); c.closePath(); c.fill();   // máscara
  c.strokeStyle = hex(col, 0.7); c.lineWidth = 1.4; c.stroke();
  c.strokeStyle = hex(col, 0.35); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-26, -18); c.lineTo(0, -4); c.lineTo(26, -18); c.moveTo(0, -4); c.lineTo(0, 36); c.stroke();
  for (const sx of [-1, 1]) { c.shadowColor = col; c.shadowBlur = 12 * pulse; c.fillStyle = col; c.beginPath(); c.moveTo(sx * 4, -2); c.lineTo(sx * 18, -9); c.lineTo(sx * 16, 1); c.closePath(); c.fill(); }   // ojos
  c.shadowBlur = 0; c.fillStyle = '#fff'; c.beginPath(); c.arc(-11, -4, 1.1, 0, TAU); c.arc(11, -4, 1.1, 0, TAU); c.fill();
  const o = talk ? 1 + Math.abs(Math.sin(t * 14)) * 4 : 1; c.fillStyle = col; for (let i = -3; i <= 3; i++) c.fillRect(i * 3 - 1, 18 - o / 2, 2, o);              // "boca" de ecualizador
  c.restore();
  for (let i = 0; i < 5; i++) { if (hash(Math.floor(t * 12) + i * 7) < 0.55) continue; const y = hash(Math.floor(t * 12) * 3 + i) * 100, h = 1 + hash(i + Math.floor(t * 9)) * 4; c.drawImage(c.canvas, 0, 0, c.canvas.width, c.canvas.height, (hash(i + t) - 0.5) * 6, 0, 100, 100); c.fillStyle = hex(col, 0.25); c.fillRect(0, y, 100, h); }   // falla de señal
  frame(c, col, 'SEÑAL HOSTIL', t);
}
// 5.3: IVÁN — joven técnico de la RED MANTIS: playera azul, chaleco naranja con franjas reflejantes y gorra azul hacia atrás
function ivan(c, t, talk, col) {
  backdrop(c, col, t);
  c.fillStyle = '#2f5fae'; c.beginPath(); c.moveTo(10, 100); c.bezierCurveTo(14, 79, 32, 72, 50, 72); c.bezierCurveTo(68, 72, 86, 79, 90, 100); c.fill();          // playera
  c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(14, 100); c.bezierCurveTo(18, 82, 30, 76, 40, 75); c.lineTo(44, 100); c.fill(); c.beginPath(); c.moveTo(86, 100); c.bezierCurveTo(82, 82, 70, 76, 60, 75); c.lineTo(56, 100); c.fill();   // chaleco
  c.fillStyle = '#e8eef5'; c.fillRect(16, 88, 27, 3.2); c.fillRect(57, 88, 27, 3.2);                                                                              // franjas reflejantes
  c.fillStyle = '#1a2a40'; rr(c, 60, 79, 13, 6, 1.4); c.fill(); c.fillStyle = '#ffd23a'; c.font = '900 4px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('MANTIS', 66.5, 83.4);
  c.fillStyle = '#6e452c'; c.fillRect(45, 63, 10, 10);
  face(c, { skin: '#9a6240', dark: '#5e3a24', y: 47, w: 16.5, h: 19.5 });
  c.fillStyle = '#1a120e'; c.beginPath(); c.ellipse(50, 33, 17, 7, 0, Math.PI, 0); c.fill();                                                                       // cabello corto
  eyes(c, { t, iris: '#24160e', look: 0.3, brow: '#1a120e', browY: -6, browTilt: 0.04 });
  c.fillStyle = 'rgba(30,18,12,.55)'; c.beginPath(); c.ellipse(50, 63, 8, 3.2, 0, 0, Math.PI); c.fill();                                                          // barba de unos días
  mouth(c, { talk, t, lip: '#6e3528', w: 4, smile: 0.75 });
  c.fillStyle = '#2350a8'; c.beginPath(); c.ellipse(50, 30, 18.5, 9, 0, Math.PI, 0); c.fill(); c.fillRect(31.5, 29, 37, 3.6); c.fillStyle = '#1a3d86'; rr(c, 58, 27.5, 16, 3.2, 1.4); c.fill();   // gorra hacia atrás
  rim(c, col); frame(c, col, 'RED MANTIS · TÉC.', t);
}
function narrator(c, t, talk, col) { backdrop(c, col, t); c.strokeStyle = hex(col, 0.8); c.lineWidth = 2; for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(50, 56, i * 11, -Math.PI * 0.8, -Math.PI * 0.2); c.stroke(); } c.fillStyle = col; c.beginPath(); c.arc(50, 56, 4, 0, TAU); c.fill(); frame(c, col, 'NARRACIÓN', t); }

const DRAW = { R: rita, C: chispa, M: manuel, V: valeria, O: omega, N: narrator, I: ivan };

// c: contexto 2D · who: clave del personaje · s: tamaño en píxeles · t: tiempo (s) · talk: 0..1 si está hablando · col: color del personaje
export function drawPortraitPro(c, who, s, t = 0, talk = 0, col = '#cfe4ff') {
  const f = DRAW[who] || narrator; c.save(); c.clearRect(0, 0, s, s); c.beginPath(); rr(c, 0, 0, s, s, s * 0.1); c.clip(); c.scale(s / 100, s / 100);
  try { f(c, t, talk, col); } finally { c.restore(); }
}
