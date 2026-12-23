// atmos.js — ambiente: hora del día (atardecer → noche → noche cerrada → madrugada), clima (lluvia, niebla, tormenta),
// apagón (con linterna en el arma) y relámpagos. Mezcla suavemente cielo, niebla, luces, ventanas de los edificios y farolas.
// La lluvia son partículas en la GPU (una sola llamada de dibujo) que siguen a la cámara.
import * as THREE from 'three';
import { clamp, damp, lerp, R, TAU } from './util.js';

// preajustes de hora del día: tinte del cielo, resplandor del horizonte, luces, niebla, estrellas y ventanas
const TOD = {
  dusk:  { name: 'ATARDECER', tint: [1.12, 0.9, 0.8], hor: [0.32, 0.13, 0.03], moon: 0.9, warm: 1.45, env: 1.05, fog: [0.16, 0.115, 0.17], fogK: 0.9, stars: 0.3, fac: 0.75, mc: [0.9, 0.72, 0.68], exp: 0.98 },   // 5.2: niebla y cielo del atardecer más oscuros (lavaba todo)
  night: { name: 'NOCHE', tint: [1, 1, 1], hor: [0, 0, 0], moon: 1, warm: 1, env: 1, fog: [0.063, 0.235, 0.424], fogK: 1, stars: 1, fac: 1, mc: [0.66, 0.76, 1], exp: 1 },
  deep:  { name: 'NOCHE CERRADA', tint: [0.52, 0.6, 0.85], hor: [0, 0, 0.02], moon: 0.8, warm: 0.75, env: 0.62, fog: [0.03, 0.1, 0.22], fogK: 1.2, stars: 1.6, fac: 0.7, mc: [0.55, 0.66, 1], exp: 0.84 },
  dawn:  { name: 'MADRUGADA', tint: [1.0, 0.86, 1.03], hor: [0.32, 0.13, 0.24], moon: 0.85, warm: 1.2, env: 1.0, fog: [0.14, 0.105, 0.2], fogK: 0.92, stars: 0.35, fac: 0.5, mc: [0.82, 0.72, 0.92], exp: 0.96 },
  // 5.3: AMANECER del epílogo — horizonte naranja, casi sin estrellas, luz cálida y menos ventanas encendidas
  sunrise: { name: 'AMANECER', tint: [1.3, 1.02, 0.92], hor: [0.55, 0.25, 0.08], moon: 0.75, warm: 1.25, env: 1.1, fog: [0.2, 0.135, 0.15], fogK: 0.85, stars: 0.06, fac: 0.32, mc: [1, 0.8, 0.64], exp: 1.0 },
};
export const todFor = (n) => { const m = ((Math.max(1, n) - 1) % 20) + 1; return m <= 4 ? 'dusk' : m <= 12 ? 'night' : m <= 17 ? 'deep' : 'dawn'; };

export class Atmos {
  constructor(G) {
    this.G = G; const W = G.world, L = W.lights;
    this.base = { exp: G.renderer.toneMappingExposure || 1, moon: L.moon.intensity, warm: L.warm.intensity, fill: L.fillBack.intensity, env: G.scene.environmentIntensity || 1, fogD: G.scene.fog.density, fac: W.facadeMat ? W.facadeMat.emissiveIntensity : 1, pools: W.lampPools ? W.lampPools.material.opacity : 0.55, pud: W.puddles ? W.puddles.material.envMapIntensity : 1.7 };
    this.cur = this.preset('night'); this.want = 'night';
    this.b = 0; this.bT = 0; this.r = 0; this.rT = 0; this.f = 0; this.fT = 0; this.tx = 0; this.txT = 0; this.flash = 0; this.thunderQ = [];
    this._c = new THREE.Color(); this._fog = new THREE.Color();

    /* linterna (en el arma): siempre en la escena con intensidad 0 para no recompilar shaders al encenderla */
    this.spot = new THREE.SpotLight(0xfff1dc, 0, 40, 0.5, 0.6, 1.35); this.spot.castShadow = false; this.spotT = new THREE.Object3D(); this.spot.target = this.spotT; this.mountLight(false);

    /* lluvia: gotas como líneas finas que caen alrededor de la cámara */
    const N = this.NR = 1800, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = 0;
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uA: { value: 0 } },
      vertexShader: `attribute vec4 iSeed; uniform float uT, uA; uniform vec3 uC; varying float vA; varying vec2 vUv;
        void main(){ vec3 box = vec3(34.0, 16.0, 34.0); float sp = 16.0 + iSeed.w * 6.0;
          vec3 p = vec3(iSeed.x * box.x, mod(iSeed.y * box.y - uT * sp, box.y), iSeed.z * box.z);
          p.xz = mod(p.xz - uC.xz + box.xz * 0.5, box.xz) - box.xz * 0.5 + uC.xz; p.x += p.y * 0.12;
          vec4 mv = viewMatrix * vec4(p, 1.0); vec4 mv2 = viewMatrix * vec4(p + vec3(0.06, 0.55, 0.0), 1.0); vec2 dir = normalize(mv2.xy - mv.xy + 1e-5);
          float wd = 0.01 + 0.0024 * max(0.0, -mv.z);                                   // más gruesa a lo lejos: nunca menos de ~1.5 píxeles
          // perpendicular hacia este lado: así el cuadro no queda de espaldas (antes se descartaba y la lluvia no se veía)
          mv.xy += vec2(dir.y, -dir.x) * position.x * wd + dir * (position.y + 0.5) * 0.55; vUv = position.xy + 0.5; vA = uA * (0.35 + 0.65 * iSeed.w) * smoothstep(0.0, 1.5, p.y) * (0.012 / wd + 0.35);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; varying vec2 vUv; void main(){ float a = (1.0 - abs(vUv.x * 2.0 - 1.0)) * vUv.y; gl_FragColor = vec4(vec3(0.62, 0.72, 0.92) * a * vA * 0.7, 1.0); }',
    });
    this.rain = new THREE.Mesh(g, this.rainMat); this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.visible = false; G.scene.add(this.rain);

    /* ondas de lluvia en los charcos ("brillo falso" barato: una sola capa aditiva con la máscara de los charcos) */
    const Pd = W.puddles; if (Pd) {
      this.ripMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, uniforms: { uMask: { value: Pd.material.alphaMap }, uT: { value: 0 }, uA: { value: 0 } },
        vertexShader: 'varying vec2 vUv; varying vec2 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec2 vUv; varying vec2 vW; uniform sampler2D uMask; uniform float uT, uA;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){ float m = texture2D(uMask, vUv).g, acc = 0.0;
            for (int k = 0; k < 2; k++) { float s = 0.9 + float(k) * 0.37; vec2 q = vW / s + float(k) * 7.3, c = floor(q), f = fract(q) - 0.5; float r = h(c + float(k)), ph = fract(uT * (0.8 + r * 0.6) + r * 9.0); vec2 o = vec2(h(c + 3.1), h(c + 5.7)) - 0.5; float d = length(f - o * 0.6); acc += smoothstep(0.04, 0.0, abs(d - ph * 0.42)) * (1.0 - ph); }
            gl_FragColor = vec4(vec3(0.55, 0.65, 0.85) * acc * (0.18 + 0.82 * m) * uA, 1.0); }`,
      });
      const rip = new THREE.Mesh(Pd.geometry, this.ripMat); rip.position.copy(Pd.position); rip.position.y += 0.003; rip.renderOrder = 3; rip.visible = false; rip.frustumCulled = false; W.group.add(rip); W.ripples = rip;
    }
  }
  preset(k) { const p = TOD[k]; return { tint: [...p.tint], hor: [...p.hor], moon: p.moon, warm: p.warm, env: p.env, fog: [...p.fog], fogK: p.fogK, stars: p.stars, fac: p.fac, mc: [...p.mc], exp: p.exp }; }
  // la linterna va en la cámara (PC) o en la mano dominante (VR)
  mountLight(vr) {
    const G = this.G; let par = G.camera; if (vr) { const o = G.input.map[G.settings.lefty ? 'left' : 'right']; if (o >= 0) par = G.input.ctrl[o]; }
    if (this.spot.parent === par) return; for (const o of [this.spot, this.spotT]) o.parent && o.parent.remove(o);
    par.add(this.spot, this.spotT); this.spot.position.set(0, vr ? 0.02 : 0, vr ? -0.42 : -0.6); this.spotT.position.set(0, -0.5, -10);     // delante del arma: ilumina la escena, no la propia arma
  }

  /* ───── órdenes ───── */
  setTime(k) { if (TOD[k]) this.want = k; }
  snapTime(k) { if (TOD[k]) { this.want = k; this.cur = this.preset(k); } }                       // 5.3: sin transición (al empezar un capítulo)
  todName() { return TOD[this.want].name; }
  setBlackout(on) { this.bT = on ? 1 : 0; }
  setRain(v) { this.rT = clamp(v, 0, 1); }
  setFog(v) { this.fT = clamp(v, 0, 1); }
  setToxic(v) { this.txT = clamp(v, 0, 1); }
  clearWeather() { this.bT = 0; this.rT = 0; this.fT = 0; this.txT = 0; }
  reset() { this.clearWeather(); this.b = this.r = this.f = this.tx = 0; this.flash = 0; this.thunderQ.length = 0; this.want = 'night'; this.cur = this.preset('night'); this.G.audio.rain(0); }
  // relámpago: destello del cielo y de las luces; el trueno llega después según la distancia
  lightning(dist = 30, big = true) {
    // REDUCIR DESTELLOS: relámpago tenue y sin parpadeo (el trueno suena igual)
    const k = this.G.settings.calm ? 0.22 : 1; this.flash = Math.max(this.flash, (big ? 1 : 0.6) * k); this.flick = k < 1 ? 0 : 0.22; this.thunderQ.push({ t: clamp(dist / 340, 0.05, 1.6), v: big ? 1 : 0.6 });
  }

  update(dt, t) {
    const G = this.G, W = G.world, L = W.lights, S = W.sky.uniforms, q = G.settings, vr = G.renderer.xr.isPresenting;
    // mezcla hacia la hora del día deseada (lenta)
    const P = TOD[this.want], k = 1 - Math.exp(-0.5 * dt), C = this.cur;
    for (let i = 0; i < 3; i++) { C.tint[i] = lerp(C.tint[i], P.tint[i], k); C.hor[i] = lerp(C.hor[i], P.hor[i], k); C.fog[i] = lerp(C.fog[i], P.fog[i], k); C.mc[i] = lerp(C.mc[i], P.mc[i], k); }
    for (const key of ['moon', 'warm', 'env', 'fogK', 'stars', 'fac', 'exp']) C[key] = lerp(C[key], P[key], k);
    G.renderer.toneMappingExposure = this.base.exp * C.exp * (G.settings.bright || 1);                                    // la noche cerrada es más oscura, el atardecer un poco más claro
    const bt = Math.max(this.bT, G.mods && G.mods.has('dark') && G.state !== 'menu' ? 1 : 0);   // 5.4: modificador OSCURIDAD: apagón toda la partida
    this.b = damp(this.b, bt, bt > this.b ? 1.4 : 0.9, dt); this.r = damp(this.r, this.rT, 0.6, dt); this.f = damp(this.f, this.fT, 0.5, dt); this.tx = damp(this.tx, this.txT, 0.45, dt);
    this.flash = Math.max(0, this.flash - dt * 2.6); if (this.flick > 0) this.flick -= dt;
    const fl = this.flash * (this.flick > 0 && this.flick < 0.12 ? 0.35 : 1);
    for (let i = this.thunderQ.length - 1; i >= 0; i--) { const th = this.thunderQ[i]; th.t -= dt; if (th.t <= 0) { this.thunderQ.splice(i, 1); G.audio.play('thunder', { vol: th.v }); G.input.hapticBoth(0.25 * th.v, 160); } }
    const b = this.b, r = this.r, f = this.f, dark = lerp(1, 0.22, b) * lerp(1, 0.62, r);
    // cielo
    S.uTint.value.setRGB(C.tint[0] * dark, C.tint[1] * dark, C.tint[2] * dark * lerp(1, 1.08, r)); const sg = W.skyGlow || [0, 0, 0], kh = (1 - b) * (1 - r * 0.7);   // (el tianguis tiñe el horizonte con sus luces; en el apagón se apaga)
    S.uHorizon.value.setRGB((C.hor[0] + sg[0] * 0.6) * kh, (C.hor[1] + sg[1] * 0.6) * kh, (C.hor[2] + sg[2] * 0.6) * kh);   // 5.2: resplandor del horizonte más bajo (lavaba la base de los edificios)
    S.uStars.value = clamp(C.stars * lerp(1, 1.5, b) * (1 - r * 0.85) * (1 - f * 0.6), 0, 1.6); S.uFlash.value = fl * 0.9; S.uGray.value = clamp(r * 0.62 + f * 0.35, 0, 0.8);
    // luces
    L.moon.intensity = this.base.moon * C.moon * lerp(1, 0.2, b) * lerp(1, 0.55, r) + fl * 1.5; L.moon.color.setRGB(C.mc[0] + fl * 0.3, C.mc[1] + fl * 0.2, C.mc[2]);   // 5.2: relámpago menos cegador
    L.warm.intensity = this.base.warm * C.warm * lerp(1, 0.08, b) * lerp(1, 0.7, r); L.fillBack.intensity = this.base.fill * lerp(1, 0.45, b) + fl * 0.4;
    G.scene.environmentIntensity = this.base.env * C.env * lerp(1, 0.3, b) * lerp(1, 0.75, r) + fl * 0.5;
    // niebla (la tormenta y la niebla bajan la visibilidad)
    this._fog.setRGB(C.fog[0], C.fog[1], C.fog[2]).multiplyScalar(lerp(1, 0.38, b)).lerp(this._c.setRGB(0.32, 0.36, 0.44), f * 0.55).lerp(this._c.setRGB(0.2, 0.36, 0.08), this.tx * 0.8); if (G.scene.fog) G.scene.fog.color.copy(this._fog).lerp(this._c.setRGB(0.6, 0.66, 0.85), fl * 0.25);
    if (G.scene.fog) G.scene.fog.density = this.base.fogD * C.fogK * lerp(1, 1.2, b) * lerp(1, 1.55, r) * lerp(1, 2.6, f) * lerp(1, 2.3, this.tx);
    // ciudad: ventanas y farolas (en el apagón se apagan con parpadeo)
    if (W.facadeMat) W.facadeMat.emissiveIntensity = this.base.fac * C.fac * lerp(1, 0.04, b);
    if (W.glow) W.glow.mat.uniforms.uK.value = 0.5 * lerp(1, 0.3, b);                     // 5.2: en el apagón también se apagan los halos de las farolas
    const flk = b > 0.04 && b < 0.9 && !q.calm ? (Math.random() < 0.35 ? 0.15 : 1) : 1, lamp = (1 - b) * flk;
    if (W.lampGlow) for (const [i, a] of W.lampGlow) W.glow.setAlpha(i, a * lamp);
    if (W.lampPools) W.lampPools.material.opacity = this.base.pools * lamp;
    if (W.mothsU) W.mothsU.uOn.value = lamp * (1 - r * 0.8);                   // las polillas se esconden con la lluvia
    if (W.puddles) W.puddles.material.envMapIntensity = this.base.pud * (1 + r * 0.6) * (q.reflections === false ? 0.2 : 1);
    G.enemies.glowBoost = 1 + 0.45 * b;                                                       // 5.2: antes 1.8× (los ojos se volvían bolas de luz)
    if (G.enemies.rim) G.enemies.rim.value.setRGB(0.13, 0.2, 0.36).multiplyScalar((1 + 0.9 * b) * (1 + fl * 2));   // contorno de los enemigos: más marcado en el apagón y con el relámpago
    // linterna
    if (G.state !== 'menu') this.mountLight(vr);
    this.spot.intensity = b * 15 * (G.state === 'menu' ? 0 : 1);   // 5.2: linterna del apagón a la mitad (de cerca dejaba blancos a los enemigos)
    // lluvia (partículas + salpicaduras + sonido)
    const rainOn = r > 0.02 && q.weather !== false && !G.mr;
    this.rain.visible = rainOn; if (rainOn) { const geo = this.rain.geometry, pk = q.particles === 'low' ? 0.35 : q.particles === 'mid' ? 0.65 : 1; geo.instanceCount = Math.round(this.NR * clamp(r, 0, 1) * pk); this.rainMat.uniforms.uT.value = t; this.rainMat.uniforms.uC.value.copy(G.head); this.rainMat.uniforms.uA.value = 0.6 + 0.4 * r;
      if (G.state === 'playing' && Math.random() < dt * 30 * r * pk) { const a = Math.random() * TAU, d = R.range(1.2, 9); G.fx.add.emit(G.head.x + Math.cos(a) * d, 0.04, G.head.z + Math.sin(a) * d, 0, 0, 0, 0.35, 0.05, 0.28, 0.6, 0.7, 0.9, 0.5, 0, 0, 2); } }
    G.audio.rain(rainOn ? r : 0);
    if (W.ripples) { W.ripples.visible = rainOn && q.reflections !== false; if (W.ripples.visible) { this.ripMat.uniforms.uT.value = t; this.ripMat.uniforms.uA.value = 0.9 * r; } }
  }
}
