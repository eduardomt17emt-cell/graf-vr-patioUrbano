// streaks.js — estelas luminosas (balas de plasma, rayos, láser): cintas que siempre miran a la cámara, con UNA sola llamada de dibujo.
// Cada cinta va del punto A (cola) al punto B (cabeza) y tiene ancho en METROS (se ve igual en pantalla y en las dos lentes del Quest 3).
// Tipos: 0 = cometa (cola delgada y cabeza brillante), 1 = rayo/láser (brillo parejo con puntas suaves), 2 = cinta continua (tentáculos).
import * as THREE from 'three';

const VERT = /* glsl */`
  attribute vec3 iA; attribute vec3 iB; attribute vec4 iCol; attribute vec4 iPar;       // iPar: x = medio ancho (m), y = tipo, z = potencia, w = reservado
  uniform float uMinW;
  varying float vX; varying float vS; varying float vK; varying vec4 vCol; varying float vType; varying float vPow;
  void main(){
    float hw = max(iPar.x, length((viewMatrix * vec4((iA + iB) * 0.5, 1.0)).xyz) * uMinW);          // ancho mínimo en pantalla: de lejos no desaparecen
    vec3 d = iB - iA; float len = max(length(d), 1e-4); vec3 dn = d / len;
    float ext = hw * 1.1, total = len + 2.0 * ext, u = position.y + 0.5;                 // u: 0 = punta de la cola, 1 = punta de la cabeza
    vec3 P = iA - dn * ext + dn * total * u;
    vec4 mv = viewMatrix * vec4(P, 1.0);
    vec3 dv = (viewMatrix * vec4(dn, 0.0)).xyz;
    vec3 side = cross(dv, mv.xyz); float sl = length(side); side = sl > 1e-5 ? side / sl : vec3(1.0, 0.0, 0.0);
    float s = (u * total - ext) / len;                                                    // 0 = cola, 1 = cabeza (fuera de 0..1 = puntas redondeadas)
    float taper = iPar.y < 0.5 ? mix(0.22, 1.0, pow(clamp(s, 0.0, 1.0), 0.7)) : 1.0;
    mv.xyz += side * position.x * 2.0 * hw * taper;
    // comodidad en VR: si la cinta pasa pegada a los ojos se atenúa
    float near = smoothstep(0.25, 2.5, length(mv.xyz));   // 5.2: atenuación cerca de los ojos hasta 2.5 m (los láseres de aviso cegaban en VR)
    vCol = vec4(iCol.rgb, iCol.a * mix(0.10, 1.0, near)); vX = position.x * 2.0; vS = s; vK = len / hw; vType = iPar.y; vPow = iPar.z;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  varying float vX; varying float vS; varying float vK; varying vec4 vCol; varying float vType; varying float vPow;
  void main(){
    float over = max(max(-vS, vS - 1.0), 0.0) * vK;                       // distancia más allá de las puntas, en medios anchos
    float r = length(vec2(vX, over));
    if (r > 1.0) discard;
    float core = exp(-r * r * 6.0), halo = exp(-r * r * 1.7) * 0.5;
    float s = clamp(vS, 0.0, 1.0);
    float along = vType < 0.5 ? pow(s, vPow) : (vType < 1.5 ? smoothstep(0.0, 0.1, vS) * (1.0 - smoothstep(0.9, 1.0, vS)) : 1.0);
    float hot = vType < 0.5 ? pow(s, 5.0) : 0.1;
    vec3 col = vCol.rgb * (halo + core) * along + vec3(1.0) * core * core * hot * 0.9 * along;
    gl_FragColor = vec4(col * vCol.a, 1.0);
  }`;

export class Streaks {
  constructor(max, { renderOrder = 17, depthTest = true, minW = 0.0030 } = {}) {
    this.max = max; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    this.A = mk(3); this.B = mk(3); this.col = mk(4); this.par = mk(4);
    g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.setAttribute('iCol', this.col); g.setAttribute('iPar', this.par);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uMinW: { value: minW } }, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder; this.geo = g;
  }
  clear() { this.n = 0; }
  // media anchura en metros; tipo 0 = cometa, 1 = rayo; pot = qué tan rápido sube el brillo hacia la cabeza (cometa)
  add(ax, ay, az, bx, by, bz, hw, r, g, b, a = 1, type = 0, pot = 2.0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.A.setXYZ(i, ax, ay, az); this.B.setXYZ(i, bx, by, bz); this.col.setXYZW(i, r, g, b, a); this.par.setXYZW(i, hw, type, pot, 0);
  }
  flush() {
    this.geo.instanceCount = this.n;
    this.A.needsUpdate = this.B.needsUpdate = this.col.needsUpdate = this.par.needsUpdate = true;
  }
}
