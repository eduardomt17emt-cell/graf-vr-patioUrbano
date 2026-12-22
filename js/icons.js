// icons.js — íconos de línea (24 × 24) por categoría de mejora (5.2): en las tarjetas HTML (SVG) y en las del visor (canvas, Path2D)
export const ICONS = {
  ARMAS: 'M12 2v5M12 17v5M2 12h5M17 12h5M5 12a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M11 12h2',
  DEFENSA: 'M12 2l8 3v6c0 5-3.4 9.2-8 11-4.6-1.8-8-6-8-11V5zM9 12l2 2 4-4',
  TIEMPO: 'M6 2h12M6 22h12M7 2c0 5 5 6 5 10s-5 5-5 10M17 2c0 5-5 6-5 10s5 5 5 10',
  MOVIMIENTO: 'M3 6l6 6-6 6M11 6l6 6-6 6M19 5v14',
  'FÍSICA': 'M6 3v8a6 6 0 0 0 12 0V3h-4v8a2 2 0 0 1-4 0V3zM6 7h4M14 7h4',
  HABILIDAD: 'M12 2l2.6 6.4L21 9l-5 4.4L17.5 21 12 17.3 6.5 21 8 13.4 3 9l6.4-.6z',
  EXTRA: 'M12 7v10M7 12h10M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0',
  'REPARACIÓN': 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
  MEJORA: 'M12 20V5M5 11l7-7 7 7',
};
export const iconFor = (tag) => ICONS[tag] || null;
export const iconSVG = (tag, cls = 'uico') => { const d = iconFor(tag); return d ? `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` : ''; };
const P2 = {};
// dibuja el ícono en un canvas 2D: (x, y) = esquina, s = lado en píxeles
export function drawIcon(c, tag, x, y, s, col, lw = 1.8) {
  const d = iconFor(tag); if (!d || typeof Path2D === 'undefined') return;
  const p = P2[tag] || (P2[tag] = new Path2D(d));
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(p); c.restore();
}
