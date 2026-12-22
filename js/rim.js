// rim.js — luz de contorno (fresnel) para materiales estándar (5.2)
// Suma al brillo propio un color que crece en las orillas de la pieza (donde la superficie mira de lado a la cámara):
// la silueta se separa del fondo oscuro sin subir el brillo de toda la pieza. U = { value: THREE.Color } compartido.
export function addRim(mat, U, key, k = 1.6) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = U;
    sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n\t{ float fr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); totalEmissiveRadiance += uRim * (fr * fr * fr) * ${k.toFixed(2)}; }`);
  };
  mat.customProgramCacheKey = () => 'rim-' + key;
  return mat;
}
