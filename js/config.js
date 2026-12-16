// config.js — parámetros de ajuste del juego (todo en un solo lugar)
export const CFG = {
  // Escenario
  ARENA_R: 52.0,            // radio del cilindro invisible que limita al jugador (m) · lo fija la arena elegida (abajo)
  WALL_R: 53.4,             // radio del muro visible
  PLAYER_R: 0.32,
  EYE_H: 1.65,              // altura de ojos en modo PC
  START: [0, 8.0],          // (x, z) de inicio del jugador
  START_YAW: 0,             // mira hacia el norte (-Z)

  // Jugador
  HP_MAX: 100,
  SHIELD_MAX: 0,
  WALK: 3.7,                // m/s
  SPRINT: 6.0,
  DASH_DIST: 5.0,
  DASH_CD: 1.4,
  SNAP_DEG: 30,             // giro por pasos en VR
  SMOOTH_TURN_DEG: 120,     // grados/seg a tope de joystick (giro suave, el predeterminado en VR)

  // Armas
  BULLET_SPEED: 95,         // m/s: velocidad de las balas de plasma (se ven volar)
  FIRE_RATE: 0.13,          // s entre disparos de una misma pistola
  DMG: 18,
  RANGE: 90,
  HEAT_PER_SHOT: 7.5,
  HEAT_COOL: 24,            // unidades/s
  HEAT_LOCK: 1.15,          // s de bloqueo al sobrecalentar

  // VR: ajuste fino del agarre de la pistola respecto al rayo del control (m)
  VR_GUN_OFFSET: [0.0, -0.035, 0.085],
  VR_GUN_TILT: -0.12,       // rad (inclinación hacia abajo)

  // Rendimiento
  VR_SCALE: 1.0,            // framebufferScaleFactor en el Quest 3
  VR_FOVEATION: 1.0,
  MAX_ENEMIES: 26,
};

// Arenas: se elige al empezar. Cada una trae su tamaño (radio del cilindro invisible), el muro, el punto de inicio
// y sus 6 puertas de aparición (ángulo desde el norte, radio). Solo se construye (y se descarga) la elegida.
export const ARENAS = [
  { id: 'patio', name: 'PATIO URBANO', short: 'PATIO', desc: 'Patio de contenedores con cancha, autos y edificios alrededor.', R: 52, WALL_R: 53.4, START: [0, 8],
    gates: [[0, 49.6], [-68, 49.6], [68, 49.6], [-138, 49.6], [138, 49.6], [180, 49.6]] },
  { id: 'azotea', name: 'AZOTEA', short: 'AZOTEA', desc: 'Techo de un rascacielos: bordes al vacío, aires acondicionados, helipuerto y viento.', R: 40, WALL_R: 41.2, START: [0, 9],
    gates: [[0, 37.6], [-62, 37.6], [62, 37.6], [-124, 37.6], [124, 37.6], [180, 37.6]] },
  { id: 'estacionamiento', name: 'ESTACIONAMIENTO', short: 'ESTAC.', desc: 'Último piso de un estacionamiento: columnas, rampas y luz de tubos.', R: 46, WALL_R: 47.4, START: [0, 3],
    gates: [[-90, 43.6], [90, 43.6], [-30, 43.6], [30, 43.6], [-150, 43.6], [150, 43.6]] },
  { id: 'tianguis', name: 'TIANGUIS NOCTURNO', short: 'TIANGUIS', desc: 'Mercado de noche en una plaza: puestos con lonas, foquitos, papel picado y un kiosco.', R: 44, WALL_R: 45.4, START: [0, 6],
    gates: [[0, 41.6], [-60, 41.6], [60, 41.6], [-120, 41.6], [120, 41.6], [180, 41.6]] },
  { id: 'ferroviario', name: 'PATIO FERROVIARIO', short: 'VÍAS', desc: 'Patio de maniobras de carga: vías con vagones, locomotora, carros que se mueven y una grúa de pórtico.', R: 48, WALL_R: 49.4, START: [0, 6],
    gates: [[0, 45.6], [-60, 45.6], [60, 45.6], [-120, 45.6], [120, 45.6], [180, 45.6]] },
  { id: 'subestacion', name: 'SUBESTACIÓN ELÉCTRICA', short: 'SUBEST.', desc: 'Patio de alta tensión: transformadores gigantes, pórticos con cables, arcos eléctricos y un mástil al centro.', R: 46, WALL_R: 47.4, START: [0, 6],
    gates: [[0, 43.6], [-60, 43.6], [60, 43.6], [-120, 43.6], [120, 43.6], [180, 43.6]] },
];
export const ARENA_KEY = 'patioUrbanoVR_arena';
function pickArena() {
  let id = null;
  try { id = new URLSearchParams(location.search).get('arena') || localStorage.getItem(ARENA_KEY); } catch (e) { /* sin navegador */ }
  return ARENAS.find((a) => a.id === id) || ARENAS[0];
}
export const ARENA = pickArena();
Object.assign(CFG, { ARENA_R: ARENA.R, WALL_R: ARENA.WALL_R, START: ARENA.START });
// Posición de las 6 puertas de aparición de la arena elegida
export const GATES = ARENA.gates.map(([a, r]) => ({ a, r }));
// cambiar de arena: se guarda y se recarga la página (solo se arma la arena elegida)
export function chooseArena(id) {
  try { localStorage.setItem(ARENA_KEY, id); } catch (e) { /* sin almacenamiento */ }
  const u = new URL(location.href); u.searchParams.set('arena', id); location.replace(u.toString());
}
