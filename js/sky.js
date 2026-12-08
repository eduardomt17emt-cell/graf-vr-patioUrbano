// sky.js — "techo" del escenario: cúpula con la foto 360° de la hora azul + estrellas + luna.
// Es un shader propio (una sola llamada de dibujo). La foto ya viene con el tono (ACES) horneado,
// así que la cúpula NO se vuelve a tonemapear (toneMapped:false).
import * as THREE from 'three';

const VERT = /* glsl */`
  varying vec3 vDir;
  void main(){
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FRAG = /* glsl */`
  precision highp float;
  varying vec3 vDir;
  uniform sampler2D uMap, uMoonMap;
  uniform float uYaw, uTime, uStars, uMask, uFlash;
  uniform vec3 uMoonDir, uTint, uHorizon;
  uniform float uGray;
  const float PI = 3.14159265359;

  vec3 rotY(vec3 d, float a){ float c = cos(a), s = sin(a); return vec3(c*d.x + s*d.z, d.y, -s*d.x + c*d.z); }
  float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }

  float starLayer(vec3 d, float scale, float density, float size){
    vec3 p = d * scale, ip = floor(p), fp = fract(p) - 0.5;
    float h = h31(ip);
    if (h < density) return 0.0;
    vec3 off = (vec3(h31(ip + 1.7), h31(ip + 3.1), h31(ip + 5.3)) - 0.5) * 0.74;
    float dist = length(fp - off);
    float r = size * (0.55 + 0.9 * h31(ip + 9.2));
    float fw = fwidth(dist) * 0.9 + 1e-4;
    float tw = 0.72 + 0.28 * sin(uTime * (1.5 + h * 7.0) + h * 61.0);
    return smoothstep(r + fw, r - fw, dist) * tw * (0.35 + 0.65 * h31(ip + 11.3));
  }

  void main(){
    vec3 d = normalize(vDir);
    vec3 dr = rotY(d, -uYaw);
    vec2 uvA = vec2(atan(dr.z, dr.x) / (2.0 * PI) + 0.5, asin(clamp(dr.y, -1.0, 1.0)) / PI + 0.5);
    vec2 uvB = vec2(fract(uvA.x + 0.5), uvA.y);                       // alternativa sin costura para las derivadas
    vec2 dx = dFdx(uvA), dy = dFdy(uvA);
    if (fwidth(uvB.x) < fwidth(uvA.x)) { dx = dFdx(uvB); dy = dFdy(uvB); }
    vec3 col = textureGrad(uMap, uvA, dx, dy).rgb * uTint;           // lineal (la GPU decodifica sRGB) · uTint: hora del día / apagón / tormenta
    col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(0.85, 0.92, 1.05), uGray);   // lluvia y niebla: cielo nublado, más gris
    col += uHorizon * (pow(1.0 - clamp(abs(d.y + 0.02) * 1.45, 0.0, 1.0), 1.7) + 0.2 * (1.0 - clamp(d.y, 0.0, 1.0)));  // resplandor del horizonte (atardecer / madrugada); tiñe también el cielo alto que se ve entre los edificios

    // estrellas: solo en el cielo alto y oscuro
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float vis = smoothstep(0.03, 0.42, d.y) * (1.0 - smoothstep(0.02, 0.14, lum)) * uStars;
    if (vis > 0.001) {
      float s = starLayer(d, 55.0, 0.86, 0.07) + starLayer(d, 105.0, 0.90, 0.09) * 0.8 + starLayer(d, 24.0, 0.93, 0.05) * 1.6;
      vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.92, 0.8), h31(floor(d * 55.0) + 4.0));
      col += tint * s * 1.5 * vis;
    }

    // luna (disco con textura de cráteres + halo)
    float md = dot(d, uMoonDir);
    float rad = 0.058;                                                 // radio angular (rad): grande y estilizada
    float cr = cos(rad);
    if (md > cos(rad * 6.0)) {
      vec3 up = abs(uMoonDir.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
      vec3 rt = normalize(cross(up, uMoonDir)), up2 = cross(uMoonDir, rt);
      vec2 loc = vec2(dot(d, rt), dot(d, up2)) / sin(rad);
      float dd = length(loc);
      float halo = pow(max(0.0, (md - cos(rad * 6.0)) / (1.0 - cos(rad * 6.0))), 2.6);
      col += vec3(0.30, 0.42, 0.72) * halo * 0.55 + vec3(0.55, 0.65, 0.95) * pow(max(0.0, (md - cos(rad * 2.2)) / (1.0 - cos(rad * 2.2))), 3.0) * 0.55;
      if (dd < 1.0) {
        vec4 m = texture2D(uMoonMap, vec2(loc.x * 0.5 + 0.5, loc.y * 0.5 + 0.5));
        float edge = smoothstep(1.0, 0.94, dd);
        col = mix(col, m.rgb * vec3(1.55, 1.55, 1.5), edge * m.a);
      }
    }
    col += vec3(0.55, 0.62, 0.95) * uFlash * (0.35 + 0.65 * smoothstep(-0.05, 0.5, d.y));          // relámpago
    gl_FragColor = vec4(col, uMask);
    #include <colorspace_fragment>
  }`;

export function createSky(skyTex, moonTex, moonDir, yaw) {
  const uniforms = {
    uMap: { value: skyTex }, uMoonMap: { value: moonTex }, uYaw: { value: yaw }, uTime: { value: 0 },
    uStars: { value: 1.0 }, uMoonDir: { value: moonDir.clone().normalize() }, uMask: { value: 1.0 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uHorizon: { value: new THREE.Color(0, 0, 0) }, uFlash: { value: 0 }, uGray: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 56, 36), mat);
  mesh.name = 'techo_cielo'; mesh.frustumCulled = false; mesh.renderOrder = -1000;
  return { mesh, uniforms };
}
