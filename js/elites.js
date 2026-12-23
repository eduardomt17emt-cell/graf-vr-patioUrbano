// elites.js — enemigos ÉLITE (desde la oleada 8): un enemigo común con aura de color, anillo en el piso y una habilidad extra.
//   BLINDADO (escudo extra) · VELOZ (todo más rápido) · EXPLOSIVO (estalla al morir) · REGENERADOR (se cura) · VAMPÍRICO (se cura al herirte)
//   5.3: GIGANTE (un tercio más grande y aguanta el doble) · ELÉCTRICO (te electrocuta si te le acercas) · GÉLIDO (sus golpes te congelan los pies)
//   5.4: FURTIVO (casi invisible de lejos, fuera del radar) · DUPLICADOR (al caer se parte en dos copias)
// Máximo 2 a la vez; sueltan el doble de chatarra y dan el doble de puntos.
import * as THREE from 'three';
import { R } from './util.js';

export const ELITES = {
  armored: { name: 'BLINDADO', col: [0.35, 0.65, 1], desc: 'tiene un escudo extra: rómpelo primero' },
  swift: { name: 'VELOZ', col: [1, 0.9, 0.25], desc: 'se mueve y ataca más rápido' },
  volatile: { name: 'EXPLOSIVO', col: [1, 0.42, 0.12], desc: 'estalla al morir: ¡aléjate!' },
  regen: { name: 'REGENERADOR', col: [0.3, 1, 0.5], desc: 'se cura si dejas de dispararle' },
  vamp: { name: 'VAMPÍRICO', col: [0.95, 0.15, 0.45], desc: 'se cura cuando te hace daño' },
  giant: { name: 'GIGANTE', col: [0.85, 0.55, 1], desc: 'es enorme y aguanta el doble: apunta a su punto débil' },
  shock: { name: 'ELÉCTRICO', col: [0.45, 0.85, 1], desc: 'electrocuta todo lo que tiene cerca: mantén la distancia' },
  frost: { name: 'GÉLIDO', col: [0.7, 0.95, 1], desc: 'sus golpes te congelan los pies un momento' },
  stealth: { name: 'FURTIVO', col: [0.62, 0.62, 0.8], desc: 'de lejos se vuelve casi invisible y no sale en el radar: se descubre si te acercas o le das' },
  twin: { name: 'DUPLICADOR', col: [1, 0.55, 0.85], desc: 'al caer se parte en dos copias más chicas' },
};
// 5.3: más máquinas pueden salir como élite (y con los tres rasgos nuevos)
const ALLOWED = { bomber: ['armored', 'swift', 'twin'], warden: ['armored', 'regen'], magnet: ['armored', 'swift', 'regen', 'giant', 'shock'], espejo: ['armored', 'swift', 'regen', 'twin', 'frost'],   // 5.4
  medusa: ['armored', 'swift', 'regen', 'vamp', 'frost', 'stealth', 'twin'], mine: ['armored', 'swift', 'twin'], brute: ['armored', 'swift', 'volatile', 'regen', 'vamp', 'giant', 'shock', 'frost', 'stealth', 'twin'],
  leaper: ['armored', 'swift', 'volatile', 'regen', 'vamp', 'giant', 'shock', 'frost', 'stealth', 'twin'], guardian: ['swift', 'volatile', 'regen', 'vamp', 'giant', 'shock'], medic: ['armored', 'swift', 'giant'],
  thief: ['armored', 'swift', 'shock', 'stealth'], weaver: ['armored', 'swift', 'regen', 'giant', 'frost', 'stealth', 'twin'], mole: ['armored', 'swift', 'volatile', 'shock'], splitter: ['swift', 'regen', 'shock', 'frost'], pulsar: ['armored', 'regen'] };;
export const MAX_ELITES = 2;

// agranda a una máquina (élite GIGANTE y modificador GIGANTES): el grupo, sus esferas de impacto y su brillo
export function growEnemy(e, f) {
  const P = e.group.position; e.group.scale.multiplyScalar(f); if (e.type === 'medusa' && e.S) e.S *= f; e.cy *= f; e.radius *= f;
  const sg = e.setGlow.bind(e); e.setGlow = (x, y, z, sz, c, a) => sg(P.x + (x - P.x) * f, P.y + (y - P.y) * f, P.z + (z - P.z) * f, sz * f, c, a);
}
// ¿sale élite este enemigo? (probabilidad que crece con las oleadas)
export function rollElite(G, type) {
  const n = G.wave, kinds = ALLOWED[type], many = (G.mods && G.mods.has('elites')) || (G.events && G.events.cur === 'elitewave');
  if (!kinds || n < (many ? 3 : 8)) return null;                                                   // 5.3: modificador ÉLITES · 5.4: también en la RONDA DE ÉLITES
  if (G.enemies.list.filter((e) => e.elite && !e.dead).length >= (many ? (G.events && G.events.cur === 'elitewave' ? 5 : 4) : MAX_ELITES)) return null;
  return Math.random() < (many ? (G.events && G.events.cur === 'elitewave' ? 0.7 : Math.min(0.5, 0.3 + 0.015 * n)) : Math.min(0.28, 0.09 + 0.012 * (n - 8))) ? R.pick(kinds) : null;
}

export function makeElite(G, e, kind) {
  const E = ELITES[kind]; if (!E) return; e.elite = kind; e.maxHp = e.hp = Math.round(e.maxHp * 1.7); e.score = Math.round(e.score * 2);
  if (kind === 'armored') e.eSh = e.eShMax = Math.round(e.maxHp * 0.6);
  if (kind === 'giant') { growEnemy(e, 1.33); e.maxHp = e.hp = Math.round(e.maxHp * 1.45); e.score = Math.round(e.score * 1.3); }   // GIGANTE: todo crece un tercio (también sus esferas de impacto)
  if (kind === 'frost') e.onDealt = () => { if (e.dead || !G.player.alive || G.perks.soles) return; G.player.mire = Math.max(G.player.mire || 0, 1.6); G.camera.getWorldDirection(_h); G.fx.popup('¡CONGELADO!', _h.multiplyScalar(1.6).add(G.head).add({ x: 0, y: -0.3, z: 0 }), '#bff4ff', 0.8); G.ui.flash('#9fe8ff', 0.16); G.audio.play('shieldHit', { vol: 0.5, pitch: 1.6 }); };
  if (kind === 'shock') e.zapCd = 1.5;
  if (kind === 'vamp') e.onDealt = (d) => { if (e.dead) return; e.heal(d * 1.5); G.fx.popup('+' + Math.round(d * 1.5), e.center(new THREE.Vector3()).add({ x: 0, y: 0.6, z: 0 }), '#ff5a8a', 0.8); };
  e.auraIdx = G.enemies.allocGlow();
  if (G.progress && G.progress.tot && !G.progress.tot['el_' + kind]) { G.progress.tot['el_' + kind] = 1; G.progress.save(); }   // 5.3: para la ficha de ÉLITES del bestiario
  const seen = G._eliteHint || (G._eliteHint = new Set());                                          // 5.3: la explicación completa solo la primera vez de cada rasgo en la partida
  if (!seen.has(kind)) { seen.add(kind); G.ui.hint('¡ÉLITE ' + E.name + '! ' + E.desc.charAt(0).toUpperCase() + E.desc.slice(1), 3.2); } else G.ui.toast('ÉLITE ' + E.name, 1.1);
  if (G.voice) G.voice.say('Enemigo élite', { key: 'elite', cool: 20 }); G.audio.play('charge', { vol: 0.5, pitch: 0.8, dur: 0.5 });
}

// 5.3: habilidades de los élites que actúan cada cuadro (ELÉCTRICO: chispas de aviso y descarga si estás cerca; GÉLIDO: escarcha)
export function eliteTick(G, e, dt) {
  if (e.elite === 'shock') {
    const c = e.center(_c), H = G.head, d = Math.hypot(H.x - c.x, H.z - c.z), R0 = 3.1 + (e.radius || 0.6);
    if (e._zap > 0) { e._zap -= dt; G.fx.arc(c, _h.set(H.x, H.y - 0.35, H.z), 0.05, [0.55, 0.9, 1], 1, 8, 0.45, e.seed || 1); }
    e.zapCd -= dt;
    if (e.zapCd < 0.5 && d < R0 + 0.6 && Math.random() < dt * 30) G.fx.sparks(c, 1, { speed: 3, color: [0.55, 0.9, 1], size: 0.05, life: 0.25, grav: 0 });     // aviso: chisporrotea antes de descargar
    if (e.zapCd <= 0) {
      e.zapCd = 2.3;
      if (d < R0 && G.player.alive && G.state === 'playing') { e._zap = 0.22; const ps = G.srcE; G.srcE = e; G.player.hurt(G.perks.insul ? 2.8 : 7, c); G.srcE = ps; G.audio.play('zap', { pos: c, vol: 0.7 }); G.fx.sparks(_h, 8, { speed: 5, color: [0.55, 0.9, 1], size: 0.06, life: 0.35, grav: 2 }); }
      else G.fx.ring(_h.set(c.x, 0.08, c.z), 0.3, R0, [0.45, 0.85, 1], 0.35);                     // descarga al aire: muestra hasta dónde llega
    }
  } else if (e.elite === 'stealth') {                                                               // FURTIVO: casi invisible de lejos; se descubre cerca o al recibir un golpe
    const P = e.group.position, d = Math.hypot(G.head.x - P.x, G.head.z - P.z), want = d > 9 && e.age - (e.lastHit || -9) > 2 && e.state !== 'spawn';
    if (want !== !!e.cloaked) {
      e.cloaked = want; const cm = G._cloakMat || (G._cloakMat = Object.assign(e.M.mat.clone(), { transparent: true, opacity: 0.16, depthWrite: false }));
      for (const m of e.meshes) { m.userData.mat = want ? cm : undefined; if (!(e.flash > 0)) m.material = want ? cm : e.M.mat; m.castShadow = !want; }
      G.fx.sparks(e.center(_c), 10, { speed: 2.5, color: [0.7, 0.7, 0.9], size: 0.05, life: 0.4, grav: 0 }); if (!want) G.audio.play('blink', { pos: P, vol: 0.5 });
    }
  } else if (e.elite === 'giant') {                                                                 // GIGANTE: levanta polvo al caminar
    const v = e.vw ? Math.hypot(e.vw.x, e.vw.z) : 0; if (v > 0.6 && Math.random() < dt * 5) { const P = e.group.position, r = e.radius || 0.8; G.fx.puff(_h.set(P.x + R.range(-0.6, 0.6) * r, 0.12, P.z + R.range(-0.6, 0.6) * r), 0.7 + r * 0.4, 1.0, [0.3, 0.28, 0.27], 0.5); }
  } else if (e.elite === 'frost' && Math.random() < dt * 4) { const c = e.center(_c); G.fx.sparks(_h.set(c.x + R.range(-0.5, 0.5) * e.radius, c.y + R.range(-0.3, 0.5) * e.radius, c.z + R.range(-0.5, 0.5) * e.radius), 1, { speed: 0.6, color: [0.8, 0.97, 1], size: 0.05, life: 0.7, grav: -0.4 }); }
}
const _c = new THREE.Vector3(), _h = new THREE.Vector3();

/* anillos en el piso bajo cada élite (una sola llamada de dibujo) */
export class EliteFX {
  constructor(G) {
    this.G = G; this.N = 6;
    const geo = new THREE.RingGeometry(0.82, 1.0, 48).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), this.N);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.setColorAt(0, new THREE.Color()); G.scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._c = new THREE.Color(); this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
  }
  update(list, t) {
    let n = 0; const M = this.G.enemies;
    for (const e of list) {
      if (!e.elite || e.dead || n >= this.N || e.cloaked) continue; const E = ELITES[e.elite], P = e.group.position, r = (e.radius || 0.6) * 1.5 + 0.3, warn = e.elite === 'shock' && e.zapCd < 0.55;   // 5.3: el ELÉCTRICO avisa antes de descargar
      const k = warn ? 1.12 + 0.18 * Math.sin(t * 34) : 0.85 + 0.15 * Math.sin(t * 5 + e.seed), c = warn ? [0.85, 0.97, 1] : E.col;
      this._e.set(0, t * 1.2, 0); this._q.setFromEuler(this._e); this._m.compose(this._p.set(P.x, 0.06, P.z), this._q, this._s.set(r * k, 1, r * k)); this.mesh.setMatrixAt(n, this._m); this.mesh.setColorAt(n, this._c.setRGB(c[0], c[1], c[2])); n++;
      if (e.auraIdx >= 0) { const cc = e.center(this._p), sh = e.eSh > 0; M.glow.set(e.auraIdx, cc.x, cc.y, cc.z, (e.radius || 0.6) * (sh ? 2.6 : 2.2) * k, sh ? 0.4 : c[0], sh ? 0.7 : c[1], sh ? 1 : c[2], sh ? 0.24 : 0.16, 0); }   // 5.2: aura más chica y tenue (tapaba al enemigo)
    }
    this.mesh.count = n; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
