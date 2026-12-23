// bestiary.js — BESTIARIO: ficha de cada máquina (modelo 3D que gira, punto débil y consejo).
// Cada ficha se desbloquea la primera vez que ese enemigo, mini jefe o jefe aparece en una partida (se guarda en este navegador).
// El modelo se dibuja con el mismo renderer en una textura pequeña: en VR se ve en el panel; en PC/teléfono se copia a un <canvas> del menú.
import { ELITES } from './elites.js';
import * as THREE from 'three';
import { MINIS, makeMini } from './minis.js';

export const BEASTS = [
  { id: 'medusa', k: 'enemy', w: 1, name: 'MEDUSA DE PLASMA', desc: 'Nada a impulsos alrededor de ti y lanza un abanico de 3 esferas verdes.', weak: 'El núcleo cian, en el centro de la campana.', tip: 'Sus esferas se pueden derribar a tiros antes de que te lleguen.' },
  { id: 'mine', k: 'enemy', w: 2, name: 'MINA RODANTE', desc: 'Rueda directo hacia ti y explota al llegar.', weak: 'No tiene: cae con pocos tiros en cualquier parte.', tip: 'Derríbala de lejos o esquiva hacia un lado cuando esté por llegar.' },
  { id: 'turret', k: 'enemy', w: 3, name: 'TORRETA', desc: 'Sale del suelo, te marca con un láser rojo y dispara ráfagas con sus cañones dobles.', weak: 'El lente rojo (frente) y el tambor de munición (atrás).', tip: 'Cuando veas su láser, cúbrete o muévete de lado.' },
  { id: 'brute', k: 'enemy', w: 4, name: 'COLOSO', desc: 'Robot pesado: dispara 3 esferas desde el pecho, aplasta con los puños si te acercas y, herido, embiste.', weak: 'La cabeza, el reactor del pecho y la mochila.', tip: 'Tiene armadura: no gastes tiros en el cuerpo. Cuando se enfurece, esquiva su embestida de lado.' },
  { id: 'leaper', k: 'enemy', w: 6, name: 'SALTARÍN', desc: 'Corre hacia ti, se agacha con un brillo rosa y salta para caer a tu lado con una onda de choque.', weak: 'La cabeza.', tip: 'Muévete en cuanto lo veas agacharse.' },
  { id: 'medic', k: 'enemy', w: 7, name: 'SANADOR', desc: 'Dron que flota detrás de los demás y los repara con un rayo verde.', weak: 'La cruz roja.', tip: 'Derríbalo primero: si no, el resto de la oleada se cura.' },
  { id: 'guardian', k: 'enemy', w: 8, name: 'GUARDIÁN', desc: 'Lleva un escudo-torre que para las balas de frente; lo abre para disparar y te empuja si te acercas.', weak: 'El reactor de la espalda.', tip: 'Dispárale cuando abra el escudo o rodéalo. Barriles, explosiones y objetos lanzados atraviesan el escudo.' },
  { id: 'sniper', k: 'enemy', w: 9, name: 'FRANCOTIRADOR', desc: 'Se planta lejos y te apunta con un láser; cuando el láser se queda fijo, dispara una bala muy rápida.', weak: 'La mira (lente roja).', tip: 'Muévete en cuanto el láser se detenga.' },
  { id: 'artillery', k: 'enemy', w: 11, name: 'MORTERO', desc: 'Se queda lejos y lanza granadas en arco; un círculo rojo marca dónde caerán.', weak: 'La munición de la espalda.', tip: 'Sal del círculo rojo y acércate para rodearlo.' },
  { id: 'swarm', k: 'enemy', w: 12, name: 'ENJAMBRE DE DRONES', desc: 'Una nube de drones da vueltas, dispara chispas y, cada poco, un dron marcado en rojo se lanza en picada.', weak: 'Cada dron cae de un solo tiro.', tip: 'La escopeta, el lanzallamas y las granadas limpian el enjambre rápido.' },
  { id: 'phantom', k: 'enemy', w: 16, name: 'FANTASMA', desc: 'Casi invisible y las balas lo atraviesan; aparece a tu lado con un destello y ataca con cuchillas.', weak: 'La cabeza, solo mientras es sólido.', tip: 'Espera el destello y el sonido de desgarro: en ese momento sí recibe daño.' },
  { id: 'thief', k: 'enemy', w: 17, name: 'LADRÓN', desc: 'Corre en zigzag, te conecta un rayo, te roba escudo (o tiempo bala) y huye hacia una puerta.', weak: 'El tanque que se llena de luz azul.', tip: 'Esquiva (impulso) para cortar el rayo. Si lo derribas, recuperas lo robado.' },
  { id: 'mimic', k: 'enemy', w: 10, name: 'MIMO', desc: 'Parece una caja de madera más del patio. Si te acercas o le disparas, saca patas, salta y muerde.', weak: 'La boca, cuando abre la tapa.', tip: 'Desconfía de las cajas sueltas: dispárales de lejos antes de pasar junto a ellas.' },
  { id: 'splitter', k: 'enemy', w: 13, name: 'DIVISOR', desc: 'Gota de metal líquido que se arrastra dando saltitos. Al caer se parte en dos más pequeñas, y éstas en dos más.', weak: 'El núcleo verde del frente.', tip: 'Usa armas de área o mantén distancia: los pedazos pequeños son rápidos.' },
  { id: 'engineer', k: 'enemy', w: 14, name: 'INGENIERO', desc: 'Corre a un punto libre y en 1.6 s arma una torreta. Después te dispara clavos de plasma.', weak: 'La cabeza con visor cian.', tip: 'Derríbalo mientras suelda: si lo logras, la torreta nunca aparece.' },
  { id: 'mole', k: 'enemy', w: 7, name: 'TOPO', desc: 'Excavadora con taladro: se entierra, te sigue bajo tierra como un montículo y sale disparada debajo de ti.', weak: 'El motor de la espalda (luces rojas), cuando está en la superficie.', tip: 'Sal del círculo naranja en cuanto aparezca y dispárale mientras queda expuesto.' },
  { id: 'weaver', k: 'enemy', w: 9, name: 'TEJEDORA', desc: 'Araña mecánica que te rodea a distancia y lanza telarañas en arco. La red te frena y se queda unos segundos en el piso.', weak: 'La cabeza de 4 ojos y el saco violeta del lomo.', tip: 'Muévete cuando brille su hilera y no pises las redes blancas del piso.' },
  { id: 'pulsar', k: 'enemy', w: 15, name: 'PULSAR', desc: 'Esfera flotante con dos anillos: se carga y suelta un pulso electromagnético que crece por el piso.', weak: 'El núcleo violeta, entre los anillos.', tip: 'Si te alcanza el anillo te quita escudo y recalienta tus armas: aléjate más de 12 m o crúzalo con impulso.' },
  { id: 'bomber', k: 'enemy', w: 10, name: 'BOMBARDERO', desc: 'Ala voladora a 6 m de altura: hace pasadas en línea recta sobre ti soltando bombas que marcan su círculo en el piso.', weak: 'La bodega de bombas, abajo del cuerpo.', tip: 'Muévete de lado, fuera de su línea; dispárale cuando da la vuelta.' },
  { id: 'warden', k: 'enemy', w: 12, name: 'PROTECTOR', desc: 'Trípode con antena de plato que proyecta una cúpula cian: las máquinas dentro reciben 60 % menos daño.', weak: 'El plato giratorio de arriba.', tip: 'Derríbalo primero; los rayos cian te dicen a quién protege.' },
  { id: 'espejo', k: 'enemy', w: 11, name: 'ESPEJO', desc: 'Monociclo con un espejo hexagonal al frente: te devuelve las balas que le pegan en el espejo. Lo levanta para disparar tres ráfagas.', weak: 'La batería amarilla de la espalda.', tip: 'Rodéalo o dispárale justo cuando levanta el espejo; las explosiones y la espada sí le entran de frente.' },
  { id: 'magnet', k: 'enemy', w: 13, name: 'IMÁN', desc: 'Tanque con un electroimán en herradura: se carga, te jala hacia él y golpea el piso si terminas pegado.', weak: 'El núcleo dorado entre los polos.', tip: 'Cuando chisporrotee, corre de lado o usa el impulso para zafarte.' },
  { id: 'reina', k: 'mini', w: 3, name: 'MEDUSA REINA', desc: 'Mini jefe: la reina de las medusas, con anillos eléctricos y crías.', weak: 'El núcleo cian.', tip: 'Cruza sus anillos eléctricos por el hueco (columna verde) o con impulso.' },
  { id: 'asedio', k: 'mini', w: 8, name: 'COLOSO DE ASEDIO', desc: 'Mini jefe: un coloso blindado con lanzamorteros en el hombro.', weak: 'La cabeza y el reactor.', tip: 'Huye de los círculos rojos y cruza su onda con impulso.' },
  { id: 'alfa', k: 'mini', w: 14, name: 'CAZADOR ALFA', desc: 'Mini jefe: el líder de los saltarines; salta dos veces seguidas.', weak: 'La cabeza.', tip: 'Muévete cuando se agache, también después del primer salto.' },
  { id: 'centinela', k: 'mini', w: 18, name: 'CENTINELA', desc: 'Mini jefe: un guardián con escudo y un láser giratorio.', weak: 'Por la espalda, o de frente cuando abre el escudo.', tip: 'Cruza el láser giratorio con impulso.' },
  { id: 'excavadora', k: 'mini', w: 11, name: 'EXCAVADORA', desc: 'Mini jefe: un topo gigante con pala de dientes de oro. Cada vez que sale del suelo suelta una onda y lanza rocas.', weak: 'El motor de la espalda.', tip: 'Sal del círculo naranja y cruza la onda con impulso; furiosa, trae más topos.' },
  { id: 'grua', k: 'mini', w: 9, name: 'GRÚA MAGNÉTICA', desc: 'Mini jefe: un IMÁN enorme con cabina de grúa. Jala más fuerte, te avienta chatarra mientras jala y su golpe al piso llega más lejos.', weak: 'El núcleo dorado entre los polos.', tip: 'Corre de lado cuando chisporrotee y esquiva la chatarra.' },
  { id: 'escuadra', k: 'mini', w: 12, name: 'ALA DE ACERO', desc: 'Mini jefe: bombardero pesado con góndolas de misiles. Suelta bombas en abanico y en su furia lanza misiles que caen a tu alrededor.', weak: 'La bodega de bombas, abajo.', tip: 'Sal de su línea y dispárale cuando da la vuelta.' },
  { id: 'prisma', k: 'mini', w: 7, name: 'PRISMA', desc: 'Mini jefe: un ESPEJO blindado con corona de cristal. Te regresa las balas partidas en tres, dispara en abanico y en su furia refleja un rayo que gira a su alrededor.', weak: 'La batería de la espalda.', tip: 'No le dispares al espejo: rodéalo o atácalo cuando levanta el espejo; las granadas sí le entran.' },
  { id: 'baluarte', k: 'mini', w: 17, name: 'BALUARTE', desc: 'Mini jefe: un PROTECTOR enorme. Su cúpula cubre media arena, lanza burbujas de plasma, te empuja con ondas si te acercas y llama refuerzos.', weak: 'El plato de arriba.', tip: 'Sal de los círculos cian, cruza la onda por el hueco y baja el plato antes que a sus refuerzos.' },
  { id: 'tormenta', k: 'mini', w: 6, name: 'NÚCLEO TORMENTA', desc: 'Mini jefe: un pulsar de la subestación con corona de pararrayos. Cada pulso trae una onda y rayos que caen cerca de ti; a media vida llama a dos pulsares.', weak: 'El núcleo brillante del centro.', tip: 'Sal de los círculos violetas y busca el hueco de la onda.' },
  { id: 'tejedora', k: 'mini', w: 16, name: 'REINA TEJEDORA', desc: 'Mini jefe: la madre de las arañas, con corona de púas y sacos de huevos. Lanza abanicos de telaraña.', weak: 'La cabeza de 4 ojos.', tip: 'Busca el hueco entre las redes y baja a sus crías antes de que te enreden.' },
  { id: 'titan', k: 'boss', w: 5, name: 'TITÁN', desc: 'Núcleo orbital acorazado: lanza ondas de energía, láseres en cruz, muros de rayos y pozos de gravedad.', weak: 'El ojo, en el hueco del frente.', tip: 'Busca el hueco de cada onda o anillo, o esquiva a tiempo.' },
  { id: 'cerbero', k: 'boss', w: 5, name: 'CÉRBERO', desc: 'Sabueso de tres cabezas: embiste, salta, echa fuego y lanza cadenas de rayos por el piso.', weak: 'Las tres cabezas y el núcleo naranja del pecho.', tip: 'Cuando vaya a embestir, hazte a un lado de la línea roja.' },
  { id: 'goliat', k: 'boss', w: 10, name: 'GOLIAT', desc: 'Mecha de asalto pesado con lanzallamas, misiles teledirigidos, láser giratorio y embestidas.', weak: 'La cabeza y el reactor de la espalda; al final, el núcleo del pecho.', tip: 'Rodéalo para dispararle por la espalda. Si queda aturdido, aprovecha.' },
  { id: 'legion', k: 'boss', w: 10, name: 'LEGIÓN', desc: 'Un núcleo rodeado de mil drones que forman lanzas, muros, una mano gigante, remolinos y lluvia.', weak: 'El núcleo, cuando sus drones salen a atacar.', tip: 'Si el núcleo se sobrecarga, dispárale con todo.' },
  { id: 'matriarca', k: 'boss', w: 15, name: 'MATRIARCA', desc: 'Reina de la colmena: salta sobre ti, se entierra, escupe ácido, lanza redes y suelta crías.', weak: 'La cabeza y los 4 sacos de huevos del abdomen.', tip: 'Rompe los sacos de huevos y elimina rápido a las crías.' },
  { id: 'fenix', k: 'boss', w: 15, name: 'FÉNIX', desc: 'Ave de plasma: cae en picada, ataca con garras, tornados de fuego y ondas solares.', weak: 'El corazón (pecho) y la cabeza.', tip: 'Cuando cae deja un huevo: rómpelo a tiempo o renace.' },
  { id: 'leviatan', k: 'boss', w: 20, name: 'LEVIATÁN', desc: 'Serpiente de asalto que vuela sobre el patio: rugido sónico, misiles buscadores, tormenta y pasadas rasantes.', weak: 'El ojo; rompe las placas del lomo.', tip: 'Derriba los misiles a tiros y no te quedes quieto en la tormenta.' },
  { id: 'kraken', k: 'boss', w: 20, name: 'KRAKEN', desc: 'Coloso de las profundidades: sus tentáculos azotan y barren, escupe tinta, esferas buscadoras y rayos.', weak: 'Sus tres ojos verdes, cuando saca la cabeza.', tip: 'Rompe sus tentáculos para que saque la cabeza.' },
  { id: 'mercader', k: 'boss', w: 10, name: 'MERCADER', desc: 'Puesto ambulante gigante del Tianguis: toldo que gira, fruta explosiva, OFERTAS que caen del cielo y cajas de regalo que muerden.', weak: 'La caja registradora del frente, cuando rompes las 3 canastas.', tip: 'Muévete cuando oigas ¡Oferta! y busca el hueco en el anillo de chispas del toldo.' },
  { id: 'omega', k: 'boss', w: 20, name: 'OMEGA', desc: 'Jefe secreto: aparece si ganas la oleada 20 sin usar CONTINUAR. Usa los ataques de todos los demás.', weak: 'El ojo rojo, cuando caen sus 4 nodos.', tip: 'Los nodos giran: dispara cuando pasan frente a ti.' },
];
export const BEAST_BY = Object.fromEntries(BEASTS.map((b) => [b.id, b]));
const KIND = { enemy: 'ENEMIGO', mini: 'MINI JEFE', boss: 'JEFE' };
const KEY = 'patioUrbano.bestiary';
const SIZE = 320;

export class Bestiary {
  constructor(G) {
    this.G = G; this.seen = new Set(); this.building = false; this.i = 0; this.on = false; this.cache = {}; this.cur = null; this.ang = 0; this.readT = 0;
    try { const a = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(a)) for (const id of a) if (BEAST_BY[id]) this.seen.add(id); } catch (e) { /* sin datos */ }
    // escena del visor: luces propias, sin niebla
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
    this.scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x2a2440, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 5, 4); this.scene.add(d);
    const r = new THREE.DirectionalLight(0x6fc8ff, 1.2); r.position.set(-4, 2, -3); this.scene.add(r);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.dark = new THREE.MeshBasicMaterial({ color: 0x0b1222 });                                  // silueta de una ficha bloqueada
    this.canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (this.canvas) { this.canvas.width = this.canvas.height = SIZE; this.canvas.className = 'beastView'; this.ctx = this.canvas.getContext('2d'); }
  }
  count() { return this.seen.size; }
  mark(id) {
    if (this.building || !BEAST_BY[id] || this.seen.has(id)) return false;
    this.seen.add(id); try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch (e) { /* sin almacenamiento */ }
    const G = this.G; if (G.state === 'playing' && G.ui && !G.tutorial?.on) G.ui.hint('Nuevo en el BESTIARIO: ' + BEAST_BY[id].name, 2.4);
    return true;
  }

  // arma el modelo 3D sin meterlo al juego (sin sonidos, presentaciones ni brillos)
  model(b) {
    if (this.cache[b.id] !== undefined) return this.cache[b.id];
    const G = this.G, E = G.enemies, stubs = [[G.ui, 'bossIntro'], [G.ui, 'bossBar'], [G.ui, 'hint'], [G.ui, 'toast'], [G.audio, 'play'], [G.voice, 'say'], [E, 'allocGlow']], saved = [];
    for (const [o, k] of stubs) if (o) { saved.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]); o[k] = k === 'allocGlow' ? () => -1 : () => {}; }
    const n0 = G.scene.children.length; let g = null; this.building = true;
    try {
      const e = b.k === 'boss' ? E.make('boss', 0, { kind: b.id }) : E.make(b.k === 'mini' ? MINIS[b.id].base : b.id, 0, {});
      if (e) { if (b.k === 'mini') makeMini(G, e, b.id); g = e.group; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); this.showcase(e, b.id); g.updateMatrixWorld(true); }
    } catch (err) { g = null; G.report && G.report('bestiario', err); }
    finally {
      this.building = false;
      for (const [o, k, own, f] of saved) { if (own) o[k] = f; else delete o[k]; }
      while (G.scene.children.length > n0) G.scene.remove(G.scene.children[G.scene.children.length - 1]);   // por si algo se agregó a la escena
    }
    if (g) {                                                                                         // centrar y escalar a ~1.6 m
      const box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), m = Math.max(sz.x, sz.y, sz.z) || 1;
      const wrap = new THREE.Group(); g.position.sub(c); wrap.add(g); wrap.scale.setScalar(1.6 / m); g = wrap;
    }
    if (b.k !== 'boss' || g) this.cache[b.id] = g;                                                  // (un jefe que aún no se descarga se vuelve a intentar)
    return g;
  }

  // pose de exhibición para los modelos que se arman cuadro a cuadro: sin esto, los drones (enjambre, Legión) quedan
  // amontonados en el centro y el Kraken queda enterrado sin tentáculos
  showcase(e, id) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), eu = new THREE.Euler();
    const cloud = (inst, n, Rr, k) => { for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; p.set(Math.cos(a) * r * Rr, y * Rr * 0.7, Math.sin(a) * r * Rr); q.setFromEuler(eu.set(0, -a, 0)); m.compose(p, q, sc.setScalar(k)); inst.setMatrixAt(i, m); } inst.instanceMatrix.needsUpdate = true; };
    if (id === 'swarm' && e.inst) cloud(e.inst, e.n, 1.5, 1.2);
    else if (id === 'legion' && e.inst) { cloud(e.inst, e.inst.count, 3.2, 1.5); if (e.coreG) e.coreG.scale.setScalar(1); }
    else if (id === 'kraken' && e.parts && e.pose && e.draw && e.headG) {
      const G = this.G, h0 = G.head.clone(); G.head.set(0, 1.6, -14); e.age = 1.2; e.headG.position.y = -0.6;
      try { e.parts.slice(0, 4).forEach((pt, i) => { const a = -Math.PI / 2 + (i - 1.5) * 0.9; pt.on = true; pt.dead = false; pt.st = 'idle'; pt.e = 1; pt.bx = Math.cos(a) * 6; pt.bz = Math.sin(a) * 6; pt.tip = null; e.pose(pt, 1); }); e.draw(); }
      finally { G.head.copy(h0); }
    }
  }

  // otro modelo en el mismo visor (APARIENCIA)
  preview(obj) {
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), m = Math.max(...box.getSize(new THREE.Vector3()).toArray()) || 1; obj.position.sub(c); const wrap = new THREE.Group(); wrap.add(obj); wrap.scale.setScalar(1.5 / m); obj = wrap;
    if (this.cur) this.pivot.remove(this.cur); this.cur = obj; this.pivot.add(obj); this.scene.overrideMaterial = null; this.mode = 'look'; this.on = true; }
  show(i) {
    this.mode = 'beast'; this.i = (i + BEASTS.length) % BEASTS.length; const b = BEASTS[this.i];
    if (this.cur) this.pivot.remove(this.cur); this.cur = this.model(b); if (this.cur) this.pivot.add(this.cur);
    this.scene.overrideMaterial = this.seen.has(b.id) ? null : this.dark; this.ang = -0.6; this.on = true;
  }
  // menú: ficha actual con flechas para pasar de una a otra
  menu(back) {
    if (!this.on || !this.cur || this.mode !== 'beast') this.show(this.i);
    const E = this.G.enemies; if (E.loadBosses) E.loadBosses().then(() => { if (this.on && !this.cur) { this.show(this.i); this.G.ui.refresh(); } }).catch(() => {});   // los jefes se descargan aparte
    const B = () => BEASTS[this.i], got = () => this.seen.has(B().id);
    const go = (d) => { this.show(this.i + d); this.G.ui.refresh(); };
    return {
      title: 'BESTIARIO', view: this.canvas, onClose: () => this.hide(),
      lines: [{ t: () => KIND[B().k] + ' · ' + (this.i + 1) + ' de ' + BEASTS.length + ' · descubiertos ' + this.count() + '/' + BEASTS.length, cls: 'small' },
        { t: () => (got() ? B().name : '???'), cls: 'big' },
        { t: () => (got() ? B().desc : 'Aún no lo encuentras. Aparece desde la oleada ' + B().w + '.') },
        { t: () => (got() ? 'Punto débil: ' + B().weak : ''), cls: 'small' }, { t: () => (got() ? 'Consejo: ' + B().tip : ''), cls: 'small' }],
      grid: true,
      items: [{ label: () => '◀  ' + (this.i + 1) + ' / ' + BEASTS.length + '  ▶', dec: () => go(-1), inc: () => go(1) }, { label: 'SIGUIENTE', primary: true, onClick: () => go(1) },
        { label: 'ÉLITES', onClick: () => this.G.ui.push(this.elitesMenu()) }, back],
    };
  }
  // 5.3: ficha de los rasgos de élite (cuáles ya te tocaron)
  elitesMenu() {
    const G = this.G, T = (G.progress && G.progress.tot) || {}, ks = Object.keys(ELITES), seen = ks.filter((k) => T['el_' + k]).length;
    const css = (c) => 'rgb(' + c.map((v) => Math.round(Math.min(1, v) * 255)).join(',') + ')';
    return { title: 'ÉLITES · ' + seen + '/' + ks.length, lines: [{ t: 'Desde la oleada 8 algunas máquinas salen como ÉLITE: brillan con un aura y un anillo de su color, aguantan más y valen el doble.', cls: 'small' },
      ...ks.flatMap((k) => { const E = ELITES[k], ok = T['el_' + k]; return [{ t: (ok ? '● ' : '○ ') + E.name, cls: 'big', color: css(E.col) }, { t: ok ? E.desc.charAt(0).toUpperCase() + E.desc.slice(1) + '.' : 'Aún no te toca uno así.', cls: 'small' }]; })],
      items: [{ label: 'VOLVER', onClick: () => G.ui.pop() }] };
  }
  hide() { this.on = false; if (this.plane) this.plane.visible = false; }

  // se llama cada cuadro antes de dibujar la escena principal
  render(dt) {
    const G = this.G, R = G.renderer, def = G.ui && G.ui.menu, vr = R.xr.isPresenting;
    const shown = this.on && def && def.view === this.canvas; if (!shown) { if (this.plane) this.plane.visible = false; return; }
    this.ang += dt * 0.7; this.pivot.rotation.y = this.ang; this.pivot.position.y = Math.sin(this.ang * 1.3) * 0.03;
    this.cam.position.set(0, 0.35, 3.3); this.cam.lookAt(0, 0, 0);
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(SIZE, SIZE);
    const xr = R.xr.enabled, prev = R.getRenderTarget(), cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
    R.xr.enabled = false; R.setRenderTarget(this.rt); R.setClearColor(0x000000, 0); R.clear(); R.render(this.scene, this.cam);
    R.setRenderTarget(prev); R.setClearColor(cc, ca); R.xr.enabled = xr;
    if (vr) this.placeVR(); else if (this.plane) this.plane.visible = false;
    if (!vr && this.ctx && (this.readT -= dt) <= 0) {                                                 // PC / teléfono: copia al <canvas> del menú (~30 por segundo)
      this.readT = 1 / 30; if (!this.px) { this.px = new Uint8Array(SIZE * SIZE * 4); this.img = this.ctx.createImageData(SIZE, SIZE); }
      R.readRenderTargetPixels(this.rt, 0, 0, SIZE, SIZE, this.px);
      const d = this.img.data, row = SIZE * 4; for (let y = 0; y < SIZE; y++) d.set(this.px.subarray((SIZE - 1 - y) * row, (SIZE - y) * row), y * row);   // (WebGL lee de abajo hacia arriba)
      this.ctx.putImageData(this.img, 0, 0);
    }
  }
  // VR: un cuadro con la textura sobre el panel del menú, en el hueco que deja la ficha
  placeVR() {
    const V = this.G.ui.vr, L = V && V.L; if (!V || !L || !L.view) return;
    if (!this.plane) { this.plane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: this.rt.texture, transparent: true, depthTest: false })); this.plane.renderOrder = 1001; }
    if (this.plane.parent !== V.panel) V.panel.add(this.plane);
    const cy = L.view.y + L.view.h / 2; this.plane.position.set(0, (0.5 - cy / 960) * 1.5, 0.005); this.plane.visible = V.panel.visible;
  }
}
