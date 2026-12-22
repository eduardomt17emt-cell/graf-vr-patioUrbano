// input.js — entrada unificada: teclado + ratón (PC) y los 2 controles Touch del Meta Quest 3 (VR).
// Mapeo Quest 3 (diestro):  gatillo = disparar · agarre (grip) = agarrar/jalar/lanzar · palanca izq = mover · palanca der = girar
//                           A = esquivar (dash) · B = tiempo bala · X = ventilar armas · Y = pausa
// Modo zurdo: se invierten los papeles de las manos (palanca der = mover, palanca izq = girar, X/Y ↔ A/B).
import * as THREE from 'three';
import { clamp } from './util.js';
import { Touch } from './touch.js';

const DEAD = 0.16;
// acciones que se pueden reasignar en PC (las flechas, Esc, el ratón, 1–9 y la rueda son fijos)
export const ACTIONS = [
  ['up', 'Avanzar', 'KeyW'], ['down', 'Retroceder', 'KeyS'], ['left', 'Izquierda', 'KeyA'], ['right', 'Derecha', 'KeyD'], ['sprint', 'Correr', 'ShiftLeft'], ['dash', 'Esquivar', 'Space'],
  ['grab', 'Agarrar / lanzar', 'KeyE'], ['slowmo', 'Tiempo bala', 'KeyQ'], ['pulse', 'Pulso', 'KeyF'], ['vent', 'Ventilar armas', 'KeyR'], ['next', 'Arma siguiente', 'KeyX'], ['prev', 'Arma anterior', 'KeyZ'], ['pause', 'Pausa', 'KeyP'], ['mute', 'Silenciar', 'KeyM'], ['fps', 'Medidor de FPS', 'F3'], ['map', 'Mapa de la arena', 'KeyG'],
];
export const DEFAULT_KEYS = Object.fromEntries(ACTIONS.map(([k, , c]) => [k, c]));
const KEYN = { Space: 'ESPACIO', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT DER.', ControlLeft: 'CTRL', ControlRight: 'CTRL DER.', AltLeft: 'ALT', AltRight: 'ALT DER.', Tab: 'TAB', Enter: 'ENTER', Backspace: 'BORRAR', CapsLock: 'BLOQ MAYÚS', Escape: 'ESC',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: 'Ñ', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<' };
export const keyName = (c) => !c ? '—' : KEYN[c] || c.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'NUM ');
// botones del mando (Xbox / PlayStation)
const PAD_X = { dash: 'A', vent: 'B', slowmo: 'X', next: 'Y', prev: 'LB', grab: 'LT', fire: 'RT', pause: 'START', sprint: 'L3', ok: 'A', back: 'B' };
const PAD_PS = { dash: '✕', vent: '○', slowmo: '□', next: '△', prev: 'L1', grab: 'L2', fire: 'R2', pause: 'OPTIONS', sprint: 'L3', ok: '✕', back: '○' };
const TOUCH_L = { dash: 'ESQUIVAR', vent: 'VENTILAR', slowmo: 'TIEMPO BALA', pulse: 'PULSO', grab: 'AGARRAR', fire: 'DISPARAR', next: 'ARMA', pause: '❚❚', ok: 'TOCA', back: 'VOLVER' };
const dz = (v, d = 0.18) => (Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d));

// 110 · perfiles de vibración por arma (cada una se siente distinta en los controles)
const FEEL = {
  pistol: { p: [[0.34, 26, 0]] },
  pistolCharged: { p: [[0.25, 40, 0], [0.75, 55, 45]] },
  shotgun: { p: [[1, 70, 0], [0.45, 55, 85]], off: [[0.45, 60, 10]] },
  rifle: { p: [[0.5, 16, 0]] },
  sniper: { p: [[1, 50, 0], [0.35, 140, 60]], off: [[0.55, 80, 15]] },
  launcher: { p: [[0.9, 80, 0], [0.3, 70, 110]], off: [[0.4, 70, 20]] },
  disc: { p: [[0.5, 35, 0], [0.3, 30, 50], [0.18, 30, 95]] },
  flamer: { p: [[0.16, 60, 0]] },
  ray: { p: [[0.22, 40, 0], [0.3, 40, 55]] },
  bowDraw: { p: [[0.08, 30, 0]] },
  swordSwing: { p: [[0.18, 35, 0]] },
  swordHit: { p: [[0.85, 45, 0], [0.3, 50, 60]] },
  equip: { p: [[0.3, 25, 0], [0.5, 30, 60]] },
  empty: { p: [[0.12, 18, 0], [0.12, 18, 50]] },
};

export class Input {
  constructor(G) {
    this.G = G; const { renderer, rig } = G;
    this.keys = new Set(); this.mouse = { dx: 0, dy: 0, left: false, right: false, locked: false, clickQ: false, rclickQ: false };
    this.edgeAcc = {}; this.edgeNow = {}; this.capture = null; this.lastDevice = 'kb'; this.padActive = false; this.padIdx = -1; this.padPrev = []; this.padPS = false;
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
    const onDisc = (i) => () => { this.src[i] = null; this.pinch[i] = false; for (const k of ['left', 'right']) if (this.map[k] === i) this.map[k] = -1; G.onControllerChange && G.onControllerChange(); };
    this.ctrl.forEach((c, i) => { c.addEventListener('connected', onConn(i)); c.addEventListener('disconnected', onDisc(i)); });
    // seguimiento de manos: el pellizco (select) sirve para usar los menús con las manos
    this.pinch = [false, false]; this.noCtrlT = 0;
    this.ctrl.forEach((c, i) => { c.addEventListener('selectstart', () => { this.pinch[i] = true; }); c.addEventListener('selectend', () => { this.pinch[i] = false; }); });

    this.hist = [[], []];               // muestras de posición de cada mano (para estimar la velocidad al lanzar)
    this.prev = { fire: [false, false], grab: [false, false], a: false, b: false, x: false, y: false, stick: [false, false] }; this.wheel = 0;
    this.snapLatch = false;
    this.s = this._blank();
    this.hands = [0, 1].map(() => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), present: false, isHand: false }));

    /* PC */
    const cv = G.canvas;
    addEventListener('keydown', (e) => this._key(e, true)); addEventListener('keyup', (e) => this._key(e, false));
    addEventListener('mousedown', (e) => {                                       // en window (no solo en el canvas) para que ninguna capa de la interfaz se coma el clic
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, label')) return;
      if (G.touch) return;                                                       // modo teléfono: los toques los maneja touch.js
      this.lastDevice = 'kb'; this.padActive = false;
      if (e.button === 0) { this.mouse.left = true; if (this.mouse.locked) this.mouse.clickQ = true; } if (e.button === 2) { this.mouse.right = true; if (this.mouse.locked) this.mouse.rclickQ = true; }
      if (G.wantsLock() && !this.mouse.locked) this.lock();
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('wheel', (e) => { if (this.mouse.locked || G.noLockNeeded) this.wheel += Math.sign(e.deltaY); }, { passive: true });   // rueda: cambiar de arma
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.mouse.locked) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; } this.pointer = { x: e.clientX, y: e.clientY }; if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 6) this.lastDevice = 'kb'; });
    addEventListener('gamepadconnected', (e) => { if (e.gamepad && e.gamepad.mapping === 'standard' && !this.vr) { this.G.ui && this.G.ui.toast('MANDO CONECTADO', 1.6, /054c|sony|playstation|dualsense|dualshock/i.test(e.gamepad.id) ? 'PlayStation' : 'Xbox / compatible'); } });
    document.addEventListener('pointerlockchange', () => { const was = this.mouse.locked; this.mouse.locked = document.pointerLockElement === cv; if (was && !this.mouse.locked) G.onLockLost && G.onLockLost();
      if (this.mouse.locked && G.wantsLock && !G.wantsLock()) document.exitPointerLock(); });   // el permiso llegó tarde (ya en pausa, modo foto o laboratorio): se suelta el ratón
    addEventListener('blur', () => { this.keys.clear(); this.edgeAcc = {}; this.mouse.left = this.mouse.right = this.mouse.clickQ = this.mouse.rclickQ = false; });
    this.pointer = { x: innerWidth / 2, y: innerHeight / 2 };
    this.touch = new Touch(G);                                                    // modo teléfono (controles en pantalla)
  }

  _blank() {
    return { move: { x: 0, z: 0 }, turnSnap: 0, turnSmooth: 0, sprint: false, fire: [false, false], firePressed: [false, false], grab: [false, false], grabPressed: [false, false], grabReleased: [false, false],
      dash: false, vent: false, slowmo: false, pulse: false, pause: false, pick: -1, stickClick: [false, false], weapon: -1, cycle: [0, 0] };
  }
  lock(tries = 0) {                                                         // captura del ratón; si el navegador la rechaza, reintenta
    if (this.G.touch) return;                                                 // (en el teléfono no hay ratón que capturar)
    const c = this.G.canvas, retry = () => { if (tries < 3) setTimeout(() => { if (this.G.wantsLock() && !this.mouse.locked && !document.pointerLockElement) this.lock(tries + 1); }, 450); };
    try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(retry); } catch (e) { retry(); }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  _key(e, down) {
    const k = e.code; if (e.target && e.target.tagName === 'INPUT') return;
    if (down && this.capture) { e.preventDefault(); const cb = this.capture; this.capture = null; cb(k); return; }        // reasignando una tecla
    if (down) { this.lastDevice = 'kb'; this.padActive = false; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F3'].includes(k) || (this.G.state === 'playing' && this.G.settings.keys && Object.values(this.G.settings.keys).includes(k))) e.preventDefault();
    if (down) { if (e.repeat) return; this.keys.add(k); this.edgeAcc[k] = true; } else this.keys.delete(k);
  }
  // tecla recién presionada (solo cuenta durante el cuadro en que se lee; así no quedan pulsaciones "fantasma" para el siguiente menú)
  pressed(k) { const v = this.edgeNow[k]; if (v) this.edgeNow[k] = false; return !!v; }

  /* ───── vibración: controles de VR o mando de consola en PC ───── */
  haptic(i, intensity = 0.5, ms = 40) {                       // i: 0 izquierda, 1 derecha, -1 ambas
    const k = this.G.settings ? this.G.settings.haptics : 1; if (!k) return;
    if (!this.vr) { this.rumble(intensity * k, ms, i); if (this.G.touch) this.buzz(intensity * k, ms); return; }   // en PC: el mando de consola vibra; en el teléfono, el teléfono
    if (i < 0) { this.haptic(0, intensity, ms); this.haptic(1, intensity, ms); return; }
    intensity = clamp(intensity * k, 0, 1);
    const o = this.map[i === 0 ? 'left' : 'right'], s = o >= 0 ? this.src[o] : null; if (!s || !s.gamepad) return;
    try {
      const a = s.gamepad.hapticActuators && s.gamepad.hapticActuators[0];
      if (a && a.pulse) a.pulse(intensity, ms);
      else if (s.gamepad.vibrationActuator) s.gamepad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity });
    } catch (e) { /* sin vibración */ }
  }
  hapticBoth(intensity, ms) { this.haptic(-1, intensity, ms); }
  /* 110 · vibración propia de cada arma: [fuerza, ms, retraso] por pulso; "off" es el golpe en la otra mano (VR, armas pesadas) */
  feel(i, id, k = 1) {
    const F = FEEL[id]; if (!F) return this.haptic(i, 0.3 * k, 30);
    this.pattern(i, F.p.map(([a, ms, d]) => [Math.min(1, a * k), ms, d]));
    if (F.off && this.vr) this.pattern(1 - i, F.off.map(([a, ms, d]) => [Math.min(1, a * k), ms, d]));
  }
  buzz(v, ms) {                                                               // vibración del teléfono (solo golpes fuertes y sin saturar)
    if (v < 0.3 || !navigator.vibrate) return; const now = performance.now(); if (now < (this.buzzUntil || 0)) return; this.buzzUntil = now + ms + 90;
    try { navigator.vibrate(Math.round(clamp(ms, 10, 300))); } catch (e) { /* sin vibración */ }
  }
  rumble(v, ms, side = -1) {
    if (!this.padActive || this.padIdx < 0 || !navigator.getGamepads) return; const gp = navigator.getGamepads()[this.padIdx], a = gp && gp.vibrationActuator; if (!a || !a.playEffect) return;
    const now = performance.now(); if (now < (this.rumbleUntil || 0) && v <= (this.rumbleV || 0)) return; this.rumbleUntil = now + ms; this.rumbleV = v;   // no corta una vibración más fuerte
    try { a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(side === 1 ? v * 0.6 : v, 0, 1), weakMagnitude: clamp(side === 0 ? v * 0.6 : v, 0, 1) }); } catch (e) { /* sin vibración */ }
  }
  // texto del botón o tecla de una acción (cambia a los iconos del mando si es lo último que se usó)
  label(action) {
    if (this.G.touch && this.lastDevice !== 'pad') return TOUCH_L[action] || '';
    if (this.lastDevice === 'pad') return (this.padPS ? PAD_PS : PAD_X)[action] || '';
    const K = this.G.settings.keys || DEFAULT_KEYS; return action === 'fire' ? 'CLIC' : action === 'ok' ? 'ENTER' : action === 'back' ? 'ESC' : keyName(K[action]);
  }
  captureKey(cb) { this.capture = cb; }
  // secuencia de pulsos: [[intensidad, ms, retraso_ms], ...]
  pattern(i, seq) { for (const [k, ms, d] of seq) { if (d > 0) setTimeout(() => this.haptic(i, k, ms), d); else this.haptic(i, k, ms); } }
  // explosión cercana: vibra según la distancia
  near(p, scale = 1) { const d = this.G.head.distanceTo(p), R = 9 + 5 * Math.min(scale, 2); if (d < R) this.hapticBoth(clamp((1 - d / R) * (0.35 + 0.35 * Math.min(scale, 1.5)), 0, 1), 60 + 50 * Math.min(scale, 2)); }
  releaseGrab() { /* (el sistema de agarre pide soltar; el estado lo manda el botón) */ }
  // VR: ¿hay al menos un control (no mano) conectado? Si el jugador soltó los controles y el visor cambió a seguimiento de manos, no.
  controllersHeld() { if (this.G.arPhone) return true; return this.src.some((s) => s && !s.hand && s.gamepad); }
  usingHands() { return this.src.some((s) => s && s.hand); }

  /* ───── lectura por cuadro ───── */
  poll(dt) {
    const s = this.s = this._blank(), pv = this.prev;
    this.edgeNow = this.edgeAcc; this.edgeAcc = {};
    this.vr = this.G.renderer.xr.isPresenting;
    if (this.vr && this.G.arPhone) this._pollAR(dt, s); else if (this.vr) this._pollVR(dt, s); else this._pollDesktop(dt, s);
    // bordes de botones de agarre y gatillo
    for (let i = 0; i < 2; i++) { s.grabPressed[i] = s.grab[i] && !pv.grab[i]; s.grabReleased[i] = !s.grab[i] && pv.grab[i]; s.firePressed[i] = s.fire[i] && !pv.fire[i]; pv.grab[i] = s.grab[i]; pv.fire[i] = s.fire[i]; }
    return s;
  }

  _pollDesktop(dt, s) {
    const K = this.keys, G = this.G, B = G.settings.keys || DEFAULT_KEYS, has = (a) => K.has(B[a]);
    const ar = !(this.G.coop && this.G.coop.on);                                  // 113 · con jugador 2, las flechas son suyas
    s.move.x = (has('right') || (ar && K.has('ArrowRight')) ? 1 : 0) - (has('left') || (ar && K.has('ArrowLeft')) ? 1 : 0);
    s.move.z = (has('down') || (ar && K.has('ArrowDown')) ? 1 : 0) - (has('up') || (ar && K.has('ArrowUp')) ? 1 : 0);
    s.sprint = has('sprint') || K.has('ShiftRight');
    this.pollPad(s);
    const locked = this.mouse.locked || G.noLockNeeded || this.padActive || G.touch;
    s.fire[1] = ((this.mouse.left || this.mouse.clickQ) && locked) || s.padFire; s.fire[0] = false; this.mouse.clickQ = false;   // clickQ: un clic muy rápido (baja-sube entre dos cuadros) también cuenta
    s.grab[1] = ((this.mouse.right || this.mouse.rclickQ || has('grab')) && locked) || s.padGrab; s.grab[0] = false; this.mouse.rclickQ = false;
    if (this.pressed(B.dash)) s.dash = true; if (this.pressed(B.vent)) s.vent = true; if (this.pressed(B.slowmo)) s.slowmo = true; if (this.pressed(B.pulse)) s.pulse = true;
    const esc = this.pressed('Escape'), p = this.pressed(B.pause); if (esc || p) s.pause = true;
    for (let i = 0; i < 9; i++) if (this.pressed('Digit' + (i + 1)) || this.pressed('Numpad' + (i + 1))) { s.pick = i; s.weapon = i; }
    if (this.pressed('Digit0') || this.pressed('Numpad0')) { s.pick = 9; s.weapon = 9; }                  // décima arma (rifle de precisión)
    if (this.wheel) { s.cycle[1] = this.wheel > 0 ? 1 : -1; this.wheel = 0; }
    if (this.pressed(B.next)) s.cycle[1] = 1; if (this.pressed(B.prev)) s.cycle[1] = -1;
    if (this.pressed(B.mute) && G.audio.toggleMute() && G.voice) G.voice.stop();            // al silenciar también calla la voz
    if (this.pressed(B.fps)) G.toggleFps && G.toggleFps();
    if (this.pressed(B.map) && G.ui && G.ui.toggleMap) G.ui.toggleMap();                   // 5.2: mapa grande de la arena
    s.lookDX = this.mouse.dx; s.lookDY = this.mouse.dy; this.mouse.dx = this.mouse.dy = 0;
    this.touch.apply(s);
  }

  /* ───── mando de consola en PC (Xbox / PlayStation, mapeo estándar) ───── */
  pollPad(s) {
    if (!navigator.getGamepads) return; const pads = navigator.getGamepads(); let gp = null;
    const p2 = this.G.coop && this.G.coop.on ? this.G.coop.padIdx : -1;          // 113 · el mando del jugador 2 no mueve al jugador 1
    for (const p of pads) if (p && p.connected && p.index !== p2 && p.buttons.length >= 12 && (p.mapping === 'standard' || !gp)) { gp = p; if (p.mapping === 'standard') break; }
    if (!gp) { this.padActive = false; return; }
    const bt = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5)), pv = this.padPrev, ed = (i) => bt(i) && !pv[i], ax = gp.axes;
    if (gp.buttons.some((b) => b && b.pressed) || ax.some((v) => Math.abs(v) > 0.35)) { this.lastDevice = 'pad'; this.padActive = true; this.padIdx = gp.index; this.padPS = /playstation|dualshock|dualsense|054c|sony/i.test(gp.id); }
    if (this.padActive) {
      const G = this.G, lx = dz(ax[0] || 0), ly = dz(ax[1] || 0), rx = dz(ax[2] || 0, 0.12), ry = dz(ax[3] || 0, 0.12);
      if (lx || ly) { s.move.x = clamp(s.move.x + lx, -1, 1); s.move.z = clamp(s.move.z + ly, -1, 1); }
      s.padLook = [Math.sign(rx) * Math.pow(Math.abs(rx), 1.6), Math.sign(ry) * Math.pow(Math.abs(ry), 1.6)];      // curva: precisión cerca del centro
      s.padFire = (gp.buttons[7] ? gp.buttons[7].value : 0) > 0.35; s.padGrab = (gp.buttons[6] ? gp.buttons[6].value : 0) > 0.35;
      if (ed(10)) this.padSprint = !this.padSprint; if (Math.hypot(lx, ly) < 0.25) this.padSprint = false; if (this.padSprint) s.sprint = true;    // L3: correr hasta soltar la palanca
      if (G.ui && G.ui.menuOpen || G.state === 'menu') {                                    // menús: cruceta / palanca para moverse, A para elegir, B para volver
        const nav = (i, a, k) => ed(i) || (Math.abs(a) > 0.6 && !((this.navLatch || 0) & k));
        let nx = 0, ny = 0; if (nav(12, -Math.min(0, ly), 1)) ny = -1; if (nav(13, Math.max(0, ly), 2)) ny = 1; if (nav(14, -Math.min(0, lx), 4)) nx = -1; if (nav(15, Math.max(0, lx), 8)) nx = 1;
        this.navLatch = (ly < -0.6 ? 1 : 0) | (ly > 0.6 ? 2 : 0) | (lx < -0.6 ? 4 : 0) | (lx > 0.6 ? 8 : 0);
        if (nx || ny) s.nav = [nx, ny]; if (ed(0)) s.navOk = true; if (ed(1)) s.navBack = true;
      } else { if (ed(0)) s.dash = true; if (ed(1)) s.vent = true; if (ed(15)) s.cycle[1] = 1; if (ed(14)) s.cycle[1] = -1; }
      if (ed(2)) s.slowmo = true; if (ed(11)) s.pulse = true; if (ed(3) || ed(5)) s.cycle[1] = 1; if (ed(4)) s.cycle[1] = -1; if (ed(9)) s.pause = true; if (ed(8) && this.G.audio.toggleMute() && this.G.voice) this.G.voice.stop();
    }
    this.padPrev = gp.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5)));
  }

  // 93 · realidad aumentada en el teléfono: el propio teléfono es la "mano derecha" (apunta hacia donde ves) y los botones de la pantalla hacen el resto
  _pollAR(dt, s) {
    const G = this.G, cam = G.camera, L = this.hands[0], H = this.hands[1]; L.present = false; L.isHand = false; H.present = true; H.isHand = false;
    cam.updateWorldMatrix(true, false); cam.getWorldQuaternion(H.quat); H.dir.set(0, 0, -1).applyQuaternion(H.quat); H.pos.set(0.12, -0.12, -0.3).applyMatrix4(cam.matrixWorld);
    const hs = this.hist[1]; hs.push({ t: G.rtime, p: H.pos.clone() }); while (hs.length > 2 && G.rtime - hs[0].t > 0.1) hs.shift();
    if (hs.length > 1) { const a = hs[0], b = hs[hs.length - 1]; H.vel.copy(b.p).sub(a.p).divideScalar(Math.max(1e-3, b.t - a.t)); } else H.vel.set(0, 0, 0);
    this.touch.apply(s); s.lookDX = s.lookDY = 0;
  }
  _pollVR(dt, s) {
    const G = this.G, pv = this.prev, lefty = !!G.settings.lefty, moveHand = lefty ? 'right' : 'left';
    for (const name of ['left', 'right']) {
      const hi = name === 'left' ? 0 : 1, o = this.map[name], src = o >= 0 ? this.src[o] : null, H = this.hands[hi];
      if (o < 0) { H.present = false; H.isHand = false; continue; }
      H.present = true; H.isHand = !!(src && src.hand); const c = this.ctrl[o];
      c.updateWorldMatrix(true, false); c.getWorldPosition(H.pos); c.getWorldQuaternion(H.quat); H.dir.set(0, 0, -1).applyQuaternion(H.quat);
      // velocidad estimada con ventana de ~90 ms (para lanzamientos)
      const hs = this.hist[hi]; hs.push({ t: G.rtime, p: H.pos.clone() }); while (hs.length > 2 && G.rtime - hs[0].t > 0.1) hs.shift();
      if (hs.length > 1) { const a = hs[0], b = hs[hs.length - 1], dtt = Math.max(1e-3, b.t - a.t); H.vel.copy(b.p).sub(a.p).divideScalar(dtt); } else H.vel.set(0, 0, 0);
      if (H.isHand) {                                                        // mano (sin control): solo apunta y pellizca en los menús
        const gb = src.gamepad && src.gamepad.buttons && src.gamepad.buttons[0]; s.fire[hi] = !!(this.pinch[o] || (gb && gb.pressed)); continue;
      }
      const gp = src && src.gamepad; if (!gp) continue; const b = gp.buttons, ax = gp.axes;
      s.fire[hi] = !!(b[0] && (b[0].pressed || b[0].value > 0.55)); s.grab[hi] = !!(b[1] && (b[1].pressed || b[1].value > 0.55));
      const sx = ax.length >= 4 ? ax[2] : ax[0] || 0, sy = ax.length >= 4 ? ax[3] : ax[1] || 0;
      const b4 = !!(b[4] && b[4].pressed), b5 = !!(b[5] && b[5].pressed), k4 = name === 'left' ? 'x' : 'a', k5 = name === 'left' ? 'y' : 'b', e4 = b4 && !pv[k4], e5 = b5 && !pv[k5]; pv[k4] = b4; pv[k5] = b5;
      s.stickClick[hi] = !!(b[3] && b[3].pressed); if (s.stickClick[hi] && !pv.stick[hi]) s.cycle[hi] = 1; pv.stick[hi] = s.stickClick[hi];   // clic en la palanca: cambia el arma de esa mano
      if (G.settings.oneHand && name === (lefty ? 'left' : 'right')) {      // 81 · UNA MANO: todo en un control (palanca: caminar adelante/atrás y girar)
        s.move.z = Math.abs(sy) > DEAD ? sy : 0; s.sprint = sy < -0.93;
        if (G.settings.smoothTurn) { const a = Math.abs(sx), v = a > 0.25 ? Math.pow((a - 0.25) / 0.75, 1.35) : 0; s.turnSmooth = Math.sign(sx) * v; }
        else { if (!this.snapLatch && Math.abs(sx) > 0.7) { s.turnSnap = sx > 0 ? -1 : 1; this.snapLatch = true; } else if (Math.abs(sx) < 0.3) this.snapLatch = false; }
        // A / X: esquivar (sostenido 0.6 s: ventilar) · B / Y: tiempo bala (sostenido 0.8 s: pausa) · clic de palanca sostenido 0.5 s: pulso
        if (b4) { this.oh4 = (this.oh4 || 0) + dt; if (this.oh4 >= 0.6 && !this.oh4L) { this.oh4L = true; s.vent = true; } } else { if (this.oh4 > 0 && this.oh4 < 0.6) s.dash = true; this.oh4 = 0; this.oh4L = false; }
        if (b5) { this.oh5 = (this.oh5 || 0) + dt; if (this.oh5 >= 0.8 && !this.oh5L) { this.oh5L = true; s.pause = true; } } else { if (this.oh5 > 0 && this.oh5 < 0.8) s.slowmo = true; this.oh5 = 0; this.oh5L = false; }
        if (s.stickClick[hi]) { this.ohS = (this.ohS || 0) + dt; s.cycle[hi] = 0; if (this.ohS >= 0.5 && !this.ohSL) { this.ohSL = true; s.pulse = true; } } else { if (this.ohS > 0 && this.ohS < 0.5) s.cycle[hi] = 1; this.ohS = 0; this.ohSL = false; }
        continue;
      }
      if (name === moveHand) {                                               // mano de movimiento: palanca = caminar (a fondo = correr) · botón inferior = ventilar · superior = pausa
        s.move.x = Math.abs(sx) > DEAD ? sx : 0; s.move.z = Math.abs(sy) > DEAD ? sy : 0;
        if (e4) s.vent = true; if (e5) s.pause = true; s.sprint = Math.hypot(sx, sy) > 0.93;
      } else {                                                               // mano de giro: palanca = girar · botón inferior = esquivar · superior = tiempo bala
        if (e4) s.dash = true; if (e5) s.slowmo = true;
        // PULSO: palanca de giro hacia arriba sostenida 0.3 s (no estorba al giro, que es horizontal)
        if (sy < -0.8 && Math.abs(sx) < 0.45) { this.upT = (this.upT || 0) + dt; if (this.upT >= 0.3 && !this.upLatch) { this.upLatch = true; s.pulse = true; } } else { this.upT = 0; if (sy > -0.4) this.upLatch = false; }
        if (G.settings.smoothTurn) { const a = Math.abs(sx), v = a > 0.18 ? Math.pow((a - 0.18) / 0.82, 1.35) : 0; s.turnSmooth = Math.sign(sx) * v; }   // giro continuo con zona muerta y curva progresiva
        else { if (!this.snapLatch && Math.abs(sx) > 0.7) { s.turnSnap = sx > 0 ? -1 : 1; this.snapLatch = true; } else if (Math.abs(sx) < 0.3) this.snapLatch = false; }
      }
    }
  }
}
