// fx.js — efectos visuales: chispas, explosiones, estelas luminosas, anillos, textos flotantes, luces de destello
import * as THREE from 'three';
import { Billboards } from './billboards.js';
import { Streaks } from './streaks.js';
import { clamp, lerp, TAU, R, GRAV } from './util.js';

class Particles {
  constructor(bb, max) {
    this.bb = bb; this.max = max; this.cursor = 0;
    const f = () => new Float32Array(max);
    this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.vz = f(); this.life = f(); this.maxLife = f();
    this.s0 = f(); this.s1 = f(); this.r = f(); this.g = f(); this.b = f(); this.a = f(); this.grav = f(); this.drag = f(); this.type = f();
    this.alive = new Uint8Array(max);
    for (let i = 0; i < max; i++) bb.add(0, -200, 0, 0, 0, 0, 0, 0, 0);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, grav = 0, drag = 0, type = 0) {
    let i = -1;
    for (let k = 0; k < this.max; k++) { const j = (this.cursor + k) % this.max; if (!this.alive[j]) { i = j; break; } }
    if (i < 0) i = this.cursor;                        // todo ocupado: reemplaza el más viejo
    this.cursor = (i + 1) % this.max; this.alive[i] = 1;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.r[i] = r; this.g[i] = g; this.b[i] = b; this.a[i] = a;
    this.grav[i] = grav; this.drag[i] = drag; this.type[i] = type;
    return i;
  }
  update(dt) {
    const bb = this.bb;
    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alive[i] = 0; bb.set(i, 0, -200, 0, 0, 0, 0, 0, 0, 0); continue; }
      const k = 1 - Math.exp(-this.drag[i] * dt);
      this.vx[i] -= this.vx[i] * k; this.vy[i] = this.vy[i] - this.vy[i] * k - this.grav[i] * (this.grav[i] > 0 ? GRAV.k : 1) * dt; this.vz[i] -= this.vz[i] * k;
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      if (this.y[i] < 0.02 && this.grav[i] > 0) { this.y[i] = 0.02; this.vy[i] *= -0.35; this.vx[i] *= 0.6; this.vz[i] *= 0.6; }
      const t = 1 - this.life[i] / this.maxLife[i];
      bb.set(i, this.x[i], this.y[i], this.z[i], lerp(this.s0[i], this.s1[i], t), this.r[i], this.g[i], this.b[i], this.a[i] * Math.pow(1 - t, 1.3), this.type[i], 0, 0);
    }
  }
}


// Escombros: pedacitos que salen volando en explosiones (un solo InstancedMesh). Las brasas nacen al rojo vivo y se enfrían; los trozos oscuros apenas brillan.
class Debris {
  constructor(scene, max) {
    this.max = max; this.n = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), max);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, new THREE.Color()); scene.add(this.mesh);
    const f = (k) => new Float32Array(max * k); this.p = f(3); this.v = f(3); this.r = f(3); this.s = f(3); this.life = f(1); this.size = f(1); this.age = f(1); this.heatT = f(1); this.hot = f(3); this.cold = f(3);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, size, hot, cold, life, heatT = 0.6) {
    const i = this.n < this.max ? this.n++ : (Math.random() * this.max) | 0, a = i * 3;
    this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz;
    this.r[a] = Math.random() * 6; this.r[a + 1] = Math.random() * 6; this.r[a + 2] = Math.random() * 6; this.s[a] = R.range(-9, 9); this.s[a + 1] = R.range(-9, 9); this.s[a + 2] = R.range(-9, 9);
    this.life[i] = life; this.size[i] = size; this.age[i] = 0; this.heatT[i] = heatT; for (let k = 0; k < 3; k++) { this.hot[a + k] = hot[k]; this.cold[a + k] = cold[k]; }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const a = i * 3; this.life[i] -= dt; this.age[i] += dt;
      if (this.life[i] <= 0) {
        const l = --this.n;
        if (i < l) { const b = l * 3; for (let k = 0; k < 3; k++) { this.p[a + k] = this.p[b + k]; this.v[a + k] = this.v[b + k]; this.r[a + k] = this.r[b + k]; this.s[a + k] = this.s[b + k]; this.hot[a + k] = this.hot[b + k]; this.cold[a + k] = this.cold[b + k]; } this.life[i] = this.life[l]; this.size[i] = this.size[l]; this.age[i] = this.age[l]; this.heatT[i] = this.heatT[l]; }
        i--; continue;
      }
      this.v[a + 1] -= 15 * GRAV.k * dt; this.p[a] += this.v[a] * dt; this.p[a + 1] += this.v[a + 1] * dt; this.p[a + 2] += this.v[a + 2] * dt;
      const sz = this.size[i];
      if (this.p[a + 1] < sz * 0.5) { this.p[a + 1] = sz * 0.5; this.v[a + 1] *= -0.38; this.v[a] *= 0.62; this.v[a + 2] *= 0.62; for (let k = 0; k < 3; k++) this.s[a + k] *= 0.55; }
      this.r[a] += this.s[a] * dt; this.r[a + 1] += this.s[a + 1] * dt; this.r[a + 2] += this.s[a + 2] * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const a = i * 3, life = this.life[i], sc = this.size[i] * Math.min(1, life / 0.5), h = Math.max(0, 1 - this.age[i] / this.heatT[i]), hh = h * h;
      this._e.set(this.r[a], this.r[a + 1], this.r[a + 2]); this._q.setFromEuler(this._e);
      this._m.compose(this._p.set(this.p[a], this.p[a + 1], this.p[a + 2]), this._q, this._s.set(sc, sc * 0.6, sc * 1.2)); this.mesh.setMatrixAt(i, this._m);
      this._c.setRGB(this.cold[a] + (this.hot[a] - this.cold[a]) * hh, this.cold[a + 1] + (this.hot[a + 1] - this.cold[a + 1]) * hh, this.cold[a + 2] + (this.hot[a + 2] - this.cold[a + 2]) * hh); this.mesh.setColorAt(i, this._c);
    }
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.n = 0; this.mesh.count = 0; }
}

export class FX {
  constructor(G) {
    this.G = G; const scene = G.scene;
    this.addBB = new Billboards(1100, { renderOrder: 14 });
    this.smokeBB = new Billboards(150, { renderOrder: 13, normal: true });
    scene.add(this.addBB.mesh, this.smokeBB.mesh);
    this.add = new Particles(this.addBB, 1100);
    this.smoke = new Particles(this.smokeBB, 150);
    this.shakeAmt = 0; this.hurt = 0; this.flashV = 0;

    // estelas luminosas (balas en vuelo, esferas enemigas, rayos): una sola llamada de dibujo
    this.streaks = new Streaks(1800, { renderOrder: 17 }); scene.add(this.streaks.mesh);

    this.bm = [];                                                      // rayos/columnas de luz temporales (se dibujan como estelas)
    this.debris = new Debris(scene, 192);

    // ondas de choque sobre el piso
    this.shocks = []; for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
        uniforms: { uP: { value: 0 }, uC: { value: new THREE.Color(1, 0.7, 0.3) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; uniform float uP; uniform vec3 uC;
          void main(){
            float r = length(vUv); if (r > 1.0) discard;
            float d = r - uP, fw = mix(0.045, 0.02, uP);
            float front = exp(-(d * d) / (fw * fw));                                  // borde delantero delgado y brillante
            float trail = d < 0.0 ? exp(d * 7.0) * 0.5 : 0.0;                         // resplandor que queda detrás
            float a = pow(1.0 - uP, 0.9) * smoothstep(0.0, 0.05, uP);
            vec3 col = uC * (front * 2.6 + trail) * a + vec3(1.0) * front * front * 0.9 * a;
            gl_FragColor = vec4(col, 1.0); }`,
      })); m.visible = false; m.renderOrder = 7; m.frustumCulled = false; scene.add(m); this.shocks.push({ m, t: 0, dur: 0.6, active: false });
    }

    // luces de destello (2 fijas)
    this.lightIdx = 0; this.lights = G.world.lights.fx.map((l) => ({ l, t: 0, dur: 0.1, i0: 0 }));

    // textos flotantes
    this.pop = []; for (let i = 0; i < 14; i++) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false, toneMapped: false })); sp.visible = false; sp.renderOrder = 30; scene.add(sp);
      this.pop.push({ sp, cv, tx, t: 0, dur: 1, vy: 0.7, base: 0.5 });
    }

    // marcas de peligro en el piso (telégrafos de ataques)
    this.marks = []; for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
        uniforms: { uP: { value: 0 }, uC: { value: new THREE.Color(1, 0.2, 0.15) }, uT: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; uniform float uP, uT; uniform vec3 uC;
          void main(){ float r = length(vUv); if (r > 1.0) discard; float edge = smoothstep(0.84, 0.94, r) * (1.0 - smoothstep(0.97, 1.0, r));
            float fill = (r < uP ? 0.30 : 0.0) + 0.05; float pulse = 0.75 + 0.25 * sin(uT * 22.0);
            gl_FragColor = vec4(uC * (edge * 1.1 + fill) * pulse, 1.0); }`,
      })); m.visible = false; m.renderOrder = 6; scene.add(m); this.marks.push({ m, t: 0, dur: 1, active: false });
    }
  }

  /* ───── partículas básicas ───── */
  sparks(p, n, { speed = 5, color = [1, 0.7, 0.3], size = 0.07, life = 0.5, grav = 8, dir = null, spread = 1, drag = 1.2, a = 1 } = {}) {
    n = Math.max(1, Math.round(n * (this.G.fxK || 1)));                 // ajuste de partículas (altas / medias / bajas)
    for (let i = 0; i < n; i++) {
      let vx = R.range(-1, 1), vy = R.range(-0.3, 1), vz = R.range(-1, 1);
      if (dir) { vx = dir.x * (1 - spread) + vx * spread; vy = dir.y * (1 - spread) + vy * spread + (spread > 0 ? 0.2 : 0); vz = dir.z * (1 - spread) + vz * spread; }
      const l = Math.hypot(vx, vy, vz) || 1, sp = speed * R.range(0.4, 1);
      this.add.emit(p.x, p.y, p.z, vx / l * sp, vy / l * sp, vz / l * sp, life * R.range(0.6, 1.2), size, size * 0.2, color[0], color[1], color[2], a, grav, drag, 1);
    }
  }
  flare(p, size, color, life = 0.12, type = 3) { let a = 1; if (this.G.settings.calm && size > 2) { size = 2 + (size - 2) * 0.4; a = 0.6; } this.add.emit(p.x, p.y, p.z, 0, 0, 0, life, size, size * 1.15, color[0], color[1], color[2], a, 0, 0, type); }   // REDUCIR DESTELLOS: los fogonazos grandes se achican y atenúan
  ring(p, size0, size1, color, life = 0.45) { this.add.emit(p.x, p.y, p.z, 0, 0, 0, life, size0, size1, color[0], color[1], color[2], 0.9, 0, 0, 2); }
  puff(p, size, life = 1.6, tint = [0.16, 0.17, 0.2], rise = 0.8) { if ((this.G.fxK || 1) < 1 && Math.random() > this.G.fxK + 0.15) return; this.smoke.emit(p.x + R.range(-0.2, 0.2), p.y, p.z + R.range(-0.2, 0.2), R.range(-0.5, 0.5), rise * R.range(0.5, 1), R.range(-0.5, 0.5), life, size * 0.5, size * 1.5, tint[0], tint[1], tint[2], 0.55, 0, 1.2, 0); }

  explosion(p, scale = 1, { color = [1, 0.55, 0.15], shake = 0.5 } = {}) {
    // 5.3: una explosión pegada a la cámara ya no deja la pantalla en blanco (fogonazo, bolas de fuego y luz más tenues de cerca)
    const H = this.G.head, nd = H ? Math.hypot(H.x - p.x, H.y - p.y, H.z - p.z) : 99, nk = Math.min(1, Math.max(0.22, (nd - 0.8) / (4 + 2 * scale))), nf = 0.45 + 0.55 * nk;
    this.flare(p, 7.5 * scale * nf, [nk, 0.85 * nk, 0.55 * nk], 0.16, 0);
    this.flare(p, 5.2 * scale * nf, [nk, 0.9 * nk, 0.7 * nk], 0.12, 3);
    this.ring(p, 0.6 * scale, 8 * scale, [1, 0.62, 0.22], 0.5);
    for (let i = 0; i < 9; i++) this.add.emit(p.x + R.range(-0.4, 0.4) * scale, p.y + R.range(-0.2, 0.5) * scale, p.z + R.range(-0.4, 0.4) * scale, R.range(-2, 2) * scale, R.range(0.5, 3) * scale, R.range(-2, 2) * scale, R.range(0.5, 0.9), 1.4 * scale * nf, 3.4 * scale * nf, color[0] * nf, color[1] * R.range(0.7, 1) * nf, color[2] * nf, 0.8, -0.6, 2.5, 0);
    this.sparks(p, Math.round(34 * Math.min(scale, 2.2)), { speed: 9 * scale, color: [1, 0.72, 0.28], size: 0.1, life: 0.9, grav: 9, spread: 1 });
    // 5.4: de cerca, menos humo y escombros (y el humo se aleja de la cámara) para que no tape la pantalla
    const close = nd < 2.4 + scale; let pp = p; if (close && H) { const ux = p.x - H.x, uz = p.z - H.z, ul = Math.hypot(ux, uz) || 1; pp = { x: p.x + ux / ul * 1.2, y: p.y, z: p.z + uz / ul * 1.2 }; }
    for (let i = 0; i < Math.round((close ? 1.5 : 5) * Math.min(scale, 2)); i++) this.puff(pp, (close ? 1.1 : 2.0) * scale, R.range(1.4, 2.4));
    this.lightFlash(p, [1, 0.6, 0.25], 90 * scale * nk, 0.35);
    if (p.y < 2.6) this.shockwave(p.x, p.z, 5.5 * scale, color[1] > 0.8 ? [0.5, 1, 0.7] : [Math.min(1, color[0] * 1.1), color[1] * 0.9 + 0.1, color[2] * 0.6 + 0.1], 0.35 + 0.28 * Math.min(scale, 2));
    this.chunks(p, Math.round((7 + 9 * Math.min(scale, 2)) * (close ? 0.35 : 1)), scale * (close ? 0.6 : 1), color);
    this.shakeAmt = Math.max(this.shakeAmt, shake); this.G.input.near(p, scale);
  }

  // escombros que salen despedidos: brasas (naranja vivo → ceniza) y trozos oscuros de metal
  chunks(p, n, scale = 1, color = [1, 0.55, 0.15]) {
    n = Math.max(1, Math.round(n * (this.G.fxK || 1)));
    for (let i = 0; i < n; i++) {
      const a = R.range(0, TAU), up = R.range(0.35, 1.0), sp = R.range(3.5, 9) * Math.min(1.4, 0.6 + scale * 0.5), ember = i % 5 < 2, sz = R.range(0.06, 0.16) * (0.8 + 0.3 * scale);
      const vx = Math.cos(a) * sp * (1 - up * 0.4), vy = 4 + up * 8 * Math.min(1.3, scale), vz = Math.sin(a) * sp * (1 - up * 0.4);
      if (ember) this.debris.emit(p.x, Math.max(0.15, p.y), p.z, vx, vy, vz, sz * 0.75, [Math.min(2.2, color[0] * 1.9), color[1] * 1.15, color[2] * 0.5], [0.16, 0.06, 0.03], R.range(0.9, 1.5), R.range(0.45, 0.8));
      else this.debris.emit(p.x, Math.max(0.15, p.y), p.z, vx * 0.85, vy * 0.9, vz * 0.85, sz * 1.25, [0.5 + color[0] * 0.2, 0.3 + color[1] * 0.1, 0.22], [0.1, 0.105, 0.125], R.range(1.1, 1.8), 0.3);
    }
  }

  // onda de choque circular sobre el piso
  shockwave(x, z, radius, color = [1, 0.7, 0.3], dur = 0.6) {
    const e = this.shocks.find((s) => !s.active); if (!e) return;
    e.active = true; e.t = 0; e.dur = dur; e.m.position.set(x, 0.07, z); e.m.scale.set(radius, 1, radius); e.m.material.uniforms.uC.value.setRGB(color[0], color[1], color[2]); e.m.material.uniforms.uP.value = 0; e.m.visible = true;
  }

  /* ───── rayos, columnas de luz y relámpagos (estelas) ───── */
  beam(ax, ay, az, bx, by, bz, hw, color, life = 0.3, type = 1) {
    if (this.bm.length >= 20) this.bm.shift(); this.bm.push({ a: [ax, ay, az], b: [bx, by, bz], hw, c: color, t: 0, life, type });
  }
  // relámpago en zigzag de a a b; se re-sortea unas 18 veces por segundo para que "chisporrotee"
  arc(a, b, hw, color, alpha = 1, segs = 6, jit = 0.3, seed = 0) {
    const k = Math.floor(this.G.rtime * 18) * 7.31 + seed * 13.37, h = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz) || 1;
    let ux = -dz, uy = 0, uz = dx; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;                           // perpendicular horizontal
    const wx = (dy * uz - dz * uy) / len, wy = (dz * ux - dx * uz) / len, wz = (dx * uy - dy * ux) / len;               // perpendicular a las dos
    let px = a.x, py = a.y, pz = a.z; const S = this.streaks;
    for (let i = 1; i <= segs; i++) {
      const f = i / segs, env = i === segs ? 0 : Math.sin(f * Math.PI) * jit * (0.6 + 0.4 * Math.min(1, len / 6)), r1 = (h(k + i * 3.17) - 0.5) * 2 * env, r2 = (h(k + i * 5.71 + 9) - 0.5) * 2 * env;
      const x = a.x + dx * f + ux * r1 + wx * r2, y = a.y + dy * f + wy * r2, z = a.z + dz * f + uz * r1 + wz * r2;
      S.add(px, py, pz, x, y, z, hw, color[0], color[1], color[2], alpha, 2, 1); px = x; py = y; pz = z;
    }
  }

  /* ───── luces ───── */
  lightFlash(p, color, intensity, dur = 0.1) {
    const e = this.lights[this.lightIdx = (this.lightIdx + 1) % this.lights.length];
    if (this.G.settings.calm) intensity *= 0.35; e.l.position.copy(p); e.l.color.setRGB(color[0], color[1], color[2]); e.i0 = intensity; e.t = dur; e.dur = dur; e.l.intensity = intensity;
  }

  /* ───── textos flotantes ───── */
  popup(text, p, color = '#9ff', size = 1) {
    const e = this.pop.find((x) => !x.sp.visible) || this.pop[0];
    const c = e.cv.getContext('2d'); c.clearRect(0, 0, 256, 64); c.font = '900 40px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(3,8,20,0.85)'; c.lineJoin = 'round'; c.strokeText(text, 128, 34); c.fillStyle = color; c.fillText(text, 128, 34);
    e.tx.needsUpdate = true; e.sp.position.copy(p); e.t = 0; e.dur = 1.1; e.base = 0.5 * size; e.sp.visible = true;
  }

  /* ───── marcas de peligro en el piso ───── */
  mark(x, z, radius, dur, color = [1, 0.25, 0.15]) {
    const e = this.marks.find((m) => !m.active); if (!e) return null;
    e.active = true; e.t = 0; e.dur = dur; e.m.position.set(x, 0.035, z); e.m.scale.set(radius, 1, radius); e.m.material.uniforms.uC.value.setRGB(color[0], color[1], color[2]); e.m.visible = true; return e;
  }

  update(dt, time) {
    this.add.update(dt); this.smoke.update(dt); this.addBB.update(time); this.smokeBB.update(time);
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.8); this.hurt = Math.max(0, this.hurt - dt * 1.6); this.flashV = Math.max(0, this.flashV - dt * 3);
    this.debris.update(dt);
    for (const e of this.shocks) { if (!e.active) continue; e.t += dt; e.m.material.uniforms.uP.value = clamp(e.t / e.dur, 0, 1); if (e.t >= e.dur) { e.active = false; e.m.visible = false; } }
    for (let i = this.bm.length - 1; i >= 0; i--) {
      const e = this.bm[i]; e.t += dt; const k = 1 - e.t / e.life; if (k <= 0) { this.bm.splice(i, 1); continue; }
      this.streaks.add(e.a[0], e.a[1], e.a[2], e.b[0], e.b[1], e.b[2], e.hw * (0.35 + 0.65 * k), e.c[0], e.c[1], e.c[2], k, e.type, 1.5);
    }
    this.streaks.flush();
    // luces
    for (const e of this.lights) { if (e.t > 0) { e.t -= dt; e.l.intensity = Math.max(0, e.i0 * (e.t / e.dur)); if (e.t <= 0) { e.l.intensity = 0; e.l.position.y = -50; } } }
    // textos
    for (const e of this.pop) {
      if (!e.sp.visible) continue; e.t += dt; const k = e.t / e.dur;
      if (k >= 1) { e.sp.visible = false; continue; }
      e.sp.position.y += e.vy * dt * (1 - k * 0.6);
      const d = e.sp.position.distanceTo(this.G.head), s = e.base * (1 + d * 0.09);
      e.sp.scale.set(s * 4, s, 1); e.sp.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }
    // marcas
    for (const e of this.marks) {
      if (!e.active) continue; e.t += dt; const u = e.m.material.uniforms; u.uP.value = clamp(e.t / e.dur, 0, 1); u.uT.value = time;
      if (e.t >= e.dur + 0.05) { e.active = false; e.m.visible = false; }
    }
  }
}
