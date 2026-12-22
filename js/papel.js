// papel.js — papel picado (5.2): textura de recortes dibujada en un canvas y un vaivén suave con el viento
// La textura es una máscara (blanco = papel, negro = recorte) que se usa como alphaMap con alphaTest:
// así cada banderita tiene orilla de picos, flecos, rombos y una flor calada, sin ordenar transparencias.
import * as THREE from 'three';

let tex = null;
export function papelTex() {
  if (tex) return tex;
  const W = 128, H = 160, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, 146);                                   // la hoja (arriba queda el doblez del cordón)
  for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(8 + i * 16, 146, 8, 0, Math.PI); x.fill(); }   // orilla de abajo en ondas
  x.fillStyle = '#000';
  const dia = (cx, cy, rx, ry) => { x.beginPath(); x.moveTo(cx, cy - ry); x.lineTo(cx + rx, cy); x.lineTo(cx, cy + ry); x.lineTo(cx - rx, cy); x.closePath(); x.fill(); };
  for (let i = 0; i < 7; i++) dia(14 + i * 16.7, 20, 5, 6);                          // fila de rombos bajo el doblez
  for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(22 + i * 16.8, 34, 2.4, 0, Math.PI * 2); x.fill(); }
  // flor calada al centro: 8 pétalos y un anillo, con el botón entero
  const cx = W / 2, cy = 78;
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; x.save(); x.translate(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19); x.rotate(a); x.beginPath(); x.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
  x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, 9, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#000'; x.beginPath(); x.arc(cx, cy, 4, 0, Math.PI * 2); x.fill();
  // esquinas: hojitas y triángulos
  for (const [px, py, s] of [[16, 52, 1], [W - 16, 52, -1], [16, 106, 1], [W - 16, 106, -1]]) {
    x.beginPath(); x.moveTo(px, py - 9); x.lineTo(px + 8 * s, py); x.lineTo(px, py + 9); x.closePath(); x.fill();
    x.beginPath(); x.ellipse(px + 14 * s, py, 3, 6, 0.5 * s, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 9; i++) x.fillRect(10 + i * 13.5, 118, 3, 16);                // flecos
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
  return tex;
}

// vaivén con el viento: la orilla de abajo se mueve más que el doblez (h = alto del plano en metros)
export function papelSway(mat, h, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = U;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 1.3;
      #else
        float ph = 0.0;
      #endif
      float lo = clamp((${(h / 2).toFixed(3)} - position.y) / ${h.toFixed(3)}, 0.0, 1.0);
      transformed.z += (sin(uWind * 2.1 + ph) * 0.6 + sin(uWind * 3.7 + ph * 1.9) * 0.4) * 0.06 * lo;`);
    // el brillo propio toma el color de cada banderita (papel de china a contraluz), no blanco
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n#endif');
  };
  mat.customProgramCacheKey = () => 'papel' + h;
  return mat;
}
