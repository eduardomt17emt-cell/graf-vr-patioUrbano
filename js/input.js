// input.js — entrada unificada: teclado + ratón (PC) y los 2 controles Touch del Meta Quest 3 (VR).
// Mapeo Quest 3:  gatillo = disparar · agarre (grip) = agarrar/jalar/lanzar · palanca izq = mover · palanca der = girar
//                 A = esquivar (dash) · B = tiempo bala · X = ventilar armas · Y = pausa
import * as THREE from 'three';
import { clamp } from './util.js';

const DEAD = 0.16;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Input {
  constructor(G) {
    this.G = G; const { renderer, rig, camera } = G;
    this.keys = new Set(); this.mouse = { dx: 0, dy: 0, left: false, right: false, locked: false, clickQ: false, rclickQ: false };
    this.sens = 0.0022;
    /* VR: controles (espacio del rayo) y empuñaduras */
    this.ctrl = [renderer.xr.getController(0), renderer.xr.getController(1)];
    this.grip = [renderer.xr.getControllerGrip(0), renderer.xr.getControllerGrip(1)];
    for (const o of [...this.ctrl, ...this.grip]) rig.add(o);
    this.src = [null, null];            // XRInputSource por objeto de control
    this.map = { left: -1, right: -1 }; // lateralidad -> índice de objeto
    this.vr = false;
    const onConn = (i) => (e) => {
      this.src[i] = e.data; const hd = e.data.handedness;
      if (hd === 'left' || hd === 'right') this.map[hd] = i; else if (this.map.right < 0) this.map.right = i; else if (this.map.left < 0) this.map.left = i;
      G.onControllerChange && G.onControllerChange();
    };
    const onDisc = (i) => () => { this.src[i] = null; for (const k of ['left', 'right']) if (this.map[k] === i) this.map[k] = -1; };
    this.ctrl.forEach((c, i) => { c.addEventListener('connected', onConn(i)); c.addEventListener('disconnected', onDisc(i)); });

    this.hist = [[], []];               // muestras de posición de cada mano (para estimar la velocidad al lanzar)
    this.prev = { fire: [false, false], grab: [false, false], a: false, b: false, x: false, y: false, stickL: false };
    this.snapLatch = false; this.menuUp = [false, false];
    this.s = this._blank();
    this.hands = [0, 1].map(() => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), present: false }));

    /* PC */
    const cv = G.canvas;
    addEventListener('keydown', (e) => this._key(e, true)); addEventListener('keyup', (e) => this._key(e, false));
    addEventListener('mousedown', (e) => {                                       // en window (no solo en el canvas) para que ninguna capa de la interfaz se coma el clic
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea')) return;
      if (e.button === 0) { this.mouse.left = true; if (this.mouse.locked) this.mouse.clickQ = true; } if (e.button === 2) { this.mouse.right = true; if (this.mouse.locked) this.mouse.rclickQ = true; }
      if (G.wantsLock() && !this.mouse.locked) this.lock();
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.mouse.locked) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; } this.pointer = { x: e.clientX, y: e.clientY }; });
    document.addEventListener('pointerlockchange', () => { const was = this.mouse.locked; this.mouse.locked = document.pointerLockElement === cv; if (was && !this.mouse.locked) G.onLockLost && G.onLockLost(); });
    addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = this.mouse.clickQ = this.mouse.rclickQ = false; });
    this.pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  }

  _blank() {
    return { move: { x: 0, z: 0 }, turnSnap: 0, turnSmooth: 0, sprint: false, fire: [false, false], firePressed: [false, false], grab: [false, false], grabPressed: [false, false], grabReleased: [false, false],
      dash: false, vent: false, slowmo: false, pause: false, pick: -1, stickClick: false };
  }
  lock(tries = 0) {                                                         // captura del ratón (movimiento normal del sistema: el "crudo" en Windows hacía la cámara muy lenta); si el navegador la rechaza, reintenta
    const c = this.G.canvas, retry = () => { if (tries < 3) setTimeout(() => { if (this.G.wantsLock() && !this.mouse.locked && !document.pointerLockElement) this.lock(tries + 1); }, 450); };
    try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(retry); } catch (e) { retry(); }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  _key(e, down) {
    const k = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
    if (down) { if (e.repeat) return; this.keys.add(k); this.edge = this.edge || {}; this.edge[k] = true; } else this.keys.delete(k);
  }
  pressed(k) { const v = this.edge && this.edge[k]; if (v) this.edge[k] = false; return !!v; }

  haptic(i, intensity = 0.5, ms = 40) {                       // i: 0 izquierda, 1 derecha
    if (!this.vr) return; const o = this.map[i === 0 ? 'left' : 'right'], s = o >= 0 ? this.src[o] : null; if (!s || !s.gamepad) return;
    try {
      const a = s.gamepad.hapticActuators && s.gamepad.hapticActuators[0];
      if (a && a.pulse) a.pulse(clamp(intensity, 0, 1), ms);
      else if (s.gamepad.vibrationActuator) s.gamepad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity });
    } catch (e) { /* sin vibración */ }
  }
  hapticBoth(intensity, ms) { this.haptic(0, intensity, ms); this.haptic(1, intensity, ms); }
  releaseGrab() { /* (el sistema de agarre pide soltar; el estado lo manda el botón) */ }

  /* ───── lectura por cuadro ───── */
  poll(dt) {
    const G = this.G, s = this.s = this._blank(), pv = this.prev;
    this.vr = G.renderer.xr.isPresenting;
    if (this.vr) this._pollVR(dt, s); else this._pollDesktop(dt, s);
    // bordes de botones de agarre
    for (let i = 0; i < 2; i++) { s.grabPressed[i] = s.grab[i] && !pv.grab[i]; s.grabReleased[i] = !s.grab[i] && pv.grab[i]; s.firePressed[i] = s.fire[i] && !pv.fire[i]; pv.grab[i] = s.grab[i]; pv.fire[i] = s.fire[i]; }
    return s;
  }

  _pollDesktop(dt, s) {
    const K = this.keys, G = this.G;
    s.move.x = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
    s.move.z = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0);
    s.sprint = K.has('ShiftLeft') || K.has('ShiftRight');
    const locked = this.mouse.locked || G.noLockNeeded;
    s.fire[1] = (this.mouse.left || this.mouse.clickQ) && locked; s.fire[0] = false; this.mouse.clickQ = false;   // clickQ: un clic muy rápido (baja-sube entre dos cuadros) también cuenta       // clic izq. dispara (alterna ambas pistolas en weapons)
    s.grab[1] = (this.mouse.right || this.mouse.rclickQ || K.has('KeyE')) && locked; s.grab[0] = false; this.mouse.rclickQ = false;
    s.dash = this.pressed('Space'); s.vent = this.pressed('KeyR'); s.slowmo = this.pressed('KeyQ') || this.pressed('KeyF'); s.pause = this.pressed('KeyP') || this.pressed('Escape');
    if (this.pressed('Digit1')) s.pick = 0; else if (this.pressed('Digit2')) s.pick = 1; else if (this.pressed('Digit3')) s.pick = 2; else if (this.pressed('Digit4')) s.pick = 3;
    if (this.pressed('KeyM')) G.audio.toggleMute();
    s.lookDX = this.mouse.dx; s.lookDY = this.mouse.dy; this.mouse.dx = this.mouse.dy = 0;
  }

  _pollVR(dt, s) {
    const G = this.G, sess = G.renderer.xr.getSession(), pv = this.prev;
    for (const name of ['left', 'right']) {
      const hi = name === 'left' ? 0 : 1, o = this.map[name], src = o >= 0 ? this.src[o] : null, H = this.hands[hi];
      if (o < 0) { H.present = false; continue; }
      H.present = true; const c = this.ctrl[o];
      c.updateWorldMatrix(true, false); c.getWorldPosition(H.pos); c.getWorldQuaternion(H.quat); H.dir.set(0, 0, -1).applyQuaternion(H.quat);
      // velocidad estimada con ventana de ~90 ms (para lanzamientos)
      const hs = this.hist[hi]; hs.push({ t: G.rtime, p: H.pos.clone() }); while (hs.length > 2 && G.rtime - hs[0].t > 0.1) hs.shift();
      if (hs.length > 1) { const a = hs[0], b = hs[hs.length - 1], dtt = Math.max(1e-3, b.t - a.t); H.vel.copy(b.p).sub(a.p).divideScalar(dtt); } else H.vel.set(0, 0, 0);
      const gp = src && src.gamepad; if (!gp) continue; const b = gp.buttons, ax = gp.axes;
      s.fire[hi] = !!(b[0] && (b[0].pressed || b[0].value > 0.55)); s.grab[hi] = !!(b[1] && (b[1].pressed || b[1].value > 0.55));
      const sx = ax.length >= 4 ? ax[2] : ax[0] || 0, sy = ax.length >= 4 ? ax[3] : ax[1] || 0;
      if (name === 'left') {
        s.move.x = Math.abs(sx) > DEAD ? sx : 0; s.move.z = Math.abs(sy) > DEAD ? sy : 0;
        const x = !!(b[4] && b[4].pressed), y = !!(b[5] && b[5].pressed);
        if (x && !pv.x) s.vent = true; if (y && !pv.y) s.pause = true; pv.x = x; pv.y = y; s.sprint = !!(b[3] && b[3].pressed);
      } else {
        const a = !!(b[4] && b[4].pressed), bb = !!(b[5] && b[5].pressed);
        if (a && !pv.a) s.dash = true; if (bb && !pv.b) s.slowmo = true; pv.a = a; pv.b = bb;
        // giro por pasos (o suave)
        if (G.settings.smoothTurn) { const a = Math.abs(sx), v = a > 0.18 ? Math.pow((a - 0.18) / 0.82, 1.35) : 0; s.turnSmooth = Math.sign(sx) * v; }   // giro continuo con zona muerta y curva progresiva: sin saltos ni tirones
        else { if (!this.snapLatch && Math.abs(sx) > 0.7) { s.turnSnap = sx > 0 ? -1 : 1; this.snapLatch = true; } else if (Math.abs(sx) < 0.3) this.snapLatch = false; }
      }
    }
  }
}
