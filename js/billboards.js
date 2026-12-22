// billboards.js — destellos/halos/chispas con UNA sola llamada de dibujo.
// Cada instancia es un cuadrado que mira siempre a la cámara y tiene tamaño en METROS
// (no en píxeles), así se ve igual en pantalla y en las dos lentes del Quest 3.
import * as THREE from 'three';

const VERT = /* glsl */`
  attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iPar;   // iPar: x=tamaño, y=fase, z=parpadeo(Hz), w=tipo
  uniform float uTime; varying vec2 vUv; varying vec4 vCol; varying float vType;
  void main(){
    vUv = position.xy * 2.0;
    float blink = iPar.z > 0.0 ? 0.35 + 0.65 * step(0.5, fract(uTime * iPar.z + iPar.y)) : 1.0;
    float pulse = iPar.z < 0.0 ? 0.75 + 0.25 * sin(uTime * -iPar.z * 6.2831 + iPar.y * 6.2831) : 1.0;
    vCol = vec4(iCol.rgb, iCol.a * blink * pulse); vType = iPar.w;
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    float s = iPar.x * (iPar.z < 0.0 ? (0.9 + 0.1 * pulse) : 1.0);
    // comodidad en VR: si un destello enorme está pegado a la cámara se atenúa (evita pantallas blancas)
    vCol.a *= mix(0.12, 1.0, smoothstep(0.1 * s, 0.75 * s, length(mv.xyz)));
    mv.xy += position.xy * 2.0 * s;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  uniform float uK; varying vec2 vUv; varying vec4 vCol; varying float vType;
  void main(){
    float d = length(vUv); if (d > 1.0) discard;
    float a;
    if (vType < 0.5)       a = pow(1.0 - d, 2.2);                                              // brillo suave
    else if (vType < 1.5)  a = smoothstep(1.0, 0.0, d) * 0.9;                                  // punto nítido
    else if (vType < 2.5)  { float r = abs(d - 0.72); a = smoothstep(0.22, 0.0, r); }          // anillo
    else                   { a = pow(1.0 - d, 1.4) * (0.35 + 0.65 * smoothstep(0.6, 0.0, abs(vUv.x * vUv.y) * 18.0)); } // destello con cruz
    #ifdef NORMALBLEND
      gl_FragColor = vec4(vCol.rgb, a * vCol.a * uK);
    #else
      gl_FragColor = vec4(vCol.rgb * a * vCol.a * uK, 1.0);
    #endif
  }`;

export class Billboards {
  constructor(max, { renderOrder = 10, depthTest = true, normal = false } = {}) {
    this.max = max; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.par = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.pos); g.setAttribute('iCol', this.col); g.setAttribute('iPar', this.par);
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: 0 }, uK: { value: 1 } },   // uK: intensidad de todo el grupo (5.2: los halos se bajaron, saturaban la imagen)
      transparent: true, depthWrite: false, depthTest, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false,
      defines: normal ? { NORMALBLEND: 1 } : {},
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder;
    this.geo = g;
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
  // devuelve el índice de la instancia (para cambiarla luego con set())
  add(x, y, z, size, r, g, b, a = 1, type = 0, phase = 0, blink = 0) {
    if (this.n >= this.max) return -1;
    const i = this.n++; this.set(i, x, y, z, size, r, g, b, a, type, phase, blink);
    this.geo.instanceCount = this.n; return i;
  }
  set(i, x, y, z, size, r, g, b, a = 1, type = 0, phase = 0, blink = 0) {
    this.pos.setXYZ(i, x, y, z); this.col.setXYZW(i, r, g, b, a); this.par.setXYZW(i, size, phase, blink, type);
    this.pos.needsUpdate = this.col.needsUpdate = this.par.needsUpdate = true;
  }
  setAlpha(i, a) { this.col.setW(i, a); this.col.needsUpdate = true; }
  setPos(i, x, y, z) { this.pos.setXYZ(i, x, y, z); this.pos.needsUpdate = true; }
  update(t) { this.mat.uniforms.uTime.value = t; }
}
